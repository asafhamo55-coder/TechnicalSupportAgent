'use server'

import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { HintFeedbackInput, ticketScrubber, type HintFeedbackResult } from './feedback'

/** Saves a "This hint is wrong" report. The ticket is scrubbed here, on the server, before it is stored. */
export async function saveHintFeedbackAction(input: unknown): Promise<HintFeedbackResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return { ok: false, error: 'auth' }
    const parsed = HintFeedbackInput.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid' }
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
      console.warn('hint feedback insert failed', error.message)
      return { ok: false, error: 'failed' }
    }
    return { ok: true }
  } catch (e) {
    console.warn('hint feedback failed', e)
    return { ok: false, error: 'failed' }
  }
}
