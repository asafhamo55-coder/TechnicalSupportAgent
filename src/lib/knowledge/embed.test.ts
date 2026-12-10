import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { embed } from './embed'

type Body = { input: string[]; model: string; input_type: string; output_dimension: number }

const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body)) as Body
  // Return data out of order to prove results are re-ordered by index.
  const data = body.input.map((t, index) => ({ index, embedding: [Number(t.slice(1))] })).reverse()
  return new Response(JSON.stringify({ data }), { status: 200 })
})

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('VOYAGE_API_KEY', 'test-key')
  fetchMock.mockClear()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('calls Voyage voyage-3.5 at 1024 dims in batches of 64, preserving order', async () => {
  const texts = Array.from({ length: 130 }, (_, i) => `t${i}`)
  const out = await embed(texts, 'document')

  expect(fetchMock).toHaveBeenCalledTimes(3)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('https://api.voyageai.com/v1/embeddings')
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key')
  const sizes = fetchMock.mock.calls.map(([, i]) => (JSON.parse(String(i.body)) as Body).input.length)
  expect(sizes).toEqual([64, 64, 2])
  const body = JSON.parse(String(init.body)) as Body
  expect(body).toMatchObject({ model: 'voyage-3.5', input_type: 'document', output_dimension: 1024 })

  expect(out).toEqual(texts.map((_, i) => [i]))
})

test('empty input makes no request', async () => {
  expect(await embed([], 'query')).toEqual([])
  expect(fetchMock).not.toHaveBeenCalled()
})

test('throws on HTTP errors and on a missing key', async () => {
  fetchMock.mockResolvedValueOnce(new Response('bad input', { status: 400 }))
  await expect(embed(['x'], 'query')).rejects.toThrow(/400/)
  vi.stubEnv('VOYAGE_API_KEY', '')
  await expect(embed(['x'], 'query')).rejects.toThrow(/VOYAGE_API_KEY/)
})

test('retries a 429 after waiting, then succeeds', async () => {
  vi.useFakeTimers()
  fetchMock.mockImplementationOnce(async () => new Response('slow down', { status: 429, headers: { 'retry-after': '2' } }))
  const p = embed(['t1'], 'query')
  await vi.advanceTimersByTimeAsync(2000)
  await expect(p).resolves.toEqual([[1]])
  expect(fetchMock).toHaveBeenCalledTimes(2)
  vi.useRealTimers()
})

test('gives up after repeated 429s with a clear error', async () => {
  vi.useFakeTimers()
  fetchMock.mockImplementation(async () => new Response('slow down', { status: 429 }))
  const p = embed(['t1'], 'query').catch((e: Error) => e)
  await vi.advanceTimersByTimeAsync(10 * 60_000)
  expect(String(await p)).toMatch(/429/)
  vi.useRealTimers()
  fetchMock.mockReset()
})
