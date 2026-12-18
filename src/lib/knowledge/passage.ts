import { buildSearchQuery, type QueryTerm } from './query'
import { wordForms, words } from './terms'

const SENTENCE_SPLIT = /(?<=[.!?])\s+/
const CODE_WEIGHT = 3
const PHRASE_WEIGHT = 2
// A word that matches only through a Hebrew prefix or plural form, or only as a synonym, counts a bit less.
const FORM_MATCH = 0.9
const SYNONYM_MATCH = 0.6
const LIST_ITEM = /^\s*(?:[-*•–]|\d{1,2}[.)]|[א-ת][.)])\s+/
// A sentence that leans on the one before it ("This means...", "לכן...") is not shown without it.
const DANGLING = /^(?:this|that|it|these|those|they|then|also|however|otherwise|in this case|זה|זו|זאת|לכן|אז|בנוסף|כמו כן|לאחר מכן|במקרה זה|במקרה כזה)(?=[\s,.:]|$)/i

export type HighlightedPassage = {
  /** The highlight plus its surrounding paragraph context, whole sentences, at most maxChars. */
  passage: string
  /** The single sentence that best answers the query, contained verbatim in `passage` ('' when nothing matches). */
  highlight: string
}

/** A sentence and what joins it to the previous one (a space, or a line break inside a list). */
type Unit = { text: string; sep: string }

/**
 * Extractive answer (research: "highlight the answering sentence inside its paragraph"): the best-scoring
 * sentence is the highlight; the passage grows around it inside the same paragraph, whole sentences only,
 * taking a relevant sentence just before it first (always, when the highlight leans on it), then the
 * sentences after it, then the ones before. A list and the line that introduces it count as one paragraph,
 * so a step is shown with its neighbours and lead-in. Query words match with their Hebrew prefixes,
 * plural forms and Hebrew/English synonyms (buildSearchQuery); error codes count most.
 */
export function bestPassageWithHighlight(text: string, query: string, maxChars = 350): HighlightedPassage {
  const paragraphs = toParagraphs(text)
  const score = sentenceScorer(query)

  let best: { p: number; s: number } | null = null
  let bestScore = 0
  paragraphs.forEach((units, p) =>
    units.forEach((unit, s) => {
      const sc = score(unit.text)
      if (sc > bestScore) [best, bestScore] = [{ p, s }, sc]
    }),
  )
  if (!best) return { passage: cut(text.trim(), maxChars), highlight: '' }

  const { p, s } = best as { p: number; s: number }
  const para = paragraphs[p]
  const highlight = para[s].text
  if (highlight.length > maxChars) {
    const passage = cut(highlight, maxChars)
    return { passage, highlight: passage.replace(/…$/, '') }
  }
  let [from, to] = [s, s]
  const join = (f: number, t: number) => para.slice(f, t + 1).map((u, i) => (i === 0 ? u.text : u.sep + u.text)).join('')
  const tryAdd = (f: number, t: number) => {
    if (join(f, t).length > maxChars) return false
    ;[from, to] = [f, t]
    return true
  }
  // A relevant sentence just before the best one is usually its context; a dangling one needs it.
  if (s > 0 && (score(para[s - 1].text) > 0 || DANGLING.test(highlight))) tryAdd(s - 1, to)
  while (to + 1 < para.length && tryAdd(from, to + 1));
  while (from > 0 && tryAdd(from - 1, to));
  return { passage: join(from, to), highlight }
}

/**
 * The sentences of `text` that best answer `query`, starting at a sentence boundary:
 * shown instead of a chunk cut at an arbitrary character.
 */
export function bestPassage(text: string, query: string, maxChars = 350): string {
  return bestPassageWithHighlight(text, query, maxChars).passage
}

/** Lines are paragraphs, except that list items join the list (and its lead-in line) above them. */
function toParagraphs(text: string): Unit[][] {
  const out: { units: Unit[]; list: boolean; leadIn: boolean }[] = []
  for (const raw of text.split(/\n+/)) {
    const line = raw.trim()
    if (!line) continue
    const sentences = line.split(SENTENCE_SPLIT).map((x) => x.trim()).filter(Boolean)
    // "2. Open the form": the step number is not a sentence of its own.
    if (sentences.length > 1 && /^(?:\d{1,2}|[א-ת])\.$/.test(sentences[0])) sentences.splice(0, 2, `${sentences[0]} ${sentences[1]}`)
    const isItem = LIST_ITEM.test(line)
    const prev = out[out.length - 1]
    if (isItem && prev && (prev.list || prev.leadIn)) {
      sentences.forEach((t, i) => prev.units.push({ text: t, sep: i === 0 ? '\n' : ' ' }))
      prev.list = true
      continue
    }
    out.push({ units: sentences.map((t) => ({ text: t, sep: ' ' })), list: isItem, leadIn: /:$/.test(line) })
  }
  return out.map((p) => p.units).filter((u) => u.length > 0)
}

/** Scores a sentence by the query concepts it contains (each concept once, by its best member) plus codes. */
function sentenceScorer(query: string): (sentence: string) => number {
  const q = buildSearchQuery(query)
  const groups = new Map<number, QueryTerm[]>()
  for (const t of q.terms) {
    if (t.kind === 'code') continue
    groups.set(t.group, [...(groups.get(t.group) ?? []), t])
  }
  const codes = q.codes.map((c) => c.toLowerCase())
  return (sentence: string) => {
    const ws = words(sentence)
    const asWritten = new Set(ws)
    const forms = new Set(ws.flatMap(wordForms))
    const joined = ` ${ws.join(' ')} `
    let total = 0
    for (const members of groups.values()) {
      let v = 0
      for (const t of members) {
        const factor = t.kind === 'synonym' ? SYNONYM_MATCH : t.kind === 'phrase' ? PHRASE_WEIGHT : 1
        if (t.text.includes(' ')) {
          if (joined.includes(` ${t.text} `)) v = Math.max(v, factor)
        } else if (asWritten.has(t.text)) v = Math.max(v, t.kind === 'form' ? FORM_MATCH : factor)
        else if (forms.has(t.text)) v = Math.max(v, factor * FORM_MATCH)
      }
      total += v
    }
    const lower = sentence.toLowerCase()
    return total + codes.filter((c) => lower.includes(c)).length * CODE_WEIGHT
  }
}

function cut(s: string, max: number): string {
  if (s.length <= max) return s
  const at = s.lastIndexOf(' ', max)
  return `${s.slice(0, at > 0 ? at : max)}…`
}
