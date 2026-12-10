'use client'

import { Bot } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { isTaxonomyKey, type Diagnosis } from '@/lib/ai/schemas'
import { Badge } from '@/ui/components/Badge'
import { CauseCard } from './CauseCard'
import { NeedFromCustomer } from './NeedFromCustomer'
import { Recommendations } from './Recommendations'
import type { SourceRef, StepFeedback, StepFeedbackChange, UiLocale } from './types'

/** The saved diagnosis: summary header → need from customer → causes → recommendations. */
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

      <NeedFromCustomer items={diagnosis.needFromCustomer} locale={locale} />

      <section aria-labelledby="likely-causes" className="flex flex-col gap-3">
        <h2 id="likely-causes" className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Bot aria-hidden className="size-5 text-primary" />
          {t('case.causesHeading')}
        </h2>
        <ol className="flex flex-col gap-3">
          {diagnosis.causes.map((cause, i) => (
            <li key={i}>
              <CauseCard cause={cause} index={i} sources={sources} feedback={feedback} onFeedback={onFeedback} />
            </li>
          ))}
        </ol>
      </section>

      <Recommendations recommendations={diagnosis.recommendations} replyDraft={diagnosis.customerReplyDraft} />
    </div>
  )
}
