'use server'

import { randomUUID } from 'node:crypto'
import { z, type ZodError } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import type { Ctx } from '@/lib/cases/repo'
import * as repo from './repo'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_ATTACHMENTS_PER_CASE,
  MAX_ATTACHMENT_BYTES,
  attachmentPath,
  cleanFilename,
  isOwnedCasePath,
} from './rules'

/**
 * Attachment uploads go straight from the browser to the private Storage bucket, so big screenshots
 * never pass through a server function (Vercel caps request bodies at ~4.5 MB):
 *   1. prepareAttachmentUploadAction checks type/size/count and returns a one-time signed upload token
 *      for `<owner>/<case>/<uuid>.<ext>` (created with the user's own client, so storage RLS applies);
 *   2. the browser uploads the file with that token;
 *   3. confirmAttachmentAction records the row.
 * Everything here runs as the signed-in user (RLS), never the service role.
 *
 * Every action follows Route conventions §B: try → allowed-user check → safeParse → side effects →
 * catch (log, `failed`). They never throw and their promises never reject.
 */

// --- Closed result union (Route conventions §B). Mirrors the planned shared `ActionResult` module;
// --- swap these local definitions for imports from it once it lands under src/lib/auth.
export type ActionAuth = { ok: false; error: 'auth'; signedOut: true }
export type ActionInvalid = { ok: false; error: 'invalid'; fields: string[] }
export type ActionNotFound = { ok: false; error: 'notFound' }
export type ActionFailed = { ok: false; error: 'failed' }
export type ActionFailure = ActionAuth | ActionInvalid | ActionNotFound | ActionFailed
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type ActionResult<T extends object = {}> = ({ ok: true } & T) | ActionFailure

const AUTH: ActionAuth = { ok: false, error: 'auth', signedOut: true }
const NOT_FOUND: ActionNotFound = { ok: false, error: 'notFound' }
const FAILED: ActionFailed = { ok: false, error: 'failed' }

/** `invalid` with the zod issue paths only (e.g. ['caseId', 'size']); never free text. */
function invalid(error: ZodError): ActionInvalid {
  return { ok: false, error: 'invalid', fields: [...new Set(error.issues.map((i) => i.path.join('.') || '(root)'))] }
}

/** The signed-in allowed user's ctx, or AUTH for both "no session" and "not the allowed user". */
async function allowedCtxOr(): Promise<Ctx | ActionAuth> {
  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user || !isAllowedEmail(user.email)) return AUTH
  return { db, ownerId: user.id }
}

const isAuth = (v: Ctx | ActionAuth): v is ActionAuth => 'ok' in v

const ItemId = z.string().uuid()
const Meta = z.object({
  caseId: ItemId,
  mime: z.enum(ACCEPTED_IMAGE_TYPES),
  size: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  filename: z.string().max(500).optional(),
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
})
const ConfirmMeta = Meta.extend({ path: z.string() })

/**
 * The case already has MAX_ATTACHMENTS_PER_CASE files. Reported as `invalid` on the pseudo-field
 * `count`, so the picker can show its "at most N screenshots" message.
 */
const TOO_MANY: ActionInvalid = { ok: false, error: 'invalid', fields: ['count'] }

export type PrepareResult = ActionResult<{ path: string; token: string }>

export async function prepareAttachmentUploadAction(input: unknown): Promise<PrepareResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const parsed = Meta.safeParse(input)
    if (!parsed.success) return invalid(parsed.error)
    const m = parsed.data
    if ((await repo.countAttachments(ctx, m.caseId)) >= MAX_ATTACHMENTS_PER_CASE) return TOO_MANY
    const ticket = await repo.createUploadTicket(ctx, attachmentPath(ctx.ownerId, m.caseId, randomUUID(), m.mime))
    return { ok: true, ...ticket }
  } catch (e) {
    console.error('prepareAttachmentUpload failed', e)
    return FAILED
  }
}

export type ConfirmResult = ActionResult<{ attachment: repo.AttachmentView }>

export async function confirmAttachmentAction(input: unknown): Promise<ConfirmResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const parsed = ConfirmMeta.safeParse(input)
    if (!parsed.success) return invalid(parsed.error)
    const m = parsed.data
    if (!isOwnedCasePath(m.path, ctx.ownerId, m.caseId)) return { ok: false, error: 'invalid', fields: ['path'] }
    if ((await repo.countAttachments(ctx, m.caseId)) >= MAX_ATTACHMENTS_PER_CASE) {
      await repo.removeObject(ctx, m.path)
      return TOO_MANY
    }
    const row = await repo.insertAttachmentRow(ctx, {
      case_id: m.caseId,
      storage_path: m.path,
      mime: m.mime,
      filename: cleanFilename(m.filename),
      size_bytes: m.size,
      width: m.width ?? null,
      height: m.height ?? null,
    })
    const [attachment] = await repo.attachmentViews(ctx, [row])
    return { ok: true, attachment }
  } catch (e) {
    console.error('confirmAttachment failed', e)
    return FAILED
  }
}

export type ListAttachmentsResult = ActionResult<{ attachments: repo.AttachmentView[] }>

/** The case's attachments with fresh short-lived signed URLs. */
export async function listAttachmentsAction(caseId: unknown): Promise<ListAttachmentsResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const id = ItemId.safeParse(caseId)
    if (!id.success) return { ok: false, error: 'invalid', fields: ['caseId'] }
    return { ok: true, attachments: await repo.attachmentViews(ctx, await repo.listAttachmentRows(ctx, id.data)) }
  } catch (e) {
    console.error('listAttachments failed', e)
    return FAILED
  }
}

export async function removeAttachmentAction(attachmentId: unknown): Promise<ActionResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const id = ItemId.safeParse(attachmentId)
    if (!id.success) return { ok: false, error: 'invalid', fields: ['attachmentId'] }
    const row = await repo.getAttachmentRow(ctx, id.data)
    if (!row || !isOwnedCasePath(row.storage_path, ctx.ownerId, row.case_id)) return NOT_FOUND
    await repo.deleteAttachment(ctx, row)
    return { ok: true }
  } catch (e) {
    console.error('removeAttachment failed', e)
    return FAILED
  }
}
