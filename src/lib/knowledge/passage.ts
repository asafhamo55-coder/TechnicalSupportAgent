import { extractErrorCodes } from './codes'

const PARAGRAPH_SPLIT = /\n+/
const SENTENCE_SPLIT = /(?<=[.!?])\s+/
const WORD = /[\p{L}\p{N}][\p{L}\p{N}_-]{2,}/gu
const CODE_WEIGHT = 3

export type HighlightedPassage = {
  /** The highlight plus its surrounding paragraph context, whole sentences, at most maxChars. */
  passage: string
  /** The single sentence that best answers the query, contained verbatim in `passage` ('' when nothing matches). */
  highlight: string
}

/**
 * Extractive answer (research: "highlight the answering sentence inside its paragraph"): the best-scoring
 * sentence is the highlight; the passage grows around it inside the same paragraph, whole sentences only,
 * taking a relevant sentence just before it first, then the sentences after it, then the ones before.
 */
export function bestPassageWithHighlight(text: string, query: string, maxChars = 350): HighlightedPassage {
  const paragraphs = text
    .split(PARAGRAPH_SPLIT)
    .map((p) => p.split(SENTENCE_SPLIT).map((s) => s.trim()).filter(Boolean))
    .filter((p) => p.length > 0)
  const terms = new Set((query.toLowerCase().match(WORD) ?? []).filter((w) => w.length > 3))
  const codes = extractErrorCodes(query).map((c) => c.toLowerCase())
  const score = (s: string) => {
    const lower = s.toLowerCase()
    const words = new Set(lower.match(WORD) ?? [])
    return [...terms].filter((t) => words.has(t)).length + codes.filter((c) => lower.includes(c)).length * CODE_WEIGHT
  }

  let best: { p: number; s: number } | null = null
  let bestScore = 0
  paragraphs.forEach((sentences, p) =>
    sentences.forEach((sentence, s) => {
      const sc = score(sentence)
      if (sc > bestScore) [best, bestScore] = [{ p, s }, sc]
    }),
  )
  if (!best) return { passage: cut(text.trim(), maxChars), highlight: '' }

  const { p, s } = best as { p: number; s: number }
  const para = paragraphs[p]
  const highlight = para[s]
  if (highlight.length > maxChars) {
    const passage = cut(highlight, maxChars)
    return { passage, highlight: passage.replace(/…$/, '') }
  }
  let [from, to] = [s, s]
  const len = () => para.slice(from, to + 1).join(' ').length
  const tryAdd = (f: number, t: number) => {
    const [pf, pt] = [from, to]
    ;[from, to] = [f, t]
    if (len() > maxChars) [from, to] = [pf, pt]
    return from === f && to === t
  }
  // A relevant sentence just before the best one is usually its context.
  if (s > 0 && score(para[s - 1]) > 0) tryAdd(s - 1, to)
  while (to + 1 < para.length && tryAdd(from, to + 1));
  while (from > 0 && tryAdd(from - 1, to));
  return { passage: para.slice(from, to + 1).join(' '), highlight }
}

/**
 * The sentences of `text` that best answer `query`, starting at a sentence boundary:
 * shown instead of a chunk cut at an arbitrary character.
 */
export function bestPassage(text: string, query: string, maxChars = 350): string {
  return bestPassageWithHighlight(text, query, maxChars).passage
}

function cut(s: string, max: number): string {
  if (s.length <= max) return s
  const at = s.lastIndexOf(' ', max)
  return `${s.slice(0, at > 0 ? at : max)}…`
}
