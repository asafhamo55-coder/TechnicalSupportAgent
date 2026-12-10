import { createHash } from 'node:crypto'
import { createAdminClient, ownerUserId } from '@/lib/supabase/admin'
import { chunk } from './chunk'
import { embed } from './embed'
import { scrub } from './scrub'
import type { KnowledgeInput } from './types'

/**
 * Inserts or updates one knowledge item (keyed by sourceKey + externalId).
 * The body and title are scrubbed first. When the scrubbed body's sha256 is
 * unchanged, only metadata is updated (no re-embed) and `changed` is false.
 * Otherwise chunks are re-embedded and replaced.
 *
 * content_hash is written last, after the new chunks are in place, so a
 * failure part-way leaves the item marked stale and the next run retries.
 */
export async function upsertKnowledge(
  input: KnowledgeInput,
  // Best effort (closing a case): if embedding fails, keep the item keyword-searchable and stale.
  opts: { bestEffortEmbedding?: boolean } = {},
): Promise<{ id: string; changed: boolean }> {
  const db = createAdminClient()
  const body = scrub(input.body)
  const title = scrub(input.title)
  const hash = createHash('sha256').update(body).digest('hex')

  const existing = await db
    .from('knowledge_items')
    .select('id, content_hash')
    .eq('source_key', input.sourceKey)
    .eq('external_id', input.externalId)
    .maybeSingle()
  if (existing.error) throw existing.error
  const unchanged = existing.data?.content_hash === hash

  // Embed before writing anything, so an embedding failure changes nothing.
  const texts = unchanged ? [] : chunk(body)
  let vectors: (number[] | null)[] = []
  if (!unchanged) {
    const inputs = texts.map((t) => `${title}\n\n${t}`)
    vectors = opts.bestEffortEmbedding
      ? await embed(inputs, 'document', { wait: false }).catch((e) => {
          console.warn('embedding deferred; stored for keyword search only', e)
          return texts.map(() => null)
        })
      : await embed(inputs, 'document')
  }
  const embedded = vectors.every((v) => v !== null)

  const row = {
    owner_id: ownerUserId(),
    source_key: input.sourceKey,
    external_id: input.externalId,
    source_url: input.sourceUrl,
    title,
    language: input.language,
    doc_type: input.docType,
    trust_tier: input.trustTier,
    priority_versions: input.priorityVersions,
    interface: input.interface,
    category: input.category,
    published_at: input.publishedAt,
    updated_at: input.updatedAt,
    case_id: input.caseId ?? null,
    body,
    // Cleared until the new chunks are stored (set at the end).
    content_hash: unchanged ? hash : null,
  }
  const saved = await db
    .from('knowledge_items')
    .upsert(row, { onConflict: 'source_key,external_id' })
    .select('id')
    .single()
  if (saved.error) throw saved.error
  const id = saved.data.id as string
  if (unchanged) return { id, changed: false }

  const del = await db.from('knowledge_chunks').delete().eq('item_id', id)
  if (del.error) throw del.error

  if (texts.length > 0) {
    const ins = await db.from('knowledge_chunks').insert(
      texts.map((text, ord) => ({
        owner_id: row.owner_id,
        item_id: id,
        ord,
        text,
        embedding: vectors[ord] ? JSON.stringify(vectors[ord]) : null,
      })),
    )
    if (ins.error) throw ins.error
  }

  // Without embeddings the hash stays null, so the item is re-processed on a later run.
  if (embedded) {
    const fin = await db.from('knowledge_items').update({ content_hash: hash }).eq('id', id)
    if (fin.error) throw fin.error
  }
  return { id, changed: true }
}
