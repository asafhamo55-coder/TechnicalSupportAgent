'use server'

import { z } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { listCases, type CaseRow } from '@/lib/cases/repo'
import { searchKnowledge } from '@/lib/knowledge/search'

// TODO(P-007): replace with SEARCH_QUERY_MAX from '@/lib/knowledge/search' once it is exported there.
const MAX_QUERY = 100
const MAX_CASES = 6
const MAX_KNOWLEDGE = 5
/** Knowledge search embeds the query, so it waits for a slightly longer query than case search. */
const KNOWLEDGE_MIN = 3

export type PaletteCaseHit = { id: string; title: string; status: CaseRow['status']; createdAt: string }
export type PaletteKnowledgeHit = { id: string; title: string; sourceUrl: string | null; caseId: string | null }
export type PaletteSearchResult = {
  cases: PaletteCaseHit[]
  knowledge: PaletteKnowledgeHit[]
  casesFailed?: true
  knowledgeFailed?: true
}

// TODO(P-002): import ActionResult from the shared module (src/lib/auth/action-result.ts) once it lands.
// Same shape as Route conventions §B.
type ActionResult<T extends object = Record<never, never>> =
  | ({ ok: true } & T)
  | { ok: false; error: 'auth'; signedOut: true }
  | { ok: false; error: 'invalid'; fields: string[] }
  | { ok: false; error: 'failed' }

export type PaletteSearchResponse = ActionResult<PaletteSearchResult>

const Query = z.string().transform((s) => s.trim().slice(0, MAX_QUERY))

/**
 * Command-palette search: the signed-in owner's cases (title/body/label text match, newest first)
 * and knowledge titles (the hybrid knowledge search, titles only).
 * Never throws: signed out or not allowed → `error: 'auth'`; a failed half of the search sets
 * `casesFailed` / `knowledgeFailed`; anything else → `error: 'failed'` (detail logged here only).
 */
export async function paletteSearchAction(raw: unknown): Promise<PaletteSearchResponse> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return { ok: false, error: 'auth', signedOut: true }
    const ownerId = user.id

    const parsed = Query.safeParse(raw)
    if (!parsed.success) {
      return { ok: false, error: 'invalid', fields: [...new Set(parsed.error.issues.map((i) => i.path.join('.') || 'query'))] }
    }
    const query = parsed.data
    if (query.length < 2) return { ok: true, cases: [], knowledge: [] }

    const [cases, knowledge] = await Promise.allSettled([
      // TODO(P-036/P-014): pass `limit: MAX_CASES` with summary columns once listCases takes them.
      listCases({ db, ownerId }, { query }),
      query.length >= KNOWLEDGE_MIN ? searchKnowledge(query, { k: MAX_KNOWLEDGE }) : Promise.resolve([]),
    ])
    if (cases.status === 'rejected') console.error('palette: case search failed', cases.reason)
    if (knowledge.status === 'rejected') console.warn('palette: knowledge search failed', knowledge.reason)

    return {
      ok: true,
      cases:
        cases.status === 'fulfilled'
          ? cases.value
              // RLS already limits rows to the owner; this keeps it true if a policy ever changes.
              .filter((c) => [undefined, ownerId].includes((c as CaseRow & { owner_id?: string }).owner_id))
              .slice(0, MAX_CASES)
              .map((c) => ({
                id: c.id,
                title: (c.title ?? c.body.trim().split('\n')[0]).slice(0, 120),
                status: c.status,
                createdAt: c.created_at,
              }))
          : [],
      knowledge:
        knowledge.status === 'fulfilled'
          ? knowledge.value.map((k) => ({ id: k.itemId, title: k.title, sourceUrl: k.sourceUrl, caseId: k.caseId ?? null }))
          : [],
      ...(cases.status === 'rejected' ? { casesFailed: true as const } : {}),
      ...(knowledge.status === 'rejected' ? { knowledgeFailed: true as const } : {}),
    }
  } catch (e) {
    console.error('palette search failed', e)
    return { ok: false, error: 'failed' }
  }
}
