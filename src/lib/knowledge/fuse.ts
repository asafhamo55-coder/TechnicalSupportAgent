import type { Hit, TrustTier } from './types'

// Trust order verified > official > vendor > community, as a tie-breaker worth about two places at the
// top of a list (1.3/11 ~ 1/(10+3)), not an override: a verified fix that matches a ticket weakly (its text is
// a whole past ticket, full of generic words) must not outrank the article that answers it. With the
// previous 1.5 and rrfK 60, a verified fix at rank 8 beat the best community match (offline eval, keyword-only).
export const DEFAULT_TIER_BOOST: Record<TrustTier, number> = {
  verified: 1.3,
  official: 1.15,
  vendor: 1.05,
  community: 1.0,
}

// Smaller than the usual 60: with two lists of 40, rank differences near the top should still count.
const DEFAULT_RRF_K = 10
const VERSION_BOOST = 1.15
// Exact error-code matches outrank anything else (max RRF sum is 2/11 ~ 0.18; with every multiplier < 0.3).
const EXACT_BONUS = 1
// A quoted error message found as written: above any plain fused score (0.4 x 0.9 > 0.3), below any exact
// code match even after every multiplier ((0.4 + 0.18) x 1.3 x 1.15 = 0.87 < 1 x 0.9).
const PHRASE_BONUS = 0.4
// Recency: no penalty up to 2 years, then down linearly to x0.9 at 6 years. Mild on purpose:
// an old article that still matches is better than nothing, and the exact bonus survives it.
const RECENT_YEARS = 2
const OLD_YEARS = 6
const OLDEST_FACTOR = 0.9
const YEAR_MS = 365.25 * 24 * 3600 * 1000

export type FusedHit = Hit & { score: number }

/**
 * Reciprocal Rank Fusion of the vector and keyword lists.
 * score(chunk) = sum over lists of 1/(rrfK + rank), x tier boost,
 * x 1.15 when versionHint shares a major version with the item, x 0.9-1.0 for age (when known).
 * Exact error-code hits get +1 and quoted-message hits +0.4 before the multipliers, so they lead.
 * Keeps the best chunk per item (one result per document) and returns the top k with 1-based fused ranks.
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
    /** Hits from a phrase search on quoted error messages; ranked above plain fused hits. */
    phrase?: Hit[]
    /** Reference time for the recency factor (tests). */
    now?: Date
    /** Drop weak candidates (fewer results rather than unrelated ones). Off when omitted. */
    floor?: RelevanceFloor
    /**
     * Keyword hits on the query's specific concepts only (SearchQuery.evidence). With a floor, a keyword hit
     * must also clear the evidence floor here: matching only generic words is not evidence.
     */
    evidence?: Hit[]
  },
): FusedHit[] {
  const k = opts.k ?? 12
  const rrfK = opts.rrfK ?? DEFAULT_RRF_K
  const tierBoost = opts.tierBoost ?? DEFAULT_TIER_BOOST
  const hintMajor = majorOf(opts.versionHint)
  const floor = opts.floor

  const rrf = new Map<string, { hit: Hit; sum: number; strong: boolean }>()
  const add = (hit: Hit, inc: number, strong: boolean) => {
    const entry = rrf.get(hit.chunkId) ?? { hit: { ...hit }, sum: 0, strong: false }
    // Not every list returns the item date (the vector list does not); keep it from whichever does.
    entry.hit.updatedAt ??= hit.updatedAt
    entry.sum += inc
    entry.strong ||= strong
    rrf.set(hit.chunkId, entry)
  }
  for (const hit of vector) add(hit, 1 / (rrfK + hit.rank), !floor || hit.rank <= floor.vectorOnlyMaxRank)
  for (const hit of passing(keyword, floor, opts.evidence)) add(hit, 1 / (rrfK + hit.rank), true)
  for (const hit of opts.exact ?? []) add(hit, EXACT_BONUS + 1 / (rrfK + hit.rank), true)
  // A quoted phrase is often a setting or screen name that many articles mention: with a floor, it lifts
  // a chunk that is relevant on its own but is not evidence by itself (an exact error code is).
  for (const hit of opts.phrase ?? []) add(hit, PHRASE_BONUS, !floor)
  const now = (opts.now ?? new Date()).getTime()

  const bestPerItem = new Map<string, FusedHit>()
  for (const { hit, sum, strong } of rrf.values()) {
    // A chunk only a distant vector neighbour, with no keyword evidence, is not shown.
    if (!strong) continue
    let score = sum * (tierBoost[hit.trustTier] ?? 1)
    if (hintMajor && hit.priorityVersions.some((v) => majorOf(v) === hintMajor)) score *= VERSION_BOOST
    score *= recencyFactor(hit.updatedAt, now)
    const prev = bestPerItem.get(hit.itemId)
    if (!prev || score > prev.score) bestPerItem.set(hit.itemId, { ...hit, score })
  }

  return [...bestPerItem.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((h, i) => ({ ...h, rank: i + 1 }))
}

/**
 * Relevance floor: showing an unrelated article is worse than showing none.
 *  - Keyword hits with a score (match_chunks_terms: sum over matched concepts of weight x idf, in units of the
 *    largest possible idf) must reach `keywordMin` and `keywordRatio` of the best hit's score.
 *  - With evidence (the same search on the specific concepts only), a keyword hit must also reach
 *    `evidenceMin` and `evidenceRatio` of the best evidence score: generic words (screen, interface, data,
 *    error, user, Priority, Web) can reorder results but never make one relevant on their own.
 *  - Keyword hits without a score (legacy match_chunks_keyword, before migration 0003) count only in the
 *    top `legacyMaxRank`.
 *  - A chunk found only by the vector search counts only in its top `vectorOnlyMaxRank`: nearest
 *    neighbours always exist, related or not, and the vector list carries no distance.
 * Exact error-code hits always count. Quoted-phrase hits lift a chunk but do not count on their own.
 */
export type RelevanceFloor = {
  keywordMin: number
  keywordRatio: number
  evidenceMin: number
  evidenceRatio: number
  legacyMaxRank: number
  vectorOnlyMaxRank: number
}

// keywordMin/keywordRatio: calibrated on the offline evaluation (src/lib/knowledge/eval, keyword-only, 3 results):
// keywordMin is flat between 0.75 and 1.5; keywordRatio 0.7 is where the Hebrew design-privileges ticket stops
// showing the printing and login guides. Lower ratios (0.5-0.6) let more unrelated items through on the live
// knowledge base too.
// evidenceMin/evidenceRatio: calibrated on the live knowledge base (~570 items, ~2,100 chunks: guides, release
// notes, developer portal, partner sites), 4 real tickets and 12 written ones (he and en), with the vector search:
// one specific concept found only in a title scores ~1.0 (three "Priority Analytics" release notes for a ticket
// about the Web Extension), so 1.15; at 1.3 answerable tickets start to come back empty. evidenceRatio 0.65
// drops the load-interfaces guide for the Excel-export crash ticket (evidence 1.03 against 1.76); 0.75 costs
// relevant second guides. Offline, evidenceMin 1.15 keeps hit@3 at 91%.
// vectorOnlyMaxRank 0 (every result needs keyword evidence): the vector list carries no distance, and its first
// neighbour is shown even for a ticket nothing answers.
export const RELEVANCE_FLOOR: RelevanceFloor = {
  keywordMin: 1,
  keywordRatio: 0.7,
  evidenceMin: 1.15,
  evidenceRatio: 0.65,
  legacyMaxRank: 3,
  vectorOnlyMaxRank: 0,
}

function passing(hits: Hit[], floor: RelevanceFloor | undefined, evidence: Hit[] | undefined): Hit[] {
  if (!floor) return hits
  const best = Math.max(0, ...hits.map((h) => h.score ?? 0))
  const min = Math.max(floor.keywordMin, best * floor.keywordRatio)
  const strong = hits.filter((h) => (h.score === undefined ? h.rank <= floor.legacyMaxRank : h.score >= min))
  if (!evidence || hits.every((h) => h.score === undefined)) return strong
  const byChunk = new Map(evidence.map((h) => [h.chunkId, h.score ?? 0]))
  const bestEvidence = Math.max(0, ...byChunk.values())
  const evidenceMin = Math.max(floor.evidenceMin, bestEvidence * floor.evidenceRatio)
  return strong.filter((h) => (byChunk.get(h.chunkId) ?? 0) >= evidenceMin)
}

/** 1 for recent or undated items, down to 0.9 for items last updated 6+ years ago. */
export function recencyFactor(updatedAt: string | null | undefined, now: number): number {
  const t = updatedAt ? Date.parse(updatedAt) : NaN
  if (Number.isNaN(t)) return 1
  const years = (now - t) / YEAR_MS
  if (years <= RECENT_YEARS) return 1
  const f = 1 - ((years - RECENT_YEARS) / (OLD_YEARS - RECENT_YEARS)) * (1 - OLDEST_FACTOR)
  return Math.max(OLDEST_FACTOR, f)
}

/** "25.1" -> "25", "v22" -> "22", null/garbage -> null. */
function majorOf(version: string | null | undefined): string | null {
  return version?.match(/\d+/)?.[0] ?? null
}
