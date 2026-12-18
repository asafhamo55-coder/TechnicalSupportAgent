'use server'

import { z, type ZodError } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { RELATED_PANEL_K, searchKnowledge } from '@/lib/knowledge/search'
import type { RetrievedItem } from '@/lib/knowledge/types'

// Route conventions §B result union. The shared `ActionResult` (src/lib/auth/action-result.ts) is not
// in src/ yet; this local copy has the exact same shape (as in feedback-action.ts), so swapping it for
// the shared import later is a type-only change. `notFound` is omitted: this action takes no id.
export type RelatedKnowledgeResult =
  | { ok: true; items: RetrievedItem[] }
  | { ok: false; error: 'auth'; signedOut: true }
  | { ok: false; error: 'invalid'; fields: string[] }
  | { ok: false; error: 'failed' }

const AUTH = { ok: false, error: 'auth', signedOut: true } as const
const FAILED = { ok: false, error: 'failed' } as const
const invalid = (error: ZodError): Extract<RelatedKnowledgeResult, { error: 'invalid' }> => ({
  ok: false,
  error: 'invalid',
  fields: [...new Set(error.issues.map((i) => i.path.join('.')))],
})

// P-007: these belong in '@/lib/knowledge/search' as SEARCH_QUERY_MAX (and the panel's minimum), which
// is a shared helper this fix may not edit. Swap to the import once it is exported there.
const MAX_QUERY = 2000
const MIN_CHARS = 15

/** The whole input: the ticket text. Any string is valid; a short one just has no related items. */
const RelatedKnowledgeInput = z.string()

/**
 * Related knowledge for the live assist panel. Never throws and its promise never rejects: the panel
 * must keep working. Signed-out / not-allowed users get the `auth` variant so the panel can offer
 * "sign in again" instead of showing "no results".
 */
export async function relatedKnowledgeAction(text: unknown): Promise<RelatedKnowledgeResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return AUTH
    const parsed = RelatedKnowledgeInput.safeParse(text)
    if (!parsed.success) return invalid(parsed.error)
    if (parsed.data.trim().length < MIN_CHARS) return { ok: true, items: [] }
    const items = await searchKnowledge(parsed.data.slice(0, MAX_QUERY), { k: RELATED_PANEL_K })
    return { ok: true, items }
  } catch (e) {
    console.error('assist search failed', e)
    return FAILED
  }
}
