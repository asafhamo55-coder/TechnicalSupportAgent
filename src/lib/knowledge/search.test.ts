import { beforeEach, expect, test, vi } from 'vitest'

type RpcCall = { fn: string; args: Record<string, unknown> }

const state = vi.hoisted(() => ({
  calls: [] as RpcCall[],
  termsMissing: false,
}))

const row = { chunk_id: 'c1', item_id: 'i1', trust_tier: 'official', priority_versions: ['25.1'], rank: 1 }

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      state.calls.push({ fn, args })
      if (fn === 'match_chunks_terms' && state.termsMissing) {
        return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.match_chunks_terms' } }
      }
      if (fn === 'match_chunks_terms') {
        const weak = { ...row, chunk_id: 'c2', item_id: 'i2', rank: 2, updated_at: null, score: 0.4 }
        return { data: [{ ...row, updated_at: '2026-01-01T00:00:00Z', score: 3 }, weak], error: null }
      }
      return { data: [row], error: null }
    },
    from: (table: string) => ({
      select: () => ({
        in: async () =>
          table === 'knowledge_items'
            ? {
                data: [
                  {
                    id: 'i1',
                    title: 'Mail fails',
                    source_url: null,
                    trust_tier: 'official',
                    doc_type: 'faq',
                    updated_at: '2026-01-01T00:00:00Z',
                    priority_versions: ['25.1'],
                    case_id: null,
                  },
                ],
                error: null,
              }
            : { data: [{ id: 'c1', text: 'Sending fails with 535 5.7.3. Switch the mail method to OAuth.' }], error: null },
      }),
    }),
  }),
}))

// Rate-limited embeddings: keyword-only mode.
vi.mock('./embed', () => ({ embed: vi.fn(async () => Promise.reject(new Error('Voyage embeddings failed: 429'))) }))

beforeEach(() => {
  state.calls = []
  state.termsMissing = false
  vi.resetModules()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

const ticket = 'היי, החשבוניות לא יוצאות במייל: "535 5.7.3 Authentication unsuccessful". דחוף!'

test('keyword search sends grouped, weighted terms to match_chunks_terms; codes and phrases searched on their own', async () => {
  const { searchKnowledge } = await import('./search')
  const results = await searchKnowledge(ticket)
  expect(results[0]).toMatchObject({ itemId: 'i1', title: 'Mail fails' })
  expect(results[0].highlight).toContain('535 5.7.3')
  // The weak keyword match (score 0.4) is below the relevance floor.
  expect(results.map((r) => r.itemId)).toEqual(['i1'])

  const termCalls = state.calls.filter((c) => c.fn === 'match_chunks_terms')
  // Main query, codes, quoted messages, and the evidence query (specific concepts only, searched deeper).
  expect(termCalls).toHaveLength(4)
  const evidence = termCalls.find((c) => c.args.n === 200)!
  expect(evidence.args.terms).toEqual(expect.arrayContaining(['535 5.7.3', 'חשבוניות']))
  const main = termCalls.find((c) => (c.args.terms as string[]).includes('חשבוניות'))!
  expect(main.args.terms).toEqual(expect.arrayContaining(['535 5.7.3', 'invoice', 'mail']))
  expect((main.args.term_groups as number[]).length).toBe((main.args.terms as string[]).length)
  expect((main.args.term_weights as number[]).length).toBe((main.args.terms as string[]).length)
  expect(main.args.terms).not.toContain('היי')
  expect(termCalls.map((c) => c.args.terms)).toEqual(
    expect.arrayContaining([['535 5.7.3'], ['535 5.7.3 authentication unsuccessful']]),
  )
  expect(state.calls.some((c) => c.fn === 'match_chunks_keyword')).toBe(false)
})

test('without migration 0003 it falls back to match_chunks_keyword with the built query, and stops retrying', async () => {
  state.termsMissing = true
  const { searchKnowledge } = await import('./search')
  const results = await searchKnowledge(ticket)
  expect(results).toHaveLength(1)
  const legacy = state.calls.filter((c) => c.fn === 'match_chunks_keyword').map((c) => c.args.q as string)
  expect(legacy).toEqual(expect.arrayContaining(['"535 5.7.3"', '"535 5.7.3 Authentication unsuccessful"']))
  expect(legacy.find((q) => q.includes('חשבוניות'))).toContain('invoice')

  state.calls = []
  await searchKnowledge(ticket)
  expect(state.calls.some((c) => c.fn === 'match_chunks_terms')).toBe(false)
})

test('a filler-only query searches nothing and returns nothing', async () => {
  const { searchKnowledge } = await import('./search')
  expect(await searchKnowledge('היי תודה')).toEqual([])
  expect(state.calls).toEqual([])
})
