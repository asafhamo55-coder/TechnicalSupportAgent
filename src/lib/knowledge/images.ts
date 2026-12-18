import type { SupabaseClient } from '@supabase/supabase-js'
import { KNOWLEDGE_IMAGE_URL_SECONDS, THUMBNAILS_PER_ITEM, type KnowledgeImageView } from './image-view'

/**
 * Screenshots linked to knowledge items (public.knowledge_images, private bucket `knowledge-images`,
 * migration 0005). The UI passes the signed-in user's client, so RLS decides what can be read and
 * signed; the connector passes the service-role client.
 */
export const KNOWLEDGE_IMAGE_BUCKET = 'knowledge-images'

export type KnowledgeImageRow = {
  item_id: string
  storage_path: string
  ord: number
  caption: string | null
  width: number | null
  height: number | null
}

const COLUMNS = 'item_id, storage_path, ord, caption, width, height'
const PAGE = 1000

/** Rows for these items in reading order; `perItem` keeps only each item's first pictures. */
export async function listImageRows(db: SupabaseClient, itemIds: string[], perItem?: number): Promise<KnowledgeImageRow[]> {
  if (itemIds.length === 0) return []
  let q = db.from('knowledge_images').select(COLUMNS).in('item_id', itemIds)
  if (perItem !== undefined) q = q.lt('ord', perItem)
  const { data, error } = await q.order('item_id').order('ord').limit(PAGE)
  if (error) throw error
  return (data ?? []) as KnowledgeImageRow[]
}

/**
 * Short-lived signed URLs (one request for all of them). A picture that cannot be signed keeps
 * `url: null` and is simply not shown.
 */
export async function signImages(
  db: SupabaseClient,
  rows: KnowledgeImageRow[],
  seconds = KNOWLEDGE_IMAGE_URL_SECONDS,
): Promise<KnowledgeImageView[]> {
  if (rows.length === 0) return []
  const paths = [...new Set(rows.map((r) => r.storage_path))]
  const { data, error } = await db.storage.from(KNOWLEDGE_IMAGE_BUCKET).createSignedUrls(paths, seconds)
  if (error) throw error
  const byPath = new Map((data ?? []).map((s) => [s.path, s.error ? null : s.signedUrl]))
  return rows.map((r) => ({
    itemId: r.item_id,
    ord: r.ord,
    url: byPath.get(r.storage_path) ?? null,
    caption: r.caption,
    width: r.width,
    height: r.height,
  }))
}

/** Every picture of one item, signed, in reading order. */
export async function loadItemImages(db: SupabaseClient, itemId: string): Promise<KnowledgeImageView[]> {
  return signImages(db, await listImageRows(db, [itemId]))
}

/** The first few pictures of each item, signed, grouped by item. Never throws: pictures are extras. */
export async function loadThumbnails(
  db: SupabaseClient,
  itemIds: string[],
  perItem = THUMBNAILS_PER_ITEM,
): Promise<Map<string, KnowledgeImageView[]>> {
  const out = new Map<string, KnowledgeImageView[]>()
  try {
    for (const v of await signImages(db, await listImageRows(db, itemIds, perItem))) {
      out.set(v.itemId, [...(out.get(v.itemId) ?? []), v])
    }
  } catch (err) {
    console.warn('knowledge thumbnails: load failed', err)
  }
  return out
}

/** How many pictures each item has (items without any are absent). */
export async function countImages(db: SupabaseClient, itemIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  if (itemIds.length === 0) return counts
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('knowledge_images')
      .select('item_id')
      .in('item_id', itemIds)
      .order('item_id')
      .order('ord')
      .range(from, from + PAGE - 1)
    if (error) throw error
    for (const r of data ?? []) counts.set(r.item_id as string, (counts.get(r.item_id as string) ?? 0) + 1)
    if (!data || data.length < PAGE) return counts
  }
}

/** One picture as base64 for the Claude connector. */
export type KnowledgeImageData = {
  ord: number
  caption: string | null
  width: number | null
  height: number | null
  mimeType: string
  data: string
}

/** The item's first `max` pictures, downloaded (service role), plus how many it has in all. */
export async function downloadKnowledgeImages(
  db: SupabaseClient,
  itemId: string,
  max: number,
): Promise<{ images: KnowledgeImageData[]; total: number }> {
  const rows = await listImageRows(db, [itemId])
  const images: KnowledgeImageData[] = []
  for (const r of rows.slice(0, max)) {
    const { data, error } = await db.storage.from(KNOWLEDGE_IMAGE_BUCKET).download(r.storage_path)
    if (error || !data) continue
    const bytes = Buffer.from(await data.arrayBuffer())
    images.push({
      ord: r.ord,
      caption: r.caption,
      width: r.width,
      height: r.height,
      mimeType: data.type && data.type.startsWith('image/') ? data.type : 'image/png',
      data: bytes.toString('base64'),
    })
  }
  return { images, total: rows.length }
}
