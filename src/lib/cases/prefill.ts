import type { Diagnosis } from '@/lib/ai/schemas'
import type { CloseDraft, StepOutcome } from './schemas'

export type StepFeedback = { causeIndex: number; stepIndex: number; outcome: StepOutcome }

const numbered = (lines: string[]) => (lines.length === 1 ? lines[0] : lines.map((l, i) => `${i + 1}. ${l}`).join('\n'))

/** Close-case form defaults derived from the diagnosis and step ticks — no AI involved. */
export function prefillCloseDraft(
  diagnosis: Diagnosis,
  feedback: StepFeedback[],
  ctx: { category: string | null; priorityVersion: string | null },
): CloseDraft {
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
  }
}
