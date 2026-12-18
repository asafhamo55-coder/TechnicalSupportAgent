'use server'

import { createServerClient } from '@/lib/supabase/server'
import { requireAllowedUser } from '@/lib/auth/allowed'
import { SIGNED_OUT, type SignedOut } from '@/lib/auth/session'
import { listCases, type CaseRow } from '@/lib/cases/repo'
import { searchKnowledge } from '@/lib/knowledge/search'

const MAX_QUERY = 100
const MAX_CASES = 6
const MAX_KNOWLEDGE = 5
/** Knowledge search embeds the query, so it waits for a slightly longer query than case search. */
const KNOWLEDGE_MIN = 3

export type PaletteCaseHit = { id: string; title: string; status: CaseRow['status']; createdAt: string }
export type PaletteKnowledgeHit = { id: string; title: string; sourceUrl: string | null; caseId: string | null }
export type PaletteSearchResult = { cases: PaletteCaseHit[]; knowledge: PaletteKnowledgeHit[]; knowledgeFailed?: true }

/**
 * Command-palette search: the signed-in owner's cases (title/body/label text match, newest first)
 * and knowledge titles (the hybrid knowledge search, titles only). Signed out → `{ signedOut }`.
 */
export async function paletteSearchAction(raw: string): Promise<PaletteSearchResult | SignedOut> {
  const query = String(raw ?? '').trim().slice(0, MAX_QUERY)
  if (query.length < 2) return { cases: [], knowledge: [] }

  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  let ownerId: string
  try {
    ownerId = requireAllowedUser(user)
  } catch {
    return SIGNED_OUT
  }

  const [cases, knowledge] = await Promise.allSettled([
    listCases({ db, ownerId }, { query }),
    query.length >= KNOWLEDGE_MIN ? searchKnowledge(query, { k: MAX_KNOWLEDGE }) : Promise.resolve([]),
  ])
  if (cases.status === 'rejected') throw cases.reason
  if (knowledge.status === 'rejected') console.warn('palette: knowledge search failed', knowledge.reason)

  return {
    cases: cases.value
      // RLS already limits rows to the owner; this keeps it true if a policy ever changes.
      .filter((c) => [undefined, ownerId].includes((c as CaseRow & { owner_id?: string }).owner_id))
      .slice(0, MAX_CASES)
      .map((c) => ({ id: c.id, title: (c.title ?? c.body.trim().split('\n')[0]).slice(0, 120), status: c.status, createdAt: c.created_at })),
    knowledge:
      knowledge.status === 'fulfilled'
        ? knowledge.value.map((k) => ({ id: k.itemId, title: k.title, sourceUrl: k.sourceUrl, caseId: k.caseId ?? null }))
        : [],
    ...(knowledge.status === 'rejected' ? { knowledgeFailed: true as const } : {}),
  }
}
