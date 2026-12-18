import { createAdminClient } from '@/lib/supabase/admin'
import { embed } from './embed'
import { fuseResults, RELEVANCE_FLOOR } from './fuse'
import { bestPassageWithHighlight } from './passage'
import { buildSearchQuery, type QueryTerm } from './query'
import { words } from './terms'
import type { DocType, Hit, RetrievedItem, TrustTier } from './types'

const CANDIDATES = 40
// The evidence search only scores candidates of the main search, but ranks differently: look deeper.
const EVIDENCE_CANDIDATES = 200
const SNIPPET_CHARS = 500

/** Items for the related-knowledge panel: few, and only ones that clear the relevance floor. */
export const RELATED_PANEL_K = 3

// After a "function not found", the legacy keyword function is used; the new one is tried again later.
const RETRY_TERMS_RPC_MS = 10 * 60 * 1000

type MatchRow = {
  chunk_id: string
  item_id: string
  trust_tier: TrustTier
  priority_versions: string[] | null
  updated_at?: string | null
  rank: number
  score?: number | null
}

/** One keyword search: weighted, grouped terms (match_chunks_terms), or the same as a websearch string (legacy). */
type KeywordQuery = { terms: QueryTerm[]; websearch: string }

/**
 * Hybrid search: vector + keyword candidates (40 each), fused with RRF,
 * then hydrated with item metadata and the best chunk as snippet.
 * The vector search embeds the ticket as written; the keyword search uses the ticket's key words,
 * Hebrew prefix-stripped forms and Hebrew/English synonyms (buildSearchQuery). Error codes and quoted
 * messages are searched on their own as well and lead the ranking.
 * If the embedding call fails (e.g. rate-limited), it degrades to keyword-only rather than failing.
 * Results must clear a relevance floor (RELEVANCE_FLOOR): when nothing does, the list is empty.
 */
export async function searchKnowledge(
  query: string,
  opts: { versionHint?: string | null; k?: number } = {},
): Promise<RetrievedItem[]> {
  if (!query.trim()) return []
  const db = createAdminClient()

  const q = buildSearchQuery(query)
  const [vector, keyword, exact, phrase, evidence] = await Promise.all([
    vectorHits(db, query),
    // A ticket of only filler words has nothing to match on: no keyword search (and so, no results).
    keywordHits(db, q),
    // Each code as a phrase, so "535 5.7.3" matches as written.
    keywordHits(db, asPhrases(q.codes)),
    keywordHits(db, asPhrases(q.phrases)),
    // The specific concepts alone: a result needs some of them, not only generic words.
    evidenceHits(db, q.evidence),
  ])
  // Fewer results rather than unrelated ones: weak keyword matches and far vector-only neighbours are dropped.
  const fused = fuseResults(vector, keyword, {
    k: opts.k ?? 12,
    versionHint: opts.versionHint ?? null,
    exact,
    phrase,
    floor: RELEVANCE_FLOOR,
    evidence,
  })
  if (fused.length === 0) return []

  const [items, chunks] = await Promise.all([
    db
      .from('knowledge_items')
      .select('id, title, source_url, trust_tier, doc_type, updated_at, priority_versions, case_id, source_key')
      .in('id', fused.map((h) => h.itemId)),
    db.from('knowledge_chunks').select('id, text').in('id', fused.map((h) => h.chunkId)),
  ])
  if (items.error) throw items.error
  if (chunks.error) throw chunks.error

  const itemById = new Map(items.data.map((i) => [i.id as string, i]))
  const textById = new Map(chunks.data.map((c) => [c.id as string, c.text as string]))

  return fused.flatMap((h): RetrievedItem[] => {
    const i = itemById.get(h.itemId)
    if (!i) return []
    // The sentences that answer this query (not the chunk's first characters), with the answering one highlighted.
    const { passage, highlight } = bestPassageWithHighlight(textById.get(h.chunkId) ?? '', query, SNIPPET_CHARS)
    return [
      {
        itemId: h.itemId,
        title: i.title as string,
        sourceUrl: (i.source_url as string | null) ?? null,
        trustTier: i.trust_tier as TrustTier,
        docType: i.doc_type as DocType,
        updatedAt: (i.updated_at as string | null) ?? null,
        priorityVersions: (i.priority_versions as string[] | null) ?? [],
        snippet: passage,
        ...(highlight ? { highlight } : {}),
        caseId: (i.case_id as string | null) ?? null,
        sourceKey: (i.source_key as string | null) ?? null,
      },
    ]
  })
}

type Db = ReturnType<typeof createAdminClient>

async function vectorHits(db: Db, query: string): Promise<Hit[]> {
  let q: number[]
  try {
    q = (await embed([query], 'query'))[0]
  } catch (err) {
    console.warn('searchKnowledge: embedding failed, using keyword search only', err)
    return []
  }
  const { data, error } = await db.rpc('match_chunks_vector', { q: JSON.stringify(q), n: CANDIDATES })
  if (error) throw error
  return toHits(data as MatchRow[])
}

function asPhrases(texts: string[]): KeywordQuery {
  return {
    terms: texts.map((t, i) => ({ text: words(t).join(' '), group: i, weight: 1, kind: 'phrase' as const })),
    websearch: texts.map((t) => `"${t.replace(/"/g, ' ')}"`).join(' '),
  }
}

let termsRpcMissingSince = 0

/** match_chunks_terms on the evidence terms; [] when there are none (then nothing passes the evidence floor). */
async function evidenceHits(db: Db, terms: QueryTerm[]): Promise<Hit[] | undefined> {
  // Without match_chunks_terms there are no scores, and the legacy floor applies.
  if (Date.now() - termsRpcMissingSince <= RETRY_TERMS_RPC_MS) return undefined
  if (terms.length === 0) return []
  const { data, error } = await db.rpc('match_chunks_terms', {
    terms: terms.map((t) => t.text),
    term_groups: terms.map((t) => t.group),
    term_weights: terms.map((t) => t.weight),
    n: EVIDENCE_CANDIDATES,
  })
  if (!error) return toHits(data as MatchRow[])
  if (!isMissingFunction(error)) throw error
  return undefined
}

async function keywordHits(db: Db, q: KeywordQuery): Promise<Hit[]> {
  if (!q.websearch.trim()) return []
  if (q.terms.length > 0 && Date.now() - termsRpcMissingSince > RETRY_TERMS_RPC_MS) {
    const { data, error } = await db.rpc('match_chunks_terms', {
      terms: q.terms.map((t) => t.text),
      term_groups: q.terms.map((t) => t.group),
      term_weights: q.terms.map((t) => t.weight),
      n: CANDIDATES,
    })
    if (!error) return toHits(data as MatchRow[])
    if (!isMissingFunction(error)) throw error
    termsRpcMissingSince = Date.now()
    console.warn('searchKnowledge: match_chunks_terms not found (migration 0003 not applied); using match_chunks_keyword')
  }
  const { data, error } = await db.rpc('match_chunks_keyword', { q: q.websearch, n: CANDIDATES })
  if (error) throw error
  return toHits(data as MatchRow[])
}

/** PostgREST "function not in schema cache" or Postgres "undefined function". */
function isMissingFunction(error: { code?: string }): boolean {
  return error.code === 'PGRST202' || error.code === '42883'
}

function toHits(rows: MatchRow[] | null): Hit[] {
  return (rows ?? []).map((r) => ({
    chunkId: r.chunk_id,
    itemId: r.item_id,
    trustTier: r.trust_tier,
    priorityVersions: r.priority_versions ?? [],
    rank: r.rank,
    ...(r.updated_at !== undefined ? { updatedAt: r.updated_at } : {}),
    ...(typeof r.score === 'number' ? { score: r.score } : {}),
  }))
}
