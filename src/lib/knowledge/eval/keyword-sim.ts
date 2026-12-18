import { chunk } from '../chunk'
import type { QueryTerm } from '../query'
import { extraTerms, words } from '../terms'
import type { Hit } from '../types'
import type { EvalDoc } from './fixtures'

/**
 * In-memory stand-ins for the two keyword SQL functions, for the offline evaluation only.
 * Tokens approximate Postgres' 'simple' parser (lower-cased words, dotted codes kept whole).
 *  - legacyKeyword: 0002 match_chunks_keyword — websearch_to_tsquery with AND rewritten to OR, ranked by
 *    ts_rank_cd, which for an OR query grows with the number of matching occurrences (no term rarity).
 *  - termsKeyword: 0003 match_chunks_terms — the same formula as the SQL: per concept group, the best
 *    member's weight x idf; a title match adds half; summed over groups.
 */
export type IndexedChunk = {
  chunkId: string
  itemId: string
  doc: EvalDoc
  tokens: string[]
  terms: Set<string>
  titleTokens: string[]
  titleTerms: Set<string>
}

export function buildIndex(docs: EvalDoc[]): IndexedChunk[] {
  return docs.flatMap((doc) => {
    const titleTokens = words(doc.title)
    const titleTerms = withForms(titleTokens)
    return chunk(doc.body).map((text, ord) => {
      const tokens = words(text)
      return { chunkId: `${doc.id}#${ord}`, itemId: doc.id, doc, tokens, terms: withForms(tokens), titleTokens, titleTerms }
    })
  })
}

export function legacyKeyword(index: IndexedChunk[], query: string, n = 40): Hit[] {
  const items: string[][] = []
  const rest = query.replace(/"([^"]*)"/g, (_, phrase: string) => {
    items.push(words(phrase))
    return ' '
  })
  words(rest).forEach((w) => items.push([w]))
  const scored = index
    .map((c) => ({ c, score: items.reduce((sum, item) => sum + occurrences(c.tokens, item), 0) }))
    .filter((x) => x.score > 0)
  return toHits(scored, n, false)
}

export function termsKeyword(index: IndexedChunk[], terms: QueryTerm[], n = 40): Hit[] {
  const N = Math.max(index.length, 1)
  const weighted = terms
    .map((t) => {
      const seq = t.text.split(' ').filter(Boolean)
      const df = index.filter((c) => matches(c.tokens, c.terms, seq)).length
      return { group: t.group, seq, s: t.weight * Math.log(1 + (N - df + 0.5) / (df + 0.5)) }
    })
    .filter((t) => t.seq.length > 0)
  const scored = index.map((c) => {
    const groups = new Map<number, { text: number; title: number }>()
    for (const t of weighted) {
      const g = groups.get(t.group) ?? { text: 0, title: 0 }
      if (matches(c.tokens, c.terms, t.seq)) g.text = Math.max(g.text, t.s)
      if (matches(c.titleTokens, c.titleTerms, t.seq)) g.title = Math.max(g.title, t.s)
      groups.set(t.group, g)
    }
    let score = 0
    for (const g of groups.values()) score += g.text + 0.5 * g.title
    // As the SQL: in units of the largest possible idf.
    return { c, score: score / Math.log(1 + (N + 0.5) / 0.5) }
  })
  return toHits(
    scored.filter((x) => x.score > 0),
    n,
    true,
  )
}

function withForms(tokens: string[]): Set<string> {
  return new Set(tokens.flatMap((t) => [t, ...extraTerms(t)]))
}

/** A single term matches the word or its forms; a phrase matches consecutive words as written. */
function matches(tokens: string[], terms: Set<string>, seq: string[]): boolean {
  return seq.length === 1 ? terms.has(seq[0]) : occurrences(tokens, seq) > 0
}

function occurrences(tokens: string[], seq: string[]): number {
  if (seq.length === 0) return 0
  let count = 0
  for (let i = 0; i + seq.length <= tokens.length; i++) if (seq.every((w, j) => tokens[i + j] === w)) count++
  return count
}

/** `terms`: the 0003 function also returns the item date and its score; the legacy one returns neither. */
function toHits(scored: { c: IndexedChunk; score: number }[], n: number, terms: boolean): Hit[] {
  return scored
    .sort((a, b) => b.score - a.score || a.c.chunkId.localeCompare(b.c.chunkId))
    .slice(0, n)
    .map(({ c, score }, i) => ({
      chunkId: c.chunkId,
      itemId: c.itemId,
      trustTier: c.doc.trustTier,
      priorityVersions: [],
      rank: i + 1,
      ...(terms ? { updatedAt: c.doc.updatedAt, score } : {}),
    }))
}
