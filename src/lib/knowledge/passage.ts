import { extractErrorCodes } from './codes'

const SENTENCE_SPLIT = /(?<=[.!?])\s+|\n+/
const WORD = /[\p{L}\p{N}][\p{L}\p{N}_-]{2,}/gu
const CODE_WEIGHT = 3

/**
 * The sentences of `text` that best answer `query`, starting at a sentence boundary:
 * shown instead of a chunk cut at an arbitrary character.
 */
export function bestPassage(text: string, query: string, maxChars = 350): string {
  const sentences = text.split(SENTENCE_SPLIT).map((s) => s.trim()).filter(Boolean)
  const terms = new Set((query.toLowerCase().match(WORD) ?? []).filter((w) => w.length > 3))
  const codes = extractErrorCodes(query).map((c) => c.toLowerCase())
  const score = (s: string) => {
    const lower = s.toLowerCase()
    const words = new Set(lower.match(WORD) ?? [])
    return [...terms].filter((t) => words.has(t)).length + codes.filter((c) => lower.includes(c)).length * CODE_WEIGHT
  }
  let best = -1
  let bestScore = 0
  sentences.forEach((s, i) => {
    const sc = score(s)
    if (sc > bestScore) [best, bestScore] = [i, sc]
  })
  if (best < 0) return cut(text.trim(), maxChars)
  // A relevant sentence just before the best one is usually its context.
  if (best > 0 && score(sentences[best - 1]) > 0) best -= 1
  let out = sentences[best]
  for (let i = best + 1; i < sentences.length && out.length + sentences[i].length + 1 <= maxChars; i++) out += ` ${sentences[i]}`
  return cut(out, maxChars)
}

function cut(s: string, max: number): string {
  if (s.length <= max) return s
  const at = s.lastIndexOf(' ', max)
  return `${s.slice(0, at > 0 ? at : max)}…`
}
