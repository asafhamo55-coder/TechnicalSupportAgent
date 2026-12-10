import { beforeEach, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from './types'

type Call = { table: string; op: string; payload?: unknown }
const calls: Call[] = []

function query(table: string) {
  const api: Record<string, unknown> = {}
  const chain = () => api
  Object.assign(api, {
    select: chain,
    eq: chain,
    maybeSingle: async () => ({ data: null, error: null }),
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

beforeEach(() => {
  calls.length = 0
  embed.mockReset()
})

test('best-effort mode stores the item with keyword-searchable chunks when embedding fails', async () => {
  embed.mockRejectedValue(new Error('Voyage embeddings failed: 429'))
  await expect(upsertKnowledge(input, { bestEffortEmbedding: true })).resolves.toEqual({ id: 'item-1', changed: true })
  const ins = calls.find((c) => c.table === 'knowledge_chunks' && c.op === 'insert')!.payload as { embedding: unknown }[]
  expect(ins.every((r) => r.embedding === null)).toBe(true)
  // content_hash stays null, which marks the item stale for a later re-embed.
  expect(calls.some((c) => c.op === 'update')).toBe(false)
  expect(embed).toHaveBeenCalledWith(expect.any(Array), 'document', { wait: false })
})

test('default mode still fails when embedding fails', async () => {
  embed.mockRejectedValue(new Error('Voyage embeddings failed: 429'))
  await expect(upsertKnowledge(input)).rejects.toThrow(/429/)
})
