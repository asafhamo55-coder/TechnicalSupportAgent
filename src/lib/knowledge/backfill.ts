import { createAdminClient } from '@/lib/supabase/admin'
import { embed as voyageEmbed, estimateTokens, FREE_TIER, isRateLimitError, MAX_REQUEST_TOKENS } from './embed'
import type { TrustTier } from './types'

/**
 * "Store now, embed later": upsertKnowledge stores chunks with embedding NULL (keyword-searchable at
 * once); this backfill gives them vectors afterwards, within the Voyage free-tier budget.
 *
 * One call embeds at most `limit` chunks and at most `budget` estimated tokens (default: one minute of
 * the free tier), so callers pace themselves by calling it about once a minute:
 *  - Inngest (embedPendingJob): one call per step, step.sleep between steps, wait: false.
 *  - scripts/embed-pending.ts: loops until nothing is pending, wait: true.
 */

/** verified > official > vendor > community; oldest first within a tier. */
export const TIER_ORDER: readonly TrustTier[] = ['verified', 'official', 'vendor', 'community']

const BATCH_INPUTS = 64

export type PendingChunk = { id: string; text: string; title: string; created_at?: string }

export type EmbedPendingResult = {
  /** Chunks that received an embedding in this call. */
  embedded: number
  requests: number
  /** Estimated tokens sent. */
  tokens: number
  /** Voyage answered 429 (only with wait: false; with wait: true embed() backs off itself). */
  rateLimited: boolean
  /** Chunks still without an embedding after this call. */
  pending: number
}

type Db = ReturnType<typeof createAdminClient>

export type EmbedPendingOptions = {
  /** Max chunks this call. Default 200. */
  limit?: number
  /** Max estimated tokens this call. Default: the free tier's tokens per minute. */
  budget?: number
  /** Max estimated tokens per Voyage request. Default MAX_REQUEST_TOKENS. */
  maxRequestTokens?: number
  /**
   * true: on 429 wait and retry using embed()'s back-off (scripts). false: stop at the first 429 and
   * report rateLimited so the caller can sleep outside a serverless step (Inngest). Default true.
   */
  wait?: boolean
  db?: Db
  embed?: typeof voyageEmbed
}

/** Embed chunks whose embedding IS NULL, highest trust tier first, within the token budget. */
export async function embedPending(opts: EmbedPendingOptions = {}): Promise<EmbedPendingResult> {
  const db = opts.db ?? createAdminClient()
  const embed = opts.embed ?? voyageEmbed
  const limit = opts.limit ?? 200
  const budget = opts.budget ?? FREE_TIER.tokensPerMinute
  const maxRequestTokens = Math.min(opts.maxRequestTokens ?? MAX_REQUEST_TOKENS, budget)
  const wait = opts.wait ?? true

  const result: EmbedPendingResult = { embedded: 0, requests: 0, tokens: 0, rateLimited: false, pending: 0 }
  const chunks = await pendingChunks(db, limit)

  for (const batch of planBatches(chunks, { budget, maxRequestTokens })) {
    const inputs = batch.map(embedInput)
    let vectors: number[][]
    try {
      vectors = await embed(inputs, 'document', { wait })
    } catch (err) {
      if (!wait && isRateLimitError(err)) {
        result.rateLimited = true
        break
      }
      throw err
    }
    result.requests++
    result.tokens += inputs.reduce((n, t) => n + estimateTokens(t), 0)
    await writeEmbeddings(db, batch, vectors)
    result.embedded += batch.length
  }

  result.pending = await countPendingEmbeddings(db)
  return result
}

/** Same text upsertKnowledge would have embedded inline: the item title, then the chunk. */
export const embedInput = (c: PendingChunk) => `${c.title}\n\n${c.text}`

/**
 * Splits chunks (already in priority order) into requests: each ≤ BATCH_INPUTS inputs and
 * ≤ maxRequestTokens, all together ≤ budget. A single chunk larger than the request size still
 * goes alone (only as the first request, so the budget is exceeded at most by one chunk).
 */
export function planBatches(
  chunks: PendingChunk[],
  { budget, maxRequestTokens }: { budget: number; maxRequestTokens: number },
): PendingChunk[][] {
  const out: PendingChunk[][] = []
  let current: PendingChunk[] = []
  let currentTokens = 0
  let spent = 0
  for (const c of chunks) {
    const t = estimateTokens(embedInput(c))
    const fitsRequest = current.length < BATCH_INPUTS && currentTokens + t <= maxRequestTokens
    if (!fitsRequest && current.length > 0) {
      out.push(current)
      current = []
      currentTokens = 0
    }
    const first = out.length === 0 && current.length === 0
    if (!first && spent + t > budget) break
    current.push(c)
    currentTokens += t
    spent += t
  }
  if (current.length > 0) out.push(current)
  return out
}

type PendingRow = { id: string; text: string; created_at: string; knowledge_items: { title: string } | { title: string }[] }

async function pendingChunks(db: Db, limit: number): Promise<PendingChunk[]> {
  const out: PendingChunk[] = []
  for (const tier of TIER_ORDER) {
    if (out.length >= limit) break
    const { data, error } = await db
      .from('knowledge_chunks')
      .select('id, text, created_at, knowledge_items!inner(title, trust_tier)')
      .is('embedding', null)
      .eq('knowledge_items.trust_tier', tier)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(limit - out.length)
    if (error) throw error
    for (const r of (data ?? []) as unknown as PendingRow[]) {
      const item = Array.isArray(r.knowledge_items) ? r.knowledge_items[0] : r.knowledge_items
      out.push({ id: r.id, text: r.text, title: item?.title ?? '', created_at: r.created_at })
    }
  }
  return out
}

async function writeEmbeddings(db: Db, batch: PendingChunk[], vectors: number[][]) {
  if (vectors.length !== batch.length) throw new Error(`expected ${batch.length} embeddings, got ${vectors.length}`)
  // One update per chunk. A chunk replaced meanwhile (item re-chunked) no longer exists: 0 rows, no harm.
  const results = await Promise.all(
    batch.map((c, i) =>
      db.from('knowledge_chunks').update({ embedding: JSON.stringify(vectors[i]) }).eq('id', c.id).is('embedding', null),
    ),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}

/** Chunks still without an embedding (keyword-searchable only). */
export async function countPendingEmbeddings(db: Db): Promise<number> {
  const { count, error } = await db
    .from('knowledge_chunks')
    .select('id', { count: 'exact', head: true })
    .is('embedding', null)
  if (error) throw error
  return count ?? 0
}
