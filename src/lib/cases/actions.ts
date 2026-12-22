'use server'

import { z, type ZodError } from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { TAXONOMY } from '@/lib/ai/schemas'
import * as repo from './repo'
import { confirmClose } from './service'
import { CloseDraft, NewCaseInput, StepOutcome } from './schemas'

// TODO(P-002): import ActionResult, AUTH, NOT_FOUND, FAILED, invalid and allowedUserOr from the shared
// module (src/lib/auth/action-result.ts) once it lands. Same shape as Route conventions §B.
type ActionAuth = { ok: false; error: 'auth'; signedOut: true }
type ActionInvalid = { ok: false; error: 'invalid'; fields: string[] }
type ActionNotFound = { ok: false; error: 'notFound' }
type ActionFailed = { ok: false; error: 'failed' }
export type ActionResult<T extends object = Record<never, never>> = ({ ok: true } & T) | ActionAuth | ActionInvalid | ActionNotFound | ActionFailed

const AUTH: ActionAuth = { ok: false, error: 'auth', signedOut: true }
const NOT_FOUND: ActionNotFound = { ok: false, error: 'notFound' }
const FAILED: ActionFailed = { ok: false, error: 'failed' }

function invalid(error: ZodError | string[]): ActionInvalid {
  const paths = Array.isArray(error) ? error : error.issues.map((i) => i.path.join('.'))
  return { ok: false, error: 'invalid', fields: [...new Set(paths)] }
}

/** The signed-in allowed user's context, or AUTH for both "no session" and "not the allowed user". */
async function allowedCtxOr(): Promise<repo.Ctx | ActionAuth> {
  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user || !isAllowedEmail(user.email)) return AUTH
  return { db, ownerId: user.id }
}

const isAuth = (v: repo.Ctx | ActionAuth): v is ActionAuth => 'ok' in v

// TODO(P-011/P-015/P-016): move CaseId and StepFeedbackInput to src/lib/cases/schemas.ts so the MCP
// tools register the same schemas.
const CaseId = z.string().uuid()

/** One fix-step tick. `diagnosisId` is the diagnosis the user saw; when sent, a stale one is rejected (P-044). */
const StepFeedbackInput = z.object({
  caseId: CaseId,
  diagnosisId: z.string().uuid().optional(),
  causeIndex: z.number().int().min(0),
  stepIndex: z.number().int().min(0),
  outcome: StepOutcome.nullable(),
})

// TODO(P-017): fold into CloseDraft in src/lib/cases/schemas.ts (shared with the MCP close_case tool).
/**
 * CloseDraft with the case vocabulary enforced: `category` must be a TAXONOMY key (so a close can't
 * overwrite the case's area with free text), and the case's own interface value `unknown` is accepted
 * and stored as `any` (the knowledge item's "applies to any interface").
 */
const CloseDraftInput = CloseDraft.extend({
  category: z.enum(TAXONOMY),
  interface: z.enum(['web', 'windows', 'cloud', 'any', 'unknown']),
}).transform((d): CloseDraft => ({ ...d, interface: d.interface === 'unknown' ? 'any' : d.interface }))

/** `useActionState` state of the create-case form. The form starts from `{}` (nothing submitted yet). */
export type CreateCaseState = ActionResult | Record<string, never>

function parseNewCase(form: FormData) {
  const blank = (k: string) => {
    const v = String(form.get(k) ?? '').trim()
    return v === '' ? undefined : v
  }
  return NewCaseInput.safeParse({
    body: form.get('body'),
    priorityVersion: blank('priorityVersion'),
    deployment: blank('deployment'),
    interface: blank('interface'),
    label: blank('label'),
    locale: form.get('locale'),
  })
}

/** Saves the case; never throws. Shared by both create actions. */
async function createCase(form: FormData): Promise<ActionResult<{ caseId: string; locale: 'he' | 'en' }>> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const parsed = parseNewCase(form)
    if (!parsed.success) return invalid(parsed.error)
    const { caseId } = await repo.insertCase(ctx, parsed.data)
    return { ok: true, caseId, locale: parsed.data.locale }
  } catch (e) {
    console.error('createCase failed', e)
    return FAILED
  }
}

/** Form action: saves the case, then redirects to it. Failures come back as the form state. */
export async function createCaseAction(_prev: CreateCaseState, form: FormData): Promise<CreateCaseState> {
  const res = await createCase(form)
  if (!res.ok) return res
  // Outside any try/catch: redirect() throws NEXT_REDIRECT on purpose.
  redirect(`/${res.locale}/cases/${res.caseId}`)
}

/** Saves the case and returns its id, so the client can open Claude on it (no redirect). */
export async function createCaseForClaudeAction(form: FormData): Promise<ActionResult<{ caseId: string; locale: 'he' | 'en' }>> {
  const res = await createCase(form)
  if (res.ok) await stampOpenedInClaude(res.caseId)
  return res
}

/**
 * Best effort: remembers that the case was just opened in claude.ai, so the case page can tell when the
 * connector never answered. Never throws; a failure (e.g. migration 0010 not applied) is only logged.
 */
async function stampOpenedInClaude(caseId: string): Promise<ActionResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    await repo.markOpenedInClaude(ctx, caseId)
    return { ok: true }
  } catch (e) {
    console.error('openedInClaude failed', e instanceof Error ? e.message : e)
    return FAILED
  }
}

/** "Open in Claude" was clicked on an existing case. Never throws; the link opens whatever this returns. */
export async function openedInClaudeAction(caseId: unknown): Promise<ActionResult> {
  const id = CaseId.safeParse(caseId)
  if (!id.success) return invalid(['caseId'])
  return stampOpenedInClaude(id.data)
}

/**
 * Sets (or clears, outcome null) the feedback on one fix step of the case's diagnosis. Never throws.
 * The case must exist and have a diagnosis (`notFound` otherwise); the indexes must point at a real fix
 * step, and `diagnosisId`, when sent, must still be the case's current diagnosis (`invalid` otherwise).
 */
export async function stepFeedbackAction(input: unknown): Promise<ActionResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const parsed = StepFeedbackInput.safeParse(input)
    if (!parsed.success) return invalid(parsed.error)
    const { diagnosisId, ...change } = parsed.data

    const detail = await repo.getCaseDetail(ctx, change.caseId)
    if (!detail?.diagnosis) return NOT_FOUND
    // TODO(P-044): pass diagnosisId into repo.setStepFeedback so the check and the write use the same row.
    if (diagnosisId !== undefined && diagnosisId !== detail.diagnosis.id) return invalid(['diagnosisId'])
    const cause = detail.diagnosis.result.causes[change.causeIndex]
    if (!cause) return invalid(['causeIndex'])
    if (change.stepIndex >= cause.fix.length) return invalid(['stepIndex'])

    // TODO(P-018): the delete-then-insert race is fixed in repo.setStepFeedback (upsert + unique key).
    await repo.setStepFeedback(ctx, change)
    revalidatePath('/[locale]/cases/[id]', 'page')
    return { ok: true }
  } catch (e) {
    console.error('stepFeedback failed', e)
    return FAILED
  }
}

/**
 * Closes the case and writes its verified fix (or open issue) to the knowledge base. Never throws.
 * An unknown case is `notFound`; a case that is already closed is left as it is (`ok`, no second write).
 */
export async function closeCaseAction(caseId: unknown, draft: unknown): Promise<ActionResult> {
  try {
    const ctx = await allowedCtxOr()
    if (isAuth(ctx)) return ctx
    const id = CaseId.safeParse(caseId)
    const d = CloseDraftInput.safeParse(draft)
    if (!id.success || !d.success) {
      return invalid([...(id.success ? [] : ['caseId']), ...(d.success ? [] : d.error.issues.map((i) => i.path.join('.')))])
    }

    const c = await repo.getCaseDetail(ctx, id.data)
    if (!c) return NOT_FOUND
    // P-034: closing twice (UI plus connector) must not rewrite the verified fix.
    // TODO(P-034): the write order (fix first, then markClosed) and the race are fixed in service.confirmClose.
    if (c.status !== 'open' && c.status !== 'diagnosing') return { ok: true }

    await confirmClose(ctx, id.data, d.data)
    revalidatePath('/[locale]/cases', 'layout')
    return { ok: true }
  } catch (e) {
    console.error('closeCase failed', e)
    return FAILED
  }
}
