import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { embedPending, planBatches, type PendingChunk } from './backfill'
import { estimateTokens } from './embed'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    throw new Error('tests pass a fake db')
  },
}))

type Chunk = { id: string; text: string; created_at: string; embedding: string | null; tier: string; title: string }

/** Minimal in-memory stand-in for the supabase-js calls backfill.ts makes. */
function fakeDb(chunks: Chunk[]) {
  const updates: string[] = []
  function from(table: string) {
    if (table !== 'knowledge_chunks') throw new Error(`unexpected table ${table}`)
    const filters: ((c: Chunk) => boolean)[] = []
    let head = false
    let limit = Infinity
    let patch: Partial<Chunk> | null = null
    const run = () => {
      const rows = chunks.filter((c) => filters.every((f) => f(c)))
      if (patch) {
        for (const r of rows) {
          Object.assign(r, patch)
          updates.push(r.id)
        }
        return { error: null }
      }
      if (head) return { count: rows.length, error: null }
      const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      return {
        data: sorted.slice(0, limit).map((c) => ({ id: c.id, text: c.text, created_at: c.created_at, knowledge_items: { title: c.title, trust_tier: c.tier } })),
        error: null,
      }
    }
    const api = {
      select: (_cols: string, opts?: { head?: boolean }) => ((head = !!opts?.head), api),
      update: (p: Partial<Chunk>) => ((patch = p), api),
      is: (col: 'embedding', v: null) => (filters.push((c) => c[col] === v), api),
      eq: (col: string, v: string) => (filters.push((c) => (col === 'id' ? c.id === v : c.tier === v)), api),
      order: () => api,
      limit: (n: number) => ((limit = n), api),
      then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => Promise.resolve(run()).then(resolve, reject),
    }
    return api
  }
  return { db: { from } as never, updates }
}

const chunk = (id: string, tier: string, created: string, text = `text ${id}`): Chunk => ({
  id, text, created_at: created, embedding: null, tier, title: `T${id}`,
})

const fakeEmbed = vi.fn(async (texts: string[]) => texts.map((_, i) => [i]))

beforeEach(() => {
  fakeEmbed.mockClear()
})

test('embeds only pending chunks, verified before official before community, oldest first', async () => {
  const chunks = [
    chunk('c-old', 'community', '2026-01-01'),
    chunk('o-new', 'official', '2026-03-01'),
    chunk('v1', 'verified', '2026-05-01'),
    chunk('o-old', 'official', '2026-02-01'),
    { ...chunk('done', 'verified', '2026-01-01'), embedding: '[1]' },
  ]
  const { db, updates } = fakeDb(chunks)
  const r = await embedPending({ db, embed: fakeEmbed })

  const sent = fakeEmbed.mock.calls.flatMap(([texts]) => texts)
  expect(sent).toEqual(['Tv1\n\ntext v1', 'To-old\n\ntext o-old', 'To-new\n\ntext o-new', 'Tc-old\n\ntext c-old'])
  expect(fakeEmbed).toHaveBeenCalledWith(expect.any(Array), 'document', { wait: true })
  expect(updates).not.toContain('done')
  expect(chunks.every((c) => c.embedding !== null)).toBe(true)
  expect(r).toMatchObject({ embedded: 4, requests: 1, rateLimited: false, pending: 0 })
})

test('respects the limit and reports what is still pending', async () => {
  const { db } = fakeDb(Array.from({ length: 10 }, (_, i) => chunk(`c${i}`, 'official', `2026-01-${10 + i}`)))
  const r = await embedPending({ db, embed: fakeEmbed, limit: 3 })
  expect(r.embedded).toBe(3)
  expect(r.pending).toBe(7)
})

test('batches stay within the per-request size and the overall token budget', () => {
  // ~1000 tokens each (4000 ASCII chars).
  const chunks: PendingChunk[] = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, title: 't', text: 'x'.repeat(3997) }))
  const batches = planBatches(chunks, { budget: 10_000, maxRequestTokens: 8_000 })
  const tokens = (b: PendingChunk[]) => b.reduce((n, c) => n + estimateTokens(`${c.title}\n\n${c.text}`), 0)
  for (const b of batches) expect(tokens(b)).toBeLessThanOrEqual(8_000)
  expect(batches.reduce((n, b) => n + tokens(b), 0)).toBeLessThanOrEqual(10_000)
  expect(batches.map((b) => b.length)).toEqual([8, 2])
})

test('batches hold at most 64 inputs', () => {
  const chunks: PendingChunk[] = Array.from({ length: 100 }, (_, i) => ({ id: `c${i}`, title: 't', text: 'short' }))
  expect(planBatches(chunks, { budget: 1e9, maxRequestTokens: 1e9 }).map((b) => b.length)).toEqual([64, 36])
})

test('a single chunk larger than the budget still goes, alone', () => {
  const big: PendingChunk = { id: 'big', title: 't', text: 'x'.repeat(50_000) }
  const batches = planBatches([big, { id: 's', title: 't', text: 'small' }], { budget: 10_000, maxRequestTokens: 8_000 })
  expect(batches).toEqual([[big]])
})

test('Hebrew text is estimated denser than ASCII', () => {
  expect(estimateTokens('שלום עולם')).toBeGreaterThan(estimateTokens('hello wor'))
})

test('a run spends at most the budget, so a big backlog is spread over several runs', async () => {
  const chunks = Array.from({ length: 30 }, (_, i) => chunk(`c${String(i).padStart(2, '0')}`, 'official', '2026-01-01', 'x'.repeat(3990)))
  const { db } = fakeDb(chunks)
  const r = await embedPending({ db, embed: fakeEmbed, budget: 10_000 })
  expect(r.tokens).toBeLessThanOrEqual(10_000)
  expect(r.embedded).toBe(10)
  expect(r.requests).toBe(2)
  expect(r.pending).toBe(20)
})

test('wait: false stops at a 429 and reports it, keeping what was already embedded', async () => {
  const chunks = Array.from({ length: 4 }, (_, i) => chunk(`c${i}`, 'official', `2026-01-0${i + 1}`, 'x'.repeat(3990)))
  const { db } = fakeDb(chunks)
  const embed = vi
    .fn()
    .mockImplementationOnce(async (texts: string[]) => texts.map(() => [1]))
    .mockRejectedValueOnce(new Error('Voyage embeddings failed: 429 slow down'))
  const r = await embedPending({ db, embed, maxRequestTokens: 2_000, wait: false })
  expect(embed).toHaveBeenCalledWith(expect.any(Array), 'document', { wait: false })
  // ~1K tokens each, 2K per request: the first request carries two chunks, the second hits the 429.
  expect(embed).toHaveBeenCalledTimes(2)
  expect(r).toMatchObject({ embedded: 2, requests: 1, rateLimited: true, pending: 2 })
})

test('other embedding errors are not swallowed', async () => {
  const { db } = fakeDb([chunk('a', 'official', '2026-01-01')])
  const embed = vi.fn().mockRejectedValue(new Error('Voyage embeddings failed: 401 bad key'))
  await expect(embedPending({ db, embed, wait: false })).rejects.toThrow(/401/)
})

// With wait: true the real embed() backs off on 429 (its existing pacing) and the backfill completes.
const fetchMock = vi.fn()
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('wait: true backs off on a 429 using embed() pacing, then stores the vectors', async () => {
  vi.useFakeTimers()
  vi.stubEnv('VOYAGE_API_KEY', 'test-key')
  vi.stubGlobal('fetch', fetchMock)
  fetchMock
    .mockResolvedValueOnce(new Response('slow down', { status: 429, headers: { 'retry-after': '30' } }))
    .mockImplementationOnce(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { input: string[] }
      return new Response(JSON.stringify({ data: body.input.map((_, index) => ({ index, embedding: [index] })) }), { status: 200 })
    })
  const chunks = [chunk('a', 'verified', '2026-01-01')]
  const { db } = fakeDb(chunks)
  const p = embedPending({ db, wait: true })
  await vi.advanceTimersByTimeAsync(29_000)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1_000)
  await expect(p).resolves.toMatchObject({ embedded: 1, rateLimited: false, pending: 0 })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(chunks[0].embedding).toBe(JSON.stringify([0]))
})
