import { createHash } from 'node:crypto'
import { beforeEach, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from './types'

type Call = { table: string; op: string; payload?: unknown }
const calls: Call[] = []
let existing: { id: string; content_hash: string | null } | null = null

function query(table: string) {
  const api: Record<string, unknown> = {}
  const chain = () => api
  Object.assign(api, {
    select: chain,
    eq: chain,
    maybeSingle: async () => ({ data: existing, error: null }),
    single: async () => ({ data: { id: 'item-1' }, error: null }),
    upsert: (payload: unknown) => (calls.push({ table, op: 'upsert', payload }), api),
    delete: () => (calls.push({ table, op: 'delete' }), api),
    update: (payload: unknown) => (calls.push({ table, op: 'update', payload }), api),
    insert: async (payload: unknown) => (calls.push({ table, op: 'insert', payload }), { error: null }),
    then: (resolve: (v: unknown) => void) => resolve({ error: null }),
  })
  return api
}

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: query }), ownerUserId: () => 'owner-1' }))
const embed = vi.fn()
vi.mock('./embed', () => ({ embed: (...a: unknown[]) => embed(...a) }))

const { upsertKnowledge } = await import('./store')

const input: KnowledgeInput = {
  sourceKey: 'verified', externalId: 'c1', sourceUrl: null, title: 'Mail fix', language: 'en', docType: 'verified_fix',
  trustTier: 'verified', priorityVersions: [], interface: 'any', category: 'email', publishedAt: null, updatedAt: null,
  body: 'Problem: mail. Fix: switch to OAuth.', caseId: 'c1',
}
const hashOf = (body: string) => createHash('sha256').update(body).digest('hex')

const inserted = () =>
  calls.find((c) => c.table === 'knowledge_chunks' && c.op === 'insert')?.payload as { embedding: unknown; text: string }[] | undefined
const hashWrites = () =>
  calls.filter((c) => c.table === 'knowledge_items' && c.op === 'update').map((c) => (c.payload as { content_hash: string }).content_hash)

beforeEach(() => {
  calls.length = 0
  existing = null
  embed.mockReset()
})

test('by default stores chunks without embedding them (keyword-searchable now, embedded later)', async () => {
  await expect(upsertKnowledge(input)).resolves.toEqual({ id: 'item-1', changed: true })
  expect(embed).not.toHaveBeenCalled()
  const rows = inserted()!
  expect(rows.length).toBeGreaterThan(0)
  expect(rows.every((r) => r.embedding === null)).toBe(true)
  // Not stale: the hash is written, so the next sync skips it; the backfill embeds the chunks.
  expect(hashWrites()).toEqual([hashOf(input.body)])
})

test('an unchanged body is skipped: no chunk writes, no embedding', async () => {
  existing = { id: 'item-1', content_hash: hashOf(input.body) }
  await expect(upsertKnowledge(input, { embedding: 'inline' })).resolves.toEqual({ id: 'item-1', changed: false })
  expect(embed).not.toHaveBeenCalled()
  expect(calls.some((c) => c.table === 'knowledge_chunks')).toBe(false)
  // Metadata still refreshed, with the hash kept.
  const up = calls.find((c) => c.op === 'upsert')!.payload as { content_hash: string }
  expect(up.content_hash).toBe(hashOf(input.body))
})

test('a changed body replaces the chunks, which clears their embeddings', async () => {
  existing = { id: 'item-1', content_hash: hashOf('old body') }
  await expect(upsertKnowledge(input)).resolves.toEqual({ id: 'item-1', changed: true })
  const ops = calls.filter((c) => c.table === 'knowledge_chunks').map((c) => c.op)
  expect(ops).toEqual(['delete', 'insert'])
  expect(inserted()!.every((r) => r.embedding === null)).toBe(true)
  // Hash cleared while chunks are replaced, then set last.
  expect((calls.find((c) => c.op === 'upsert')!.payload as { content_hash: string | null }).content_hash).toBeNull()
  expect(hashWrites()).toEqual([hashOf(input.body)])
})

test('inline mode embeds before writing and stores the vectors', async () => {
  embed.mockImplementation(async (texts: string[]) => texts.map(() => [0.1, 0.2]))
  await upsertKnowledge(input, { embedding: 'inline' })
  expect(embed).toHaveBeenCalledWith([expect.stringMatching(/^Mail fix\n\n/)], 'document')
  expect(inserted()!.every((r) => r.embedding === JSON.stringify([0.1, 0.2]))).toBe(true)
})

test('inline mode fails without writing anything when embedding fails', async () => {
  embed.mockRejectedValue(new Error('Voyage embeddings failed: 429'))
  await expect(upsertKnowledge(input, { embedding: 'inline' })).rejects.toThrow(/429/)
  expect(calls).toEqual([])
})

test('best-effort mode stores the item for the backfill when embedding fails', async () => {
  embed.mockRejectedValue(new Error('Voyage embeddings failed: 429'))
  await expect(upsertKnowledge(input, { bestEffortEmbedding: true })).resolves.toEqual({ id: 'item-1', changed: true })
  expect(inserted()!.every((r) => r.embedding === null)).toBe(true)
  expect(embed).toHaveBeenCalledWith(expect.any(Array), 'document', { wait: false })
  expect(hashWrites()).toEqual([hashOf(input.body)])
})
