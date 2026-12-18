'use client'

import { ChevronDown, ListChecks, Microscope } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Diagnosis } from '@/lib/ai/schemas'
import { isClientTaxonomyKey as isTaxonomyKey } from '@/lib/cases/taxonomy'
import { Badge } from '@/ui/components/Badge'
import { Card } from '@/ui/components/Card'
import { StepMarker, StepTitleText, splitStepTitle } from '@/components/common/StepTitle'
import { CauseCard, StepItem } from './CauseCard'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'
import { ExplainView } from './ExplainView'
import { NeedFromCustomer } from './NeedFromCustomer'
import { Recommendations } from './Recommendations'
import { CustomerMessageComposer } from '@/components/replies/CustomerMessageComposer'
import type { SourceRef, StepFeedback, StepFeedbackChange, UiLocale } from './types'

/**
 * The saved diagnosis. With the plain-language layer (`explain`), that comes first and the technical
 * working order (1 reproduce → 2 pinpoint → 3 guide the customer) collapses under "Technical details".
 * Diagnoses saved before `explain` existed render the technical order directly, as before.
 */
export function DiagnosisView({
  diagnosis,
  sources,
  feedback,
  onFeedback,
  locale,
  ticketText = '',
  caseId,
  resolved = false,
}: {
  diagnosis: Diagnosis
  sources: SourceRef[]
  feedback: StepFeedback[]
  onFeedback: (change: StepFeedbackChange) => void
  locale: UiLocale
  /** The ticket text: sets the customer message's default language and area. */
  ticketText?: string
  caseId?: string
  /** A resolved case opens the composer on the closing message. */
  resolved?: boolean
}) {
  const t = useTranslations()
  // The single message to the customer (replaces the old reply draft and the separate Claude reply box).
  const composer = (
    <CustomerMessageComposer
      context={{ ticketText, diagnosis, diagnosisLanguage: locale, sources }}
      initialType={resolved ? 'closing' : 'fix'}
      storageKey={caseId}
    />
  )
  const category = isTaxonomyKey(diagnosis.category) ? diagnosis.category : 'other'
  const categoryBadge = (
    <Badge variant="default" size="md">
      {t(`taxonomy.${category}`)}
    </Badge>
  )

  const technical = (
    <div className="flex flex-col gap-8">
      <Card variant="subtle" className="flex flex-col items-start gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t('caseView.diagnosis')}</span>
          {categoryBadge}
        </div>
        <p className="whitespace-pre-wrap text-base leading-7 text-foreground">{diagnosis.summary}</p>
      </Card>

      {diagnosis.reproduce.length > 0 && (
        <StepSection
          id="step-reproduce"
          title={t('case.step1')}
          action={<CopyButton text={formatSteps(diagnosis.reproduce.map((s) => s.text))} label={t('case.copyReproduce')} variant="secondary" />}
        >
          <Card className="p-4 sm:p-5">
            <ol className="flex flex-col gap-4">
              {diagnosis.reproduce.map((s, i) => (
                <StepItem key={i} step={s} n={i + 1} sources={sources} />
              ))}
            </ol>
          </Card>
        </StepSection>
      )}

      <StepSection id="step-pinpoint" title={t('case.step2')}>
        <ol className="flex flex-col gap-3">
          {diagnosis.causes.map((cause, i) => (
            <li key={i}>
              <CauseCard cause={cause} index={i} sources={sources} feedback={feedback} onFeedback={onFeedback} />
            </li>
          ))}
        </ol>
      </StepSection>

      <StepSection id="step-customer" title={t('case.step3')}>
        {diagnosis.customerSteps.length > 0 && (
          <Card className="flex flex-col gap-2 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ListChecks aria-hidden className="size-4 text-muted" />
                {t('case.customerSteps')}
              </h3>
              <CopyButton text={formatSteps(diagnosis.customerSteps)} label={t('case.copyCustomerSteps')} variant="secondary" />
            </div>
            <ol className="flex flex-col">
              {diagnosis.customerSteps.map((s, i) => (
                <li key={i} className="-mx-2 flex items-start gap-2 rounded-lg px-2 text-base hover:bg-subtle/70">
                  <span className="num mt-2.5 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
                  <span className="min-w-0 flex-1 py-2.5">{s}</span>
                  <CopyButton text={s} iconOnly />
                </li>
              ))}
            </ol>
          </Card>
        )}
        <NeedFromCustomer items={diagnosis.needFromCustomer} locale={locale} />
        <Recommendations recommendations={diagnosis.recommendations} />
        {diagnosis.explain ? null : composer}
      </StepSection>
    </div>
  )

  if (!diagnosis.explain) return technical

  return (
    <div className="flex flex-col gap-8">
      <ExplainView explain={diagnosis.explain} sources={sources} badge={categoryBadge} reply={composer} />
      <details className="group/tech rounded-xl border border-border bg-surface">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 [&::-webkit-details-marker]:hidden">
          <Microscope aria-hidden className="size-5 shrink-0 text-muted" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-base font-semibold text-foreground">{t('explain.technicalHeading')}</span>
            <span className="text-sm text-muted">{t('explain.technicalHint')}</span>
          </span>
          <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform group-open/tech:rotate-180" />
        </summary>
        <div className="border-t border-border p-3 sm:p-5">{technical}</div>
      </details>
    </div>
  )
}

/** A numbered working step: marker + h2 + optional action, then its cards. */
function StepSection({ id, title, action, children }: { id: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  const [n] = splitStepTitle(title)
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <StepMarker n={n} />
          <h2 id={id} className="text-lg font-semibold tracking-[-0.01em] text-foreground">
            <StepTitleText title={title} />
          </h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
