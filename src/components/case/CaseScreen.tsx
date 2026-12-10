'use client'

import { useEffect, useOptimistic, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ExternalLink } from 'lucide-react'
import type { CaseDetail } from '@/lib/cases/repo'
import { claudeUrl } from '@/lib/cases/claude-link'
import { prefillCloseDraft } from '@/lib/cases/prefill'
import { stepFeedbackAction } from '@/lib/cases/actions'
import { relatedKnowledgeAction } from '@/lib/assist/actions'
import { EmptyState } from '@/ui/components/EmptyState'
import { buttonVariants } from '@/ui/components/Button'
import { DiagnosisView } from './DiagnosisView'
import { CloseCaseSheet } from './CloseCaseSheet'
import { AssistPanel } from '@/components/assist/AssistPanel'
import type { RetrievedItem } from '@/lib/knowledge/types'
import type { StepFeedback, StepFeedbackChange } from './types'

const POLL_MS = 5000

export function CaseScreen({ detail }: { detail: CaseDetail }) {
  const t = useTranslations('caseView')
  const router = useRouter()
  const [, start] = useTransition()
  const [feedback, applyFeedback] = useOptimistic(detail.feedback, (current: StepFeedback[], c: StepFeedbackChange) => {
    const rest = current.filter((f) => !(f.causeIndex === c.causeIndex && f.stepIndex === c.stepIndex))
    return c.outcome ? [...rest, { causeIndex: c.causeIndex, stepIndex: c.stepIndex, outcome: c.outcome }] : rest
  })

  // Related knowledge is fetched once per case: poll refreshes must not re-run the (rate-limited) search.
  const [related, setRelated] = useState<RetrievedItem[]>([])
  const { id, body } = detail
  const undiagnosed = !detail.diagnosis
  useEffect(() => {
    if (!undiagnosed) return
    let live = true
    relatedKnowledgeAction(body).then((items) => live && setRelated(items))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per case, not per refresh
  }, [id])

  // While Claude is working, pick up its saved diagnosis without a manual reload.
  useEffect(() => {
    if (detail.diagnosis) return
    const id = setInterval(() => router.refresh(), POLL_MS)
    return () => clearInterval(id)
  }, [detail.diagnosis, router])

  const onFeedback = (change: StepFeedbackChange) =>
    start(async () => {
      applyFeedback(change)
      await stepFeedbackAction({ caseId: detail.id, ...change })
    })

  const openLink = (
    <a href={claudeUrl(detail.id, detail.locale)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: detail.diagnosis ? 'outline' : 'primary', size: 'lg' })}>
      <ExternalLink aria-hidden />
      {t('openInClaude')}
    </a>
  )

  return (
    <div className="flex flex-col gap-6">
      {detail.diagnosis ? (
        <DiagnosisView diagnosis={detail.diagnosis.result} sources={detail.sources} feedback={feedback} onFeedback={onFeedback} locale={detail.locale} />
      ) : (
        <>
          <EmptyState title={t('noDiagnosis')} description={t('noDiagnosisHint')} action={openLink} />
          {/* Until Claude's diagnosis arrives, the instant guidance keeps the technician moving. */}
          <AssistPanel text={detail.body} locale={detail.locale} related={related} />
        </>
      )}
      {detail.diagnosis && (
        <div className="flex flex-wrap items-center gap-3">
          {openLink}
          {detail.status === 'open' && (
            <CloseCaseSheet
              caseId={detail.id}
              initial={prefillCloseDraft(detail.diagnosis.result, feedback, {
                category: detail.category,
                priorityVersion: detail.priority_version,
                body: detail.body,
                deployment: detail.deployment,
                interface: detail.interface,
                locale: detail.locale,
              })}
            />
          )}
        </div>
      )}
    </div>
  )
}
