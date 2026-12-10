import type { Diagnosis } from '@/lib/ai/schemas'
import type { CloseDraft, StepOutcome } from './schemas'

export type StepFeedback = { causeIndex: number; stepIndex: number; outcome: StepOutcome }

export type PrefillContext = {
  category: string | null
  priorityVersion: string | null
  /** The case text: the Issue is captured in the customer's own words. */
  body: string
  deployment: string | null
  interface: string | null
  locale: 'he' | 'en'
}

const ISSUE_MAX = 300

const ENV_LABELS = {
  en: { cloud: 'Cloud', onprem: 'On-premises', web: 'Web interface', windows: 'Windows interface' },
  he: { cloud: 'ענן', onprem: 'התקנה מקומית', web: 'ממשק Web', windows: 'ממשק Windows' },
} as const

const numbered = (lines: string[]) => (lines.length === 1 ? lines[0] : lines.map((l, i) => `${i + 1}. ${l}`).join('\n'))

/** First ~300 chars of the ticket, cut after the last whole sentence (or word) that fits. */
export function issueFromBody(body: string): string {
  const text = body.trim()
  if (text.length <= ISSUE_MAX) return text
  const head = text.slice(0, ISSUE_MAX)
  let end = -1
  for (const m of head.matchAll(/[.!?](?=\s|$)/g)) end = m.index + 1
  if (end > 0) return head.slice(0, end).trim()
  // Leave room for the ellipsis; keep the last word only if it is whole.
  const cut = head.slice(0, ISSUE_MAX - 1)
  const space = /\s/.test(text[ISSUE_MAX - 1]) ? cut.length : cut.search(/\s\S*$/)
  return (space > 0 ? cut.slice(0, space) : cut).trimEnd() + '…'
}

/** Environment facts true before and after the fix: version · deployment · interface. */
export function environmentFromCase(ctx: Pick<PrefillContext, 'priorityVersion' | 'deployment' | 'interface' | 'locale'>): string {
  const l = ENV_LABELS[ctx.locale]
  const parts: string[] = []
  if (ctx.priorityVersion) parts.push(`Priority ${ctx.priorityVersion}`)
  if (ctx.deployment === 'cloud' || ctx.deployment === 'onprem') parts.push(l[ctx.deployment])
  if (ctx.interface === 'web' || ctx.interface === 'windows') parts.push(l[ctx.interface])
  return parts.join(' · ')
}

/** Close-case form defaults derived from the diagnosis and step ticks — no AI involved. */
export function prefillCloseDraft(diagnosis: Diagnosis, feedback: StepFeedback[], ctx: PrefillContext): CloseDraft {
  const worked = feedback.filter((f) => f.outcome === 'worked')
  const counts = new Map<number, number>()
  for (const f of worked) counts.set(f.causeIndex, (counts.get(f.causeIndex) ?? 0) + 1)
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0
  const cause = diagnosis.causes[best] ?? diagnosis.causes[0]
  const workedSteps = new Set(worked.filter((f) => f.causeIndex === best).map((f) => f.stepIndex))
  const steps = cause.fix.filter((_, i) => workedSteps.size === 0 || workedSteps.has(i)).map((s) => s.text)
  return {
    outcome: 'resolved',
    rootCause: cause.title,
    fixThatWorked: numbered(steps),
    category: ctx.category ?? diagnosis.category,
    priorityVersion: ctx.priorityVersion,
    interface: 'any',
    title: cause.title,
    issue: issueFromBody(ctx.body),
    environment: environmentFromCase(ctx),
    causeTest: numbered(cause.confirm.map((s) => s.text)),
    internalResolution: numbered(cause.fix.map((s) => s.text)),
  }
}
