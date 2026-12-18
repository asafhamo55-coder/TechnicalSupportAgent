import { createHash } from 'node:crypto'
import { createAdminClient, ownerUserId } from '@/lib/supabase/admin'
import { chunk } from './chunk'
import { embed } from './embed'
import { scrub } from './scrub'
import type { KnowledgeInput } from './types'

/**
 * How new chunks get their embeddings:
 *  - 'deferred' (default): stored with embedding NULL, keyword-searchable at once; the backfill
 *    (embedPending: Inngest every 10 minutes, or `pnpm embed:pending`) adds vectors later.
 *  - 'inline': embed before writing (waits out rate limits); an embedding failure changes nothing.
 *  - 'best-effort': try once without waiting (closing a case); on failure, same as 'deferred'.
 */
export type EmbeddingMode = 'deferred' | 'inline' | 'best-effort'

/**
 * Inserts or updates one knowledge item (keyed by sourceKey + externalId).
 * The body and title are scrubbed first. When the scrubbed body's sha256 is
 * unchanged, only metadata is updated (chunks and their embeddings are kept) and
 * `changed` is false. Otherwise the chunks are replaced, which also drops their
 * old embeddings; the new chunks are embedded according to `embedding`.
 *
 * content_hash is written last, after the new chunks are in place, so a
 * failure part-way leaves the item marked stale and the next run retries.
 * A chunk without an embedding is not stale: the backfill picks it up.
 */
export async function upsertKnowledge(
  input: KnowledgeInput,
  opts: {
    embedding?: EmbeddingMode
    /** @deprecated use `embedding: 'best-effort'` */
    bestEffortEmbedding?: boolean
  } = {},
): Promise<{ id: string; changed: boolean }> {
  const mode: EmbeddingMode = opts.embedding ?? (opts.bestEffortEmbedding ? 'best-effort' : 'deferred')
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

  // Inline modes embed before writing anything, so an embedding failure changes nothing.
  const texts = unchanged ? [] : chunk(body)
  let vectors: (number[] | null)[] = texts.map(() => null)
  if (mode !== 'deferred' && texts.length > 0) {
    const inputs = texts.map((t) => `${title}\n\n${t}`)
    vectors =
      mode === 'best-effort'
        ? await embed(inputs, 'document', { wait: false }).catch((e) => {
            console.warn('embedding deferred to the backfill; stored for keyword search for now', e)
            return texts.map(() => null)
          })
        : await embed(inputs, 'document')
  }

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

  // Replacing the chunks drops their embeddings too; the new ones start pending unless embedded above.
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

  const fin = await db.from('knowledge_items').update({ content_hash: hash }).eq('id', id)
  if (fin.error) throw fin.error
  return { id, changed: true }
}
