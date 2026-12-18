import type { ExplainTerm, WalkthroughStep } from './schemas'

export type TextSegment = { text: string; term?: ExplainTerm }

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Splits text so glossary terms can be drawn as tappable definitions. Only the first occurrence of
 * each term is marked (to keep the text calm), matching is case-insensitive, longer terms win over
 * terms they contain, and a Latin term never matches inside a longer Latin word ("form" ≠ "format").
 * Hebrew terms may carry an attached prefix letter (e.g. "בטופס" still matches "טופס").
 */
export function segmentTerms(text: string, terms: ExplainTerm[]): TextSegment[] {
  const usable = terms.filter((t) => t.term.trim().length >= 2)
  if (!text || usable.length === 0) return text ? [{ text }] : []
  const byKey = new Map(usable.map((t) => [t.term.trim().toLocaleLowerCase(), t]))
  const pattern = [...byKey.keys()].sort((a, b) => b.length - a.length).map(escapeRe).join('|')
  const re = new RegExp(`(?<![A-Za-z0-9_])(?:${pattern})(?![A-Za-z0-9_])`, 'giu')

  const out: TextSegment[] = []
  const used = new Set<string>()
  let last = 0
  for (const m of text.matchAll(re)) {
    const key = m[0].toLocaleLowerCase()
    const term = byKey.get(key)
    if (!term || used.has(key)) continue
    used.add(key)
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    out.push({ text: m[0], term })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}

export type WalkthroughLabels = { where: string; expect: string }

/** One walkthrough step as plain text for the clipboard: the action, then where and what to expect. */
export function formatWalkthroughStep(step: Pick<WalkthroughStep, 'action' | 'where' | 'expect'>, labels: WalkthroughLabels): string {
  return [
    step.action.trim(),
    step.where?.trim() ? `${labels.where} ${step.where.trim()}` : null,
    step.expect?.trim() ? `${labels.expect} ${step.expect.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}

/** The whole walkthrough, numbered, for "Copy all steps". */
export function formatWalkthrough(steps: Pick<WalkthroughStep, 'action' | 'where' | 'expect'>[], labels: WalkthroughLabels): string {
  return steps
    .map((s, i) => {
      const [first, ...rest] = formatWalkthroughStep(s, labels).split('\n')
      return [`${i + 1}. ${first}`, ...rest.map((l) => `   ${l}`)].join('\n')
    })
    .join('\n\n')
}

/** Host name shown on a web-source chip ("prioritysoftware.github.io"). */
export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
