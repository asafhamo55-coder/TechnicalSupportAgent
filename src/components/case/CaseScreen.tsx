'use client'

import { useEffect, useOptimistic, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, ExternalLink, Hourglass } from 'lucide-react'
import type { CaseDetail } from '@/lib/cases/repo'
import { claudeUrl } from '@/lib/cases/claude-link'
import { prefillCloseDraft } from '@/lib/cases/prefill'
import { stepFeedbackAction } from '@/lib/cases/actions'
import { relatedKnowledgeAction } from '@/lib/assist/actions'
import { EmptyState } from '@/ui/components/EmptyState'
import { buttonVariants } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { PageHeader } from '@/ui/components/PageHeader'
import { DiagnosisView } from './DiagnosisView'
import { CloseCaseSheet } from './CloseCaseSheet'
import { AssistPanel } from '@/components/assist/AssistPanel'
import type { RetrievedItem } from '@/lib/knowledge/types'
import type { StepFeedback, StepFeedbackChange } from './types'

const POLL_MS = 5000

/** Server-rendered pieces of the case header (the status badge is a server component). */
export type CaseHeader = { title: string; meta?: React.ReactNode; description?: React.ReactNode }

/**
 * The case page body: header (title, status, meta, and the case's primary actions), the problem,
 * then Claude's diagnosis, or, until it arrives, the instant guidance.
 */
export function CaseScreen({ detail, header }: { detail: CaseDetail; header?: CaseHeader }) {
  const t = useTranslations('caseView')
  const uiLocale = useLocale()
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
    <a
      href={claudeUrl(detail.id, detail.locale)}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonVariants({ variant: detail.diagnosis ? 'secondary' : 'primary', size: 'lg' })}
    >
      <ExternalLink aria-hidden />
      {t('openInClaude')}
    </a>
  )
  const closeAction =
    detail.diagnosis && detail.status === 'open' ? (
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
    ) : null

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <a
          href={`/${uiLocale}/cases`}
          className="-ms-2 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {t('back')}
        </a>
        <PageHeader
          title={header?.title ?? detail.title ?? detail.body.split('\n')[0].slice(0, 90)}
          meta={header?.meta}
          description={header?.description}
          actions={
            <>
              {openLink}
              {closeAction}
            </>
          }
        />
      </div>

      <Card role="region" aria-labelledby="case-problem" className="flex flex-col gap-2 p-4 sm:p-5">
        <h2 id="case-problem" className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          {t('problem')}
        </h2>
        <p className="line-clamp-6 whitespace-pre-wrap text-base leading-7 text-foreground">{detail.body}</p>
      </Card>

      {detail.diagnosis ? (
        <DiagnosisView diagnosis={detail.diagnosis.result} sources={detail.sources} feedback={feedback} onFeedback={onFeedback} locale={detail.locale} />
      ) : (
        <>
          <EmptyState
            icon={<Hourglass />}
            title={t('noDiagnosis')}
            titleAs="h2"
            description={t('noDiagnosisHint')}
            secondaryAction={
              <span className="flex items-center gap-2 text-xs text-muted">
                <span aria-hidden className="size-2 animate-pulse rounded-full bg-teal-brand motion-reduce:animate-none" />
                {t('waiting')}
              </span>
            }
          />
          {/* Until Claude's diagnosis arrives, the instant guidance keeps the technician moving. */}
          <AssistPanel text={detail.body} locale={detail.locale} related={related} />
        </>
      )}
    </div>
  )
}
