import { createAdminClient } from '@/lib/supabase/admin'
import { embed } from './embed'
import { fuseResults } from './fuse'
import { extractErrorCodes } from './codes'
import { bestPassageWithHighlight } from './passage'
import type { DocType, Hit, RetrievedItem, TrustTier } from './types'

const CANDIDATES = 40
const SNIPPET_CHARS = 500

type MatchRow = { chunk_id: string; item_id: string; trust_tier: TrustTier; priority_versions: string[] | null; rank: number }

/**
 * Hybrid search: vector + keyword candidates (40 each), fused with RRF,
 * then hydrated with item metadata and the best chunk as snippet.
 * If the embedding call fails, it degrades to keyword-only rather than failing.
 */
export async function searchKnowledge(
  query: string,
  opts: { versionHint?: string | null; k?: number } = {},
): Promise<RetrievedItem[]> {
  if (!query.trim()) return []
  const db = createAdminClient()

  const codes = extractErrorCodes(query)
  const [vector, keyword, exact] = await Promise.all([
    vectorHits(db, query),
    keywordHits(db, query),
    // Each code as a quoted phrase, so "535 5.7.3" matches as written.
    codes.length > 0 ? keywordHits(db, codes.map((c) => `"${c}"`).join(' ')) : Promise.resolve([]),
  ])
  const fused = fuseResults(vector, keyword, { k: opts.k ?? 12, versionHint: opts.versionHint ?? null, exact })
  if (fused.length === 0) return []

  const [items, chunks] = await Promise.all([
    db
      .from('knowledge_items')
      .select('id, title, source_url, trust_tier, doc_type, updated_at, priority_versions, case_id')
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

async function keywordHits(db: Db, query: string): Promise<Hit[]> {
  const { data, error } = await db.rpc('match_chunks_keyword', { q: query, n: CANDIDATES })
  if (error) throw error
  return toHits(data as MatchRow[])
}

function toHits(rows: MatchRow[] | null): Hit[] {
  return (rows ?? []).map((r) => ({
    chunkId: r.chunk_id,
    itemId: r.item_id,
    trustTier: r.trust_tier,
    priorityVersions: r.priority_versions ?? [],
    rank: r.rank,
  }))
}
