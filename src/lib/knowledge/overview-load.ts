import type { SupabaseClient } from '@supabase/supabase-js'
import { summarizeKnowledge, type ItemRow, type KnowledgeOverview, type RunRow } from './overview'

const PAGE = 1000

async function allItems(db: SupabaseClient): Promise<ItemRow[]> {
  const rows: ItemRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('knowledge_items')
      .select('source_key, trust_tier, doc_type, created_at')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...((data ?? []) as ItemRow[]))
    if (!data || data.length < PAGE) return rows
  }
}

/** Chunk counts for one source, total and embedded, without reading the vectors. */
async function chunkCounts(db: SupabaseClient, sourceKey: string) {
  const base = () =>
    db
      .from('knowledge_chunks')
      .select('id, knowledge_items!inner(source_key)', { count: 'exact', head: true })
      .eq('knowledge_items.source_key', sourceKey)
  const [total, embedded] = await Promise.all([base(), base().not('embedding', 'is', null)])
  if (total.error) throw total.error
  if (embedded.error) throw embedded.error
  return { total: total.count ?? 0, embedded: embedded.count ?? 0 }
}

/** Read-only overview for the Knowledge page, as the signed-in user (RLS: owner rows only). */
export async function loadKnowledgeOverview(db: SupabaseClient): Promise<KnowledgeOverview> {
  const [items, runs, sources] = await Promise.all([
    allItems(db),
    db
      .from('source_runs')
      .select('source_key, started_at, finished_at, added, updated, error')
      .order('started_at', { ascending: false })
      .limit(100),
    db.from('sources').select('key, name'),
  ])
  if (runs.error) throw runs.error
  if (sources.error) throw sources.error
  const keys = [...new Set(items.map((i) => i.source_key))]
  const counts = await Promise.all(keys.map(async (k) => [k, await chunkCounts(db, k)] as const))
  return summarizeKnowledge({
    items,
    chunks: Object.fromEntries(counts),
    runs: (runs.data ?? []) as RunRow[],
    names: Object.fromEntries((sources.data ?? []).map((s) => [s.key as string, s.name as string])),
  })
}
