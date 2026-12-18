import type { SupabaseClient } from '@supabase/supabase-js'
import { searchKnowledge } from './search'
import { countImages } from './images'
import { LIBRARY_PAGE_SIZE, LIBRARY_SEARCH_K, plainPreview, type LibraryParams } from './library'
import type { DocType, TrustTier } from './types'

/** One row of the library list. */
export type LibraryResult = {
  itemId: string
  title: string
  sourceKey: string
  sourceUrl: string | null
  trustTier: TrustTier
  docType: DocType
  language: 'he' | 'en'
  category: string | null
  date: string | null
  priorityVersions: string[]
  passage: string
  highlight?: string
  screenshots: number
}

export type LibraryPage = { results: LibraryResult[]; total: number; searched: boolean }

type MetaRow = {
  id: string
  title: string
  source_key: string
  source_url: string | null
  trust_tier: TrustTier
  doc_type: DocType
  language: 'he' | 'en'
  category: string | null
  published_at: string | null
  updated_at: string | null
  priority_versions: string[] | null
}

const META = 'id, title, source_key, source_url, trust_tier, doc_type, language, category, published_at, updated_at, priority_versions'

const matches = (p: LibraryParams) => (r: MetaRow) =>
  (!p.source || r.source_key === p.source) &&
  (!p.category || r.category === p.category) &&
  (!p.language || r.language === p.language) &&
  (!p.type || r.doc_type === p.type)

const toResult = (r: MetaRow, passage: string, screenshots: number, highlight?: string): LibraryResult => ({
  itemId: r.id,
  title: r.title,
  sourceKey: r.source_key,
  sourceUrl: r.source_url,
  trustTier: r.trust_tier,
  docType: r.doc_type,
  language: r.language,
  category: r.category,
  date: r.updated_at ?? r.published_at,
  priorityVersions: r.priority_versions ?? [],
  passage,
  ...(highlight ? { highlight } : {}),
  screenshots,
})

/**
 * One page of the library. With search words: the hybrid search (best LIBRARY_SEARCH_K matches, each
 * with its best passage), then the filters, then the page. Without: the filtered items, newest first,
 * paged in the database. `db` is the signed-in user's client (RLS); the search itself runs on the
 * server with the service role, as everywhere else, so the caller must have checked the user.
 */
export async function loadLibraryPage(db: SupabaseClient, p: LibraryParams): Promise<LibraryPage> {
  const from = (p.page - 1) * LIBRARY_PAGE_SIZE
  if (p.q.length >= 2) {
    const hits = await searchKnowledge(p.q, { k: LIBRARY_SEARCH_K })
    if (hits.length === 0) return { results: [], total: 0, searched: true }
    const { data, error } = await db.from('knowledge_items').select(META).in('id', hits.map((h) => h.itemId))
    if (error) throw error
    const meta = new Map(((data ?? []) as MetaRow[]).map((r) => [r.id, r]))
    const keep = matches(p)
    const filtered = hits.flatMap((h) => {
      const m = meta.get(h.itemId)
      return m && keep(m) ? [{ h, m }] : []
    })
    const page = filtered.slice(from, from + LIBRARY_PAGE_SIZE)
    const counts = await safeCounts(db, page.map((x) => x.h.itemId))
    return {
      results: page.map(({ h, m }) => toResult(m, h.snippet, counts.get(h.itemId) ?? 0, h.highlight)),
      total: filtered.length,
      searched: true,
    }
  }

  let q = db.from('knowledge_items').select(`${META}, body`, { count: 'exact' })
  if (p.source) q = q.eq('source_key', p.source)
  if (p.category) q = q.eq('category', p.category)
  if (p.language) q = q.eq('language', p.language)
  if (p.type) q = q.eq('doc_type', p.type)
  const { data, error, count } = await q
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('id')
    .range(from, from + LIBRARY_PAGE_SIZE - 1)
  if (error) throw error
  const rows = (data ?? []) as (MetaRow & { body: string })[]
  const counts = await safeCounts(db, rows.map((r) => r.id))
  return {
    results: rows.map((r) => toResult(r, plainPreview(r.body ?? ''), counts.get(r.id) ?? 0)),
    total: count ?? rows.length,
    searched: false,
  }
}

async function safeCounts(db: SupabaseClient, ids: string[]): Promise<Map<string, number>> {
  try {
    return await countImages(db, ids)
  } catch (err) {
    console.warn('library: screenshot counts failed', err)
    return new Map()
  }
}

export type LibraryFacets = {
  sources: { key: string; name: string; count: number }[]
  categories: { value: string; count: number }[]
  types: { value: DocType; count: number }[]
  languages: { value: 'he' | 'en'; count: number }[]
}

const PAGE = 1000

/** The filter choices: what the library actually holds, with counts. */
export async function loadLibraryFacets(db: SupabaseClient): Promise<LibraryFacets> {
  const rows: { source_key: string; category: string | null; doc_type: DocType; language: 'he' | 'en' }[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('knowledge_items')
      .select('source_key, category, doc_type, language')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...((data ?? []) as typeof rows))
    if (!data || data.length < PAGE) break
  }
  const { data: names } = await db.from('sources').select('key, name')
  const nameOf = new Map((names ?? []).map((s) => [s.key as string, s.name as string]))
  return summarizeFacets(rows, nameOf)
}

export function summarizeFacets(
  rows: { source_key: string; category: string | null; doc_type: DocType; language: 'he' | 'en' }[],
  nameOf: Map<string, string> = new Map(),
): LibraryFacets {
  const tally = <K extends string>(values: (K | null)[]) => {
    const m = new Map<K, number>()
    for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }
  return {
    sources: tally(rows.map((r) => r.source_key)).map(([key, count]) => ({ key, name: nameOf.get(key) ?? key, count })),
    categories: tally(rows.map((r) => r.category)).map(([value, count]) => ({ value, count })),
    types: tally(rows.map((r) => r.doc_type)).map(([value, count]) => ({ value, count })),
    languages: tally(rows.map((r) => r.language)).map(([value, count]) => ({ value, count })),
  }
}

/** One knowledge item for the article view, as the signed-in user (RLS). */
export type ArticleItem = MetaRow & { body: string; case_id: string | null }

export async function loadArticle(db: SupabaseClient, id: string): Promise<ArticleItem | null> {
  const { data, error } = await db.from('knowledge_items').select(`${META}, body, case_id`).eq('id', id).maybeSingle()
  if (error) throw error
  return (data as ArticleItem | null) ?? null
}
