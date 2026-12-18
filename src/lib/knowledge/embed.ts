/**
 * Embedding provider boundary. Everything else calls `embed()` only, so the
 * provider can be swapped and tests can mock this module.
 * Current provider: Voyage `voyage-3.5`, 1024 dimensions.
 */

export const EMBEDDING_DIM = 1024
const VOYAGE_URL = 'https://api.voyageai.com/v1/embeddings'
const MODEL = 'voyage-3.5'
const BATCH = 64
// The free tier allows 10K tokens/min; ~4 chars per token keeps one request at ≤ ~8K tokens.
const MAX_BATCH_CHARS = 32_000
// Rate limits (e.g. 3 requests/min on an account without billing) are waited out, not fatal.
const MAX_RETRIES = 6
const BASE_WAIT_MS = 20_000
const MAX_WAIT_MS = 60_000

/** Voyage free tier (no billing on the account). */
export const FREE_TIER = { tokensPerMinute: 10_000, requestsPerMinute: 3 } as const
/** Largest single request, in estimated tokens (same headroom as MAX_BATCH_CHARS). */
export const MAX_REQUEST_TOKENS = 8_000

/**
 * Conservative token estimate without a tokenizer: ~4 chars per token for ASCII text,
 * ~2 for everything else (Hebrew tokenizes denser). Over-estimating only means smaller batches.
 */
export function estimateTokens(text: string): number {
  let ascii = 0
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) < 128) ascii++
  return Math.ceil(ascii / 4 + (text.length - ascii) / 2)
}

/** True for the error `embed()` throws when Voyage answered 429 (rate limit). */
export function isRateLimitError(err: unknown): boolean {
  return err instanceof Error && /Voyage embeddings failed: 429\b/.test(err.message)
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type VoyageResponse = { data: { index: number; embedding: number[] }[] }

export async function embed(
  texts: string[],
  inputType: 'document' | 'query',
  // wait: false fails fast on rate limits instead of backing off (interactive callers).
  opts: { wait?: boolean } = {},
): Promise<number[][]> {
  if (texts.length === 0) return []
  const key = process.env.VOYAGE_API_KEY
  if (!key) throw new Error('Missing required environment variable VOYAGE_API_KEY')

  const out: number[][] = []
  for (const batch of batches(texts)) out.push(...(await embedBatch(batch, inputType, key, opts.wait ?? inputType === 'document')))
  return out
}

function batches(texts: string[]): string[][] {
  const out: string[][] = []
  let current: string[] = []
  let chars = 0
  for (const t of texts) {
    if (current.length > 0 && (current.length >= BATCH || chars + t.length > MAX_BATCH_CHARS)) {
      out.push(current)
      current = []
      chars = 0
    }
    current.push(t)
    chars += t.length
  }
  if (current.length > 0) out.push(current)
  return out
}

async function embedBatch(input: string[], inputType: 'document' | 'query', key: string, wait: boolean): Promise<number[][]> {
  let res: Response
  for (let attempt = 0; ; attempt++) {
    res = await fetch(VOYAGE_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, model: MODEL, input_type: inputType, output_dimension: EMBEDDING_DIM }),
    })
    // Searches and case closing must answer now; only ingestion waits.
    const retryable = wait && (res.status === 429 || res.status >= 500)
    if (!retryable || attempt >= MAX_RETRIES) break
    const retryAfter = Number(res.headers.get('retry-after'))
    await sleep(retryAfter > 0 ? retryAfter * 1000 : Math.min(BASE_WAIT_MS * 2 ** attempt, MAX_WAIT_MS))
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Voyage embeddings failed: ${res.status} ${detail.slice(0, 200)}`)
  }
  const json = (await res.json()) as VoyageResponse
  if (json.data?.length !== input.length) {
    throw new Error(`Voyage returned ${json.data?.length ?? 0} embeddings for ${input.length} inputs`)
  }
  return [...json.data].sort((a, b) => a.index - b.index).map((d) => d.embedding)
}
