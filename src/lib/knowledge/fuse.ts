import type { Hit, TrustTier } from './types'

export const DEFAULT_TIER_BOOST: Record<TrustTier, number> = {
  verified: 1.5,
  official: 1.2,
  vendor: 1.1,
  community: 1.0,
}

const VERSION_BOOST = 1.15
// Exact error-code matches outrank anything fusion alone can score (max RRF sum is ~0.03).
const EXACT_BONUS = 1

export type FusedHit = Hit & { score: number }

/**
 * Reciprocal Rank Fusion of the vector and keyword lists.
 * score(chunk) = sum over lists of 1/(rrfK + rank), x tier boost,
 * x 1.15 when versionHint shares a major version with the item.
 * Keeps the best chunk per item and returns the top k with 1-based fused ranks.
 */
export function fuseResults(
  vector: Hit[],
  keyword: Hit[],
  opts: {
    k?: number
    rrfK?: number
    tierBoost?: Record<TrustTier, number>
    versionHint?: string | null
    /** Hits from a keyword search on extracted error codes; always ranked first. */
    exact?: Hit[]
  },
): FusedHit[] {
  const k = opts.k ?? 12
  const rrfK = opts.rrfK ?? 60
  const tierBoost = opts.tierBoost ?? DEFAULT_TIER_BOOST
  const hintMajor = majorOf(opts.versionHint)

  const rrf = new Map<string, { hit: Hit; sum: number }>()
  for (const hit of [...vector, ...keyword]) {
    const entry = rrf.get(hit.chunkId) ?? { hit, sum: 0 }
    entry.sum += 1 / (rrfK + hit.rank)
    rrf.set(hit.chunkId, entry)
  }
  for (const hit of opts.exact ?? []) {
    const entry = rrf.get(hit.chunkId) ?? { hit, sum: 0 }
    entry.sum += EXACT_BONUS + 1 / (rrfK + hit.rank)
    rrf.set(hit.chunkId, entry)
  }

  const bestPerItem = new Map<string, FusedHit>()
  for (const { hit, sum } of rrf.values()) {
    let score = sum * (tierBoost[hit.trustTier] ?? 1)
    if (hintMajor && hit.priorityVersions.some((v) => majorOf(v) === hintMajor)) score *= VERSION_BOOST
    const prev = bestPerItem.get(hit.itemId)
    if (!prev || score > prev.score) bestPerItem.set(hit.itemId, { ...hit, score })
  }

  return [...bestPerItem.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((h, i) => ({ ...h, rank: i + 1 }))
}

/** "25.1" -> "25", "v22" -> "22", null/garbage -> null. */
function majorOf(version: string | null | undefined): string | null {
  return version?.match(/\d+/)?.[0] ?? null
}
