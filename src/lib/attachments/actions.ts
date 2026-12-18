'use server'

import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { requireAllowedUser } from '@/lib/auth/allowed'
import { SIGNED_OUT, isNotSignedInError, isSignedOut, orSignedOut, type SignedOut } from '@/lib/auth/session'
import type { Ctx } from '@/lib/cases/repo'
import * as repo from './repo'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_ATTACHMENTS_PER_CASE,
  attachmentPath,
  checkAttachment,
  cleanFilename,
  isOwnedCasePath,
  type RejectReason,
} from './rules'

/**
 * Attachment uploads go straight from the browser to the private Storage bucket, so big screenshots
 * never pass through a server function (Vercel caps request bodies at ~4.5 MB):
 *   1. prepareAttachmentUploadAction checks type/size/count and returns a one-time signed upload token
 *      for `<owner>/<case>/<uuid>.<ext>` (created with the user's own client, so storage RLS applies);
 *   2. the browser uploads the file with that token;
 *   3. confirmAttachmentAction records the row.
 * Everything here runs as the signed-in user (RLS), never the service role.
 */

async function userCtx(): Promise<Ctx> {
  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  return { db, ownerId: requireAllowedUser(user) }
}

const Uuid = z.string().uuid()
const Meta = z.object({
  caseId: Uuid,
  mime: z.enum(ACCEPTED_IMAGE_TYPES),
  size: z.number().int().positive(),
  filename: z.string().max(500).optional(),
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
})

/** 'signedOut': the session expired; the picker shows a sign-in-again link. */
export type UploadFailure = RejectReason | 'error' | 'signedOut'

export type PrepareResult = { ok: true; path: string; token: string } | { ok: false; reason: UploadFailure }

export async function prepareAttachmentUploadAction(input: unknown): Promise<PrepareResult> {
  const parsed = Meta.safeParse(input)
  if (!parsed.success) return { ok: false, reason: 'type' }
  const m = parsed.data
  const reject = checkAttachment({ type: m.mime, size: m.size })
  if (reject) return { ok: false, reason: reject }
  try {
    const ctx = await userCtx()
    if ((await repo.countAttachments(ctx, m.caseId)) >= MAX_ATTACHMENTS_PER_CASE) return { ok: false, reason: 'count' }
    const ticket = await repo.createUploadTicket(ctx, attachmentPath(ctx.ownerId, m.caseId, randomUUID(), m.mime))
    return { ok: true, ...ticket }
  } catch (e) {
    return { ok: false, reason: isNotSignedInError(e) ? 'signedOut' : 'error' }
  }
}

export async function confirmAttachmentAction(
  input: unknown,
): Promise<{ ok: true; attachment: repo.AttachmentView } | { ok: false; reason: UploadFailure }> {
  const parsed = Meta.extend({ path: z.string() }).safeParse(input)
  if (!parsed.success) return { ok: false, reason: 'error' }
  const m = parsed.data
  try {
    const ctx = await userCtx()
    if (!isOwnedCasePath(m.path, ctx.ownerId, m.caseId)) return { ok: false, reason: 'error' }
    if ((await repo.countAttachments(ctx, m.caseId)) >= MAX_ATTACHMENTS_PER_CASE) {
      await repo.removeObject(ctx, m.path)
      return { ok: false, reason: 'count' }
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
    return { ok: false, reason: isNotSignedInError(e) ? 'signedOut' : 'error' }
  }
}

/** The case's attachments with fresh short-lived signed URLs. */
export async function listAttachmentsAction(caseId: string): Promise<repo.AttachmentView[] | SignedOut> {
  const id = Uuid.parse(caseId)
  return orSignedOut(async () => {
    const ctx = await userCtx()
    return repo.attachmentViews(ctx, await repo.listAttachmentRows(ctx, id))
  })
}

export async function removeAttachmentAction(attachmentId: string): Promise<{ ok: boolean; signedOut?: true }> {
  const id = Uuid.parse(attachmentId)
  const res = await orSignedOut(async () => {
    const ctx = await userCtx()
    const row = await repo.getAttachmentRow(ctx, id)
    if (!row || !isOwnedCasePath(row.storage_path, ctx.ownerId, row.case_id)) return { ok: false }
    await repo.deleteAttachment(ctx, row)
    return { ok: true }
  })
  return isSignedOut(res) ? { ok: false, ...SIGNED_OUT } : res
}
