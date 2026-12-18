import { expect, test } from 'vitest'
import { fuseResults, recencyFactor } from './fuse'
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

const NOW = new Date('2026-12-17T00:00:00Z')
const dated = (h: Hit, updatedAt: string | null): Hit => ({ ...h, updatedAt })

test('trust tier breaks near-ties but does not override relevance', () => {
  // A verified fix one place lower still wins; one far down the list does not.
  expect(fuseResults([], [hit('c', 'community', 1), hit('v', 'verified', 2)], {})[0].itemId).toBe('v')
  const many = Array.from({ length: 8 }, (_, i) => hit(`x${i}`, 'community', i + 2))
  const r = fuseResults([], [hit('best', 'community', 1), ...many, hit('v', 'verified', 10)], {})
  expect(r[0].itemId).toBe('best')
  // Order of tiers at equal rank: verified > official > vendor > community.
  const tiers = (['community', 'vendor', 'official', 'verified'] as const).map((t) => fuseResults([], [hit(t, t, 1)], {})[0].score)
  expect([...tiers].sort((a, b) => a - b)).toEqual(tiers)
})

test('recency: a much older item loses a tie, an undated item is not penalised', () => {
  const r = fuseResults([], [dated(hit('old', 'official', 1), '2018-01-01'), dated(hit('new', 'official', 1, [], 1), '2026-01-01')], {
    now: NOW,
  })
  expect(r[0].itemId).toBe('new')
  expect(recencyFactor(null, NOW.getTime())).toBe(1)
  expect(recencyFactor('2025-06-01', NOW.getTime())).toBe(1)
  expect(recencyFactor('2010-01-01', NOW.getTime())).toBe(0.9)
  expect(recencyFactor('2022-12-17', NOW.getTime())).toBeCloseTo(0.95, 2)
})

test('the item date is taken from whichever list returns it', () => {
  const r = fuseResults([hit('a', 'official', 1)], [dated(hit('a', 'official', 1), '2010-01-01')], { now: NOW })
  expect(r[0].updatedAt).toBe('2010-01-01')
})

test('an old exact error-code match still beats every fresh verified non-exact hit', () => {
  const fresh = Array.from({ length: 10 }, (_, i) => dated(hit(`v${i}`, 'verified', i + 1, ['25.1']), '2026-12-01'))
  const exact = [dated(hit('code', 'community', 30), '2012-01-01')]
  const r = fuseResults(fresh, fresh, { exact, phrase: [fresh[0]], versionHint: '25.1', now: NOW })
  expect(r[0].itemId).toBe('code')
})

test('a quoted-message match leads plain fused hits but follows exact code matches', () => {
  const both = [hit('top', 'verified', 1, ['25.1'])]
  const r = fuseResults(both, both, {
    phrase: [hit('msg', 'community', 5)],
    exact: [hit('code', 'community', 9)],
    versionHint: '25.1',
  })
  expect(r.map((h) => h.itemId)).toEqual(['code', 'msg', 'top'])
})

const scored = (itemId: string, rank: number, score: number): Hit => ({ ...hit(itemId, 'community', rank), score })

test('with evidence, a keyword hit that matched only generic words is dropped', () => {
  const floor = { keywordMin: 1, keywordRatio: 0.7, evidenceMin: 1.15, evidenceRatio: 0.65, legacyMaxRank: 3, vectorOnlyMaxRank: 0 }
  // "interfaces and data load" matched "ממשק", "נתונים", "שגיאה": a high keyword score but no specific concept.
  const keyword = [scored('web-guide', 1, 2.7), scored('load-guide', 2, 2.5), scored('weak', 3, 2.2)]
  const evidence = [scored('web-guide', 1, 2.5), scored('weak', 2, 1.2)]
  expect(fuseResults([], keyword, { floor, evidence }).map((h) => h.itemId)).toEqual(['web-guide'])
  // Without evidence the generic match would be shown.
  expect(fuseResults([], keyword, { floor }).map((h) => h.itemId)).toEqual(['web-guide', 'load-guide', 'weak'])
})

test('with evidence, legacy keyword hits without scores keep the legacy floor', () => {
  const floor = { keywordMin: 1, keywordRatio: 0.7, evidenceMin: 1.15, evidenceRatio: 0.65, legacyMaxRank: 3, vectorOnlyMaxRank: 0 }
  const keyword = [hit('a', 'community', 1), hit('b', 'community', 2)]
  expect(fuseResults([], keyword, { floor, evidence: [] }).map((h) => h.itemId)).toEqual(['a', 'b'])
})
