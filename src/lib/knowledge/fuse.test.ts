import { expect, test } from 'vitest'
import { fuseResults } from './fuse'
import type { Hit, TrustTier } from './types'

function hit(itemId: string, tier: TrustTier, rank: number, versions: string[] = [], chunk = 0): Hit {
  return { chunkId: `${itemId}-${chunk}`, itemId, trustTier: tier, priorityVersions: versions, rank }
}

test('keyword-only exact error hit survives into top k', () => {
  const vector = Array.from({ length: 20 }, (_, i) => hit(`v${i}`, 'community', i + 1))
  const keyword = [hit('exact', 'official', 1)]
  expect(fuseResults(vector, keyword, { k: 12 }).map(h => h.itemId)).toContain('exact')
})

test('verified outranks community at equal rank', () => {
  const r = fuseResults([hit('c', 'community', 1)], [hit('v', 'verified', 1)], {})
  expect(r[0].itemId).toBe('v')
})

test('a chunk in both lists beats chunks in one list', () => {
  const r = fuseResults([hit('a', 'community', 1), hit('b', 'community', 2)], [hit('b', 'community', 1)], {})
  expect(r[0].itemId).toBe('b')
})

test('one best chunk per item, top k, default k 12', () => {
  const vector = Array.from({ length: 30 }, (_, i) => hit(`i${i}`, 'community', i + 1))
  const keyword = [hit('i5', 'community', 1, [], 7)]
  const r = fuseResults(vector, keyword, {})
  expect(r).toHaveLength(12)
  expect(new Set(r.map(h => h.itemId)).size).toBe(12)
  // i5's keyword chunk (rank 1) beats its vector chunk (rank 6), so it is the one kept.
  expect(r.find(h => h.itemId === 'i5')?.chunkId).toBe('i5-7')
})

test('version hint boosts items with the same major version', () => {
  const r = fuseResults([hit('old', 'community', 1, ['22.1'])], [hit('new', 'community', 1, ['25.0'])], {
    versionHint: '25.1',
  })
  expect(r[0].itemId).toBe('new')
  const r2 = fuseResults([hit('old', 'community', 1, ['22.1'])], [hit('new', 'community', 1, ['25.0'])], {
    versionHint: 'v22',
  })
  expect(r2[0].itemId).toBe('old')
})

test('ranks in the output are 1-based fused positions', () => {
  const r = fuseResults([hit('a', 'community', 1), hit('b', 'community', 2)], [], {})
  expect(r.map(h => h.rank)).toEqual([1, 2])
})

test('exact error-code hits stay in the top k even when many chunks overlap both lists', () => {
  const both = Array.from({ length: 10 }, (_, i) => hit(`o${i}`, 'official', i + 1))
  const keyword = [...both.map((h) => ({ ...h, rank: h.rank + 1 })), hit('exact', 'community', 12)]
  const r = fuseResults(both, keyword, { k: 8, exact: [hit('exact', 'community', 1)] })
  expect(r.map((h) => h.itemId)).toContain('exact')
  expect(r[0].itemId).toBe('exact')
})
