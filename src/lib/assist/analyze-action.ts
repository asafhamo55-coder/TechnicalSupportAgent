'use server'

import { z, type ZodError } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import type { RetrievedItem } from '@/lib/knowledge/types'
import type { LiveAnalysis } from './analysis-schema'
import { analyzeTicket } from './analyze'

const MIN_CHARS = 40

const AnalyzeInput = z.object({
  text: z.string().refine((t) => t.trim().length >= MIN_CHARS, { message: 'too short' }),
  // An unknown locale falls back to English rather than failing the panel.
  locale: z.enum(['he', 'en']).catch('en'),
})

// Route conventions §B result union. The shared `ActionResult` (src/lib/auth/action-result.ts) is not
// in src/ yet; this local copy has the exact same shape, so it is `ActionResult<{ analysis, sources }>`
// and swapping it for the shared import later is a type-only change.
export type AnalyzeActionResult =
  | { ok: true; analysis: LiveAnalysis; sources: RetrievedItem[] }
  | { ok: false; error: 'auth'; signedOut: true }
  | { ok: false; error: 'invalid'; fields: string[] }
  | { ok: false; error: 'failed' }

const AUTH = { ok: false, error: 'auth', signedOut: true } as const
const FAILED = { ok: false, error: 'failed' } as const
const invalid = (error: ZodError): Extract<AnalyzeActionResult, { error: 'invalid' }> => ({
  ok: false,
  error: 'invalid',
  fields: [...new Set(error.issues.map((i) => i.path.join('.')))],
})

/**
 * Live Haiku analysis for the assist panel: `input` is `{ text, locale }`. Never throws: on any failure
 * the rules-only panel stays. "AI is off" is known up front (the page's `aiEnabled`), so an analysis
 * failure reason such as `no_key` or `refusal` is logged here and returned as plain `failed`.
 */
export async function analyzeTicketAction(input: unknown): Promise<AnalyzeActionResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return AUTH
    const parsed = AnalyzeInput.safeParse(input)
    if (!parsed.success) return invalid(parsed.error)
    const res = await analyzeTicket(parsed.data)
    if (res.ok) return res
    console.error('analyze action failed:', res.reason)
    return FAILED
  } catch (e) {
    console.error('analyze action failed', e)
    return FAILED
  }
}
