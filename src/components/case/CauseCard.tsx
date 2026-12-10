'use client'

import { ChevronDown, Circle, CircleCheck, CircleDot, CircleX, Quote, Sparkles, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import type { DiagnosisCause, DiagnosisStep } from '@/lib/ai/schemas'
import { Badge } from '@/ui/components/Badge'
import { Card } from '@/ui/components/Card'
import { cn } from '@/ui/lib/cn'
import { SourceChip } from './SourceChip'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'
import type { SourceRef, StepFeedback, StepFeedbackChange, StepOutcome } from './types'

type Likelihood = DiagnosisCause['likelihood']
const LIKELIHOOD_DOTS: Record<Likelihood, number> = { very_likely: 4, likely: 3, possible: 2, unlikely: 1 }

type StepState = StepOutcome | 'none'
const NEXT: Record<StepState, StepOutcome | null> = { none: 'tried', tried: 'worked', worked: 'failed', failed: null }
const STATE_ICON: Record<StepState, LucideIcon> = { none: Circle, tried: CircleDot, worked: CircleCheck, failed: CircleX }
const STATE_TONE: Record<StepState, string> = {
  none: 'text-muted',
  tried: 'text-primary',
  worked: 'text-success',
  failed: 'text-danger',
}

export function LikelihoodMeter({ likelihood }: { likelihood: Likelihood }) {
  const t = useTranslations('case')
  const label = t(`likelihood.${likelihood}`)
  const filled = LIKELIHOOD_DOTS[likelihood]
  return (
    <span className="inline-flex shrink-0 items-center gap-2 text-sm text-muted">
      <span role="img" aria-label={t('cause.likelihoodLabel', { label })} className="inline-flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn('size-2.5 rounded-full border', i < filled ? 'border-teal-brand bg-teal-brand' : 'border-border-strong')}
          />
        ))}
      </span>
      <span aria-hidden>{label}</span>
    </span>
  )
}

function StepControl({
  n,
  state,
  onClick,
}: {
  n: number
  state: StepState
  onClick: () => void
}) {
  const t = useTranslations('case.step')
  const Icon = STATE_ICON[state]
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('control', { n, state: t(state) })}
      className={cn(
        'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium',
        'hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        STATE_TONE[state],
      )}
    >
      <Icon aria-hidden className="size-5" />
      <span aria-hidden className={cn(state === 'none' && 'sr-only')}>
        {t(state)}
      </span>
    </button>
  )
}

export function StepItem({
  step,
  n,
  sources,
  control,
}: {
  step: DiagnosisStep
  n: number
  sources: SourceRef[]
  control?: ReactNode
}) {
  const t = useTranslations('case.cause')
  const cited = step.sourceIds
    .map((id) => sources.find((s) => s.itemId === id))
    .filter((s): s is SourceRef => !!s)
  // Uncited steps are labelled even if the agentReasoning flag was missed.
  const noSource = step.agentReasoning || cited.length === 0
  return (
    <li className="flex items-start gap-2">
      <span aria-hidden className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-xs font-semibold text-primary">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start gap-1">
          <p className="flex-1 whitespace-pre-wrap text-base text-foreground">{step.text}</p>
          <CopyButton text={step.text} iconOnly />
        </div>
        <div className="flex flex-wrap gap-2">
          {noSource ? (
            <Badge variant="ai" size="md" icon={<Sparkles aria-hidden />}>
              {t('agentReasoning')}
            </Badge>
          ) : null}
          {cited.map((s) => (
            <SourceChip key={s.itemId} item={s} />
          ))}
        </div>
        {cited.length > 0 && (step.quote || cited.some((s) => s.snippet)) ? (
          <details
            open={Boolean(step.quote)}
            className="group/quote rounded-lg border border-border border-s-[3px] border-s-teal-brand bg-subtle/60 text-sm"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 font-medium text-foreground-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <Quote aria-hidden className="size-4 shrink-0 text-teal-brand rtl:-scale-x-100" />
              <span className="flex-1">{t('sourceSays')}</span>
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open/quote:rotate-180" />
            </summary>
            <div className="flex items-start gap-1 pb-1 pe-1 ps-3">
              <blockquote className="flex-1 whitespace-pre-wrap py-1 leading-6 text-foreground">{step.quote ?? cited.find((s) => s.snippet)?.snippet}</blockquote>
              <CopyButton text={step.quote ?? cited.find((s) => s.snippet)?.snippet ?? ''} iconOnly />
            </div>
          </details>
        ) : null}
      </div>
      {control}
    </li>
  )
}

export function CauseCard({
  cause,
  index,
  sources,
  feedback = [],
  onFeedback,
}: {
  cause: DiagnosisCause
  index: number
  sources: SourceRef[]
  feedback?: StepFeedback[]
  onFeedback: (change: StepFeedbackChange) => void
}) {
  const t = useTranslations('case.cause')
  const stateOf = (stepIndex: number): StepState =>
    feedback.find((f) => f.causeIndex === index && f.stepIndex === stepIndex)?.outcome ?? 'none'

  return (
    <Card>
      <details open={index === 0} className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 rounded-xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 [&::-webkit-details-marker]:hidden">
          <span className="num inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-sm font-semibold text-primary">
            {index + 1}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-base font-semibold text-foreground">{cause.title}</span>
            <LikelihoodMeter likelihood={cause.likelihood} />
          </span>
          <ChevronDown aria-hidden className="mt-1 size-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-5 border-t border-border px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
          {cause.why ? <p className="text-base text-muted">{cause.why}</p> : null}
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">{t('confirm')}</h3>
            <ol className="flex flex-col gap-3">
              {cause.confirm.map((s, i) => (
                <StepItem key={i} step={s} n={i + 1} sources={sources} />
              ))}
            </ol>
          </section>
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">{t('fix')}</h3>
              <CopyButton text={formatSteps(cause.fix.map((s) => s.text))} label={t('copyFix')} variant="secondary" />
            </div>
            <ol className="flex flex-col gap-3">
              {cause.fix.map((s, i) => (
                <StepItem
                  key={i}
                  step={s}
                  n={i + 1}
                  sources={sources}
                  control={
                    <StepControl
                      n={i + 1}
                      state={stateOf(i)}
                      onClick={() => onFeedback({ causeIndex: index, stepIndex: i, outcome: NEXT[stateOf(i)] })}
                    />
                  }
                />
              ))}
            </ol>
          </section>
        </div>
      </details>
    </Card>
  )
}
