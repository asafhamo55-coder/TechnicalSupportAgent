'use server'

import type { ZodError } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { HintFeedbackInput, ticketScrubber } from './feedback'

// Route conventions §B result union. The shared `ActionResult` (src/lib/auth/action-result.ts) is not
// in src/ yet; this local copy has the exact same shape, so swapping it for the shared import later is
// a type-only change. It stays assignable to `HintFeedbackResult`, so callers are unchanged.
type SaveHintFeedbackResult =
  | { ok: true }
  | { ok: false; error: 'auth'; signedOut: true }
  | { ok: false; error: 'invalid'; fields: string[] }
  | { ok: false; error: 'failed' }

const AUTH = { ok: false, error: 'auth', signedOut: true } as const
const FAILED = { ok: false, error: 'failed' } as const
const invalid = (error: ZodError): Extract<SaveHintFeedbackResult, { error: 'invalid' }> => ({
  ok: false,
  error: 'invalid',
  fields: [...new Set(error.issues.map((i) => i.path.join('.')))],
})

/** Saves a "This hint is wrong" report. The ticket is scrubbed here, on the server, before it is stored. */
export async function saveHintFeedbackAction(input: unknown): Promise<SaveHintFeedbackResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return AUTH
    const parsed = HintFeedbackInput.safeParse(input)
    if (!parsed.success) return invalid(parsed.error)
    const f = parsed.data
    // The panel's steps quote the ticket (messages, names), so they are scrubbed the same way.
    const clean = ticketScrubber(f.text)
    const list = (xs: string[]) => xs.map(clean)
    const panel = {
      ...f.panel,
      reproduce: list(f.panel.reproduce),
      checks: list(f.panel.checks),
      questions: list(f.panel.questions),
      related: list(f.panel.related),
    }
    const note = f.note?.trim() ? clean(f.note.trim()) : null
    const { error } = await db.from('hint_feedback').insert({
      ticket_text: clean(f.text),
      panel,
      reasons: f.reasons,
      correct_area: f.correctArea ?? null,
      note,
    })
    if (error) {
      console.error('hint feedback insert failed', error.message)
      return FAILED
    }
    return { ok: true }
  } catch (e) {
    console.error('hint feedback failed', e)
    return FAILED
  }
}
