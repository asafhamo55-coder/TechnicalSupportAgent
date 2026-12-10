/**
 * Embedding provider boundary. Everything else calls `embed()` only, so the
 * provider can be swapped and tests can mock this module.
 * Current provider: Voyage `voyage-3.5`, 1024 dimensions.
 */

export const EMBEDDING_DIM = 1024
const VOYAGE_URL = 'https://api.voyageai.com/v1/embeddings'
const MODEL = 'voyage-3.5'
const BATCH = 64

type VoyageResponse = { data: { index: number; embedding: number[] }[] }

export async function embed(texts: string[], inputType: 'document' | 'query'): Promise<number[][]> {
  if (texts.length === 0) return []
  const key = process.env.VOYAGE_API_KEY
  if (!key) throw new Error('Missing required environment variable VOYAGE_API_KEY')

  const out: number[][] = []
  for (let i = 0; i < texts.length; i += BATCH) {
    out.push(...(await embedBatch(texts.slice(i, i + BATCH), inputType, key)))
  }
  return out
}

async function embedBatch(input: string[], inputType: 'document' | 'query', key: string): Promise<number[][]> {
  const res = await fetch(VOYAGE_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, model: MODEL, input_type: inputType, output_dimension: EMBEDDING_DIM }),
  })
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
