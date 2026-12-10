'use client'

import { Bot, ListChecks, MessageSquareText, RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { isTaxonomyKey, type Diagnosis } from '@/lib/ai/schemas'
import { Badge } from '@/ui/components/Badge'
import { CauseCard, StepItem } from './CauseCard'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'
import { NeedFromCustomer } from './NeedFromCustomer'
import { Recommendations } from './Recommendations'
import type { SourceRef, StepFeedback, StepFeedbackChange, UiLocale } from './types'

/** The saved diagnosis, in working order: 1 reproduce → 2 pinpoint (causes) → 3 guide the customer. */
export function DiagnosisView({
  diagnosis,
  sources,
  feedback,
  onFeedback,
  locale,
}: {
  diagnosis: Diagnosis
  sources: SourceRef[]
  feedback: StepFeedback[]
  onFeedback: (change: StepFeedbackChange) => void
  locale: UiLocale
}) {
  const t = useTranslations()
  const category = isTaxonomyKey(diagnosis.category) ? diagnosis.category : 'other'

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col items-start gap-2">
        <Badge variant="default" size="md">
          {t(`taxonomy.${category}`)}
        </Badge>
        <p className="whitespace-pre-wrap text-base text-foreground">{diagnosis.summary}</p>
      </header>

      {diagnosis.reproduce.length > 0 && (
        <section aria-labelledby="step-reproduce" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="step-reproduce" className="flex items-center gap-2 text-base font-semibold text-foreground">
              <RotateCcw aria-hidden className="size-5 text-primary" />
              {t('case.step1')}
            </h2>
            <CopyButton text={formatSteps(diagnosis.reproduce.map((s) => s.text))} label={t('case.copyReproduce')} variant="secondary" />
          </div>
          <ol className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            {diagnosis.reproduce.map((s, i) => (
              <StepItem key={i} step={s} n={i + 1} sources={sources} />
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="step-pinpoint" className="flex flex-col gap-3">
        <h2 id="step-pinpoint" className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Bot aria-hidden className="size-5 text-primary" />
          {t('case.step2')}
        </h2>
        <ol className="flex flex-col gap-3">
          {diagnosis.causes.map((cause, i) => (
            <li key={i}>
              <CauseCard cause={cause} index={i} sources={sources} feedback={feedback} onFeedback={onFeedback} />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="step-customer" className="flex flex-col gap-3">
        <h2 id="step-customer" className="flex items-center gap-2 text-base font-semibold text-foreground">
          <MessageSquareText aria-hidden className="size-5 text-primary" />
          {t('case.step3')}
        </h2>
        {diagnosis.customerSteps.length > 0 && (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ListChecks aria-hidden className="size-4 text-muted" />
                {t('case.customerSteps')}
              </h3>
              <CopyButton text={formatSteps(diagnosis.customerSteps)} label={t('case.copyCustomerSteps')} variant="secondary" />
            </div>
            <ol className="flex flex-col gap-1">
              {diagnosis.customerSteps.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-base">
                  <span className="mt-2.5 w-5 shrink-0 text-muted">{i + 1}.</span>
                  <span className="flex-1 py-2.5">{s}</span>
                  <CopyButton text={s} iconOnly />
                </li>
              ))}
            </ol>
          </div>
        )}
        <NeedFromCustomer items={diagnosis.needFromCustomer} locale={locale} />
        <Recommendations recommendations={diagnosis.recommendations} replyDraft={diagnosis.customerReplyDraft} />
      </section>
    </div>
  )
}
