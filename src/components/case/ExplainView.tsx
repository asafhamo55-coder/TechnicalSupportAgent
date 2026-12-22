'use client'

import { Fragment } from 'react'
import * as Popover from '@radix-ui/react-popover'
import {
  BookOpenText,
  CircleCheckBig,
  CircleX,
  Eye,
  ExternalLink,
  Globe,
  Lightbulb,
  MapPin,
  MessageCircleQuestion,
  SearchCheck,
  ShieldAlert,
  Terminal,
  Wrench,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Confidence, CustomerQuestion, ExplainTerm, Explanation, TryIt, WebSource } from '@/lib/ai/schemas'
import { formatWalkthrough, formatWalkthroughStep, segmentTerms, sourceHost } from '@/lib/ai/explain'
import { Badge } from '@/ui/components/Badge'
import { Card } from '@/ui/components/Card'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'
import { BidiText } from '@/components/common/BidiText'
import { StepScreenshots } from '@/components/knowledge/StepScreenshots'
import { SourceChip } from './SourceChip'
import type { SourceRef } from './types'

const CONFIDENCE_VARIANT: Record<Confidence, 'success' | 'info' | 'warning'> = { high: 'success', medium: 'info', low: 'warning' }

/**
 * The plain-language diagnosis, read first: what is going on, why, how to fix it step by step, how to
 * know it worked, answers to the customer's own questions, tests to try, what to check next, and (via `reply`) the message to the customer. Glossary terms are tappable in
 * the text and listed in a small box.
 */
export function ExplainView({
  explain,
  sources,
  badge,
  reply,
}: {
  explain: Explanation
  sources: SourceRef[]
  badge?: React.ReactNode
  /** The message to the customer (the composer), shown after the fix and next checks. */
  reply?: React.ReactNode
}) {
  const t = useTranslations('explain')
  const labels = { where: t('where'), expect: t('expect') }
  const terms = explain.terms

  return (
    <section aria-labelledby="explain-heading" className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 border-s-4 border-s-primary p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="explain-heading" className="me-auto text-lg font-semibold tracking-[-0.01em] text-foreground">
            {t('heading')}
          </h2>
          {badge}
          <ConfidenceBadge confidence={explain.confidence} />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t('plainWords')}</h3>
          <p className="whitespace-pre-wrap text-base leading-7 text-foreground sm:text-lg sm:leading-8">
            <TermText text={explain.plainWords} terms={terms} />
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t('whyItHappens')}</h3>
          <p className="whitespace-pre-wrap text-base leading-7 text-foreground">
            <TermText text={explain.whyItHappens} terms={terms} />
          </p>
        </div>
        {explain.confidenceWhy ? <p className="text-sm text-muted">{explain.confidenceWhy}</p> : null}
      </Card>

      <Card role="region" aria-labelledby="explain-fix" className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <h2 id="explain-fix" className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] text-foreground">
              <Wrench aria-hidden className="size-5 text-primary" />
              {t('fixHeading')}
            </h2>
            <p className="text-sm text-muted">{t('fixHint')}</p>
          </div>
          <CopyButton text={formatWalkthrough(explain.fixWalkthrough, labels)} label={t('copyAll')} variant="secondary" />
        </div>
        <ol className="flex flex-col gap-5">
          {explain.fixWalkthrough.map((step, i) => {
            const cited = step.sourceIds.map((id) => sources.find((s) => s.itemId === id)).filter((s): s is SourceRef => !!s)
            return (
              <li key={i} className="flex items-start gap-3">
                <span aria-hidden className="num mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-fg">
                  {i + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start gap-1">
                    <p className="min-w-0 flex-1 whitespace-pre-wrap text-base font-medium leading-7 text-foreground [overflow-wrap:anywhere]">
                      <span className="sr-only">{i + 1}. </span>
                      <TermText text={step.action} terms={terms} />
                    </p>
                    <CopyButton text={formatWalkthroughStep(step, labels)} iconOnly />
                  </div>
                  {step.where ? (
                    <p className="flex items-start gap-1.5 text-sm text-foreground-secondary">
                      <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
                      <span className="font-semibold">{t('where')}</span>
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <BidiText text={step.where} />
                      </span>
                    </p>
                  ) : null}
                  {step.expect ? (
                    <p className="flex items-start gap-1.5 rounded-lg border border-success/20 bg-success-subtle px-3 py-2 text-sm text-foreground">
                      <Eye aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold">{t('expect')}</span> <TermText text={step.expect} terms={terms} />
                      </span>
                    </p>
                  ) : null}
                  {cited.length > 0 || step.sourceUrls.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {cited.map((s) => (
                        <SourceChip key={s.itemId} item={s} />
                      ))}
                      {step.sourceUrls.map((url) => (
                        <WebChip key={url} source={explain.webSources.find((w) => w.url === url) ?? { title: sourceHost(url), url }} />
                      ))}
                    </div>
                  ) : null}
                  <StepScreenshots step={step} sources={sources} />
                </div>
              </li>
            )
          })}
        </ol>
        <div className="flex items-start gap-2 rounded-lg border border-success/25 bg-success-subtle p-3">
          <CircleCheckBig aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="text-sm font-semibold text-foreground">{t('workedHeading')}</h3>
            <p className="whitespace-pre-wrap text-base text-foreground">
              <TermText text={explain.howToKnowItWorked} terms={terms} />
            </p>
          </div>
        </div>
      </Card>

      {explain.customerQuestions?.length ? <CustomerQuestions questions={explain.customerQuestions} explain={explain} sources={sources} /> : null}

      {explain.tryIt?.length ? <TryItTests tests={explain.tryIt} terms={terms} /> : null}

      {explain.ifItDidntWork.length > 0 ? (
        <Card role="region" aria-labelledby="explain-next" className="flex flex-col gap-2 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="explain-next" className="flex items-center gap-2 text-base font-semibold text-foreground">
              <SearchCheck aria-hidden className="size-5 text-warning" />
              {t('didntWorkHeading')}
            </h3>
            <CopyButton text={formatSteps(explain.ifItDidntWork)} label={t('copyChecks')} variant="secondary" />
          </div>
          <ol className="flex flex-col">
            {explain.ifItDidntWork.map((s, i) => (
              <li key={i} className="-mx-2 flex items-start gap-2 rounded-lg px-2 text-base hover:bg-subtle/70">
                <span className="num mt-2.5 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
                <span className="min-w-0 flex-1 py-2.5 [overflow-wrap:anywhere]">
                  <TermText text={s} terms={terms} />
                </span>
                <CopyButton text={s} iconOnly />
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {reply}

      {terms.length > 0 ? <Glossary terms={terms} /> : null}

      {explain.webSources.length > 0 ? (
        <Card role="region" aria-labelledby="explain-web" className="flex flex-col gap-2 p-4 sm:p-5">
          <h3 id="explain-web" className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Globe aria-hidden className="size-4 text-muted" />
            {t('webSourcesHeading')}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {explain.webSources.map((w) => (
              <li key={w.url} className="max-w-full">
                <WebChip source={w} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </section>
  )
}

/** The customer's own questions from the ticket, each with a short plain answer and its sources. */
function CustomerQuestions({ questions, explain, sources }: { questions: CustomerQuestion[]; explain: Explanation; sources: SourceRef[] }) {
  const t = useTranslations('explainExtras')
  return (
    <Card role="region" aria-labelledby="explain-questions" className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex min-w-0 flex-col">
        <h2 id="explain-questions" className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] text-foreground">
          <MessageCircleQuestion aria-hidden className="size-5 text-primary" />
          {t('questionsHeading')}
        </h2>
        <p className="text-sm text-muted">{t('questionsHint')}</p>
      </div>
      <ol className="flex flex-col gap-5">
        {questions.map((q, i) => {
          const cited = q.sourceIds.map((id) => sources.find((s) => s.itemId === id)).filter((s): s is SourceRef => !!s)
          return (
            <li key={i} className="flex flex-col gap-1.5">
              <p className="text-base font-semibold text-foreground [overflow-wrap:anywhere]">
                <span className="sr-only">{t('question')} </span>
                <BidiText text={q.question} />
              </p>
              <div className="flex items-start gap-1">
                <p className="min-w-0 flex-1 whitespace-pre-wrap text-base leading-7 text-foreground-secondary [overflow-wrap:anywhere]">
                  <span className="sr-only">{t('answer')} </span>
                  <TermText text={q.answer} terms={explain.terms} />
                </p>
                <CopyButton text={q.answer} iconOnly />
              </div>
              {cited.length > 0 || q.sourceUrls.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {cited.map((s) => (
                    <SourceChip key={s.itemId} item={s} />
                  ))}
                  {q.sourceUrls.map((url) => (
                    <WebChip key={url} source={explain.webSources.find((w) => w.url === url) ?? { title: sourceHost(url), url }} />
                  ))}
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/** Ready-to-run tests: copyable code (always left-to-right), what success and failure look like, and a fixed security note. */
function TryItTests({ tests, terms }: { tests: TryIt[]; terms: ExplainTerm[] }) {
  const t = useTranslations('explainExtras')
  return (
    <Card role="region" aria-labelledby="explain-try" className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex min-w-0 flex-col">
        <h2 id="explain-try" className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] text-foreground">
          <Terminal aria-hidden className="size-5 text-primary" />
          {t('tryHeading')}
        </h2>
        <p className="text-sm text-muted">{t('tryHint')}</p>
      </div>
      <p className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-subtle px-3 py-2 text-sm text-foreground">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
        <span className="min-w-0 flex-1">{t('securityNote')}</span>
      </p>
      <ol className="flex flex-col gap-5">
        {tests.map((test, i) => (
          <li key={i} className="flex flex-col gap-2">
            <h3 className="text-base font-semibold text-foreground [overflow-wrap:anywhere]">
              <TermText text={test.label} terms={terms} />
            </h3>
            <div className="flex items-start gap-1 rounded-lg border border-border bg-subtle">
              <pre dir="ltr" className="min-w-0 flex-1 overflow-x-auto p-3 text-left font-mono text-sm leading-6 text-foreground">
                <code>{test.code}</code>
              </pre>
              <CopyButton text={test.code} label={t('copyCode')} iconOnly />
            </div>
            <p className="flex items-start gap-1.5 rounded-lg border border-success/20 bg-success-subtle px-3 py-2 text-sm text-foreground">
              <CircleCheckBig aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                <span className="font-semibold">{t('success')}</span> <TermText text={test.success} terms={terms} />
              </span>
            </p>
            {test.failure ? (
              <p className="flex items-start gap-1.5 rounded-lg border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-foreground">
                <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
                <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                  <span className="font-semibold">{t('failure')}</span> <TermText text={test.failure} terms={terms} />
                </span>
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  )
}

function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const t = useTranslations('explain')
  const label = t(`confidence.${confidence}`)
  return (
    <Badge variant={CONFIDENCE_VARIANT[confidence]} size="md" icon={<Lightbulb aria-hidden />}>
      {t('confidenceLabel', { label })}
    </Badge>
  )
}

/** Text with glossary terms drawn as tappable definitions (popover on tap/click, native tooltip on hover). */
export function TermText({ text, terms }: { text: string; terms: ExplainTerm[] }) {
  return (
    <>
      {segmentTerms(text, terms).map((s, i) =>
        s.term ? (
          <TermPopover key={i} term={s.term}>
            {s.text}
          </TermPopover>
        ) : (
          <Fragment key={i}>
            <BidiText text={s.text} />
          </Fragment>
        ),
      )}
    </>
  )
}

function TermPopover({ term, children }: { term: ExplainTerm; children: React.ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          title={term.meaning}
          className="inline cursor-help rounded-sm font-[inherit] underline decoration-primary/60 decoration-dotted decoration-2 underline-offset-4 hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          sideOffset={6}
          collisionPadding={12}
          className="z-popover flex max-w-[min(20rem,calc(100vw-2rem))] flex-col gap-1 rounded-lg border border-border bg-surface p-3 text-sm text-foreground shadow-md"
        >
          <span className="font-semibold">{term.term}</span>
          <span className="text-foreground-secondary">{term.meaning}</span>
          <Popover.Arrow className="fill-surface" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Glossary({ terms }: { terms: ExplainTerm[] }) {
  const t = useTranslations('explain')
  return (
    <Card variant="subtle" role="region" aria-labelledby="explain-terms" className="flex flex-col gap-2 p-4 sm:p-5">
      <h3 id="explain-terms" className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <BookOpenText aria-hidden className="size-4 text-muted" />
        {t('termsHeading')}
      </h3>
      <p className="text-sm text-muted">{t('termsHint')}</p>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(6rem,max-content)_1fr]">
        {terms.map((term) => (
          <div key={term.term} className="contents">
            <dt dir="auto" className="font-semibold text-foreground sm:text-start">
              {term.term}
            </dt>
            <dd className="-mt-1.5 text-sm text-foreground-secondary sm:mt-0 sm:text-base">{term.meaning}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function WebChip({ source }: { source: WebSource }) {
  const t = useTranslations('explain')
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      title={source.url}
      className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-border bg-subtle px-3 text-sm text-foreground-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <Globe aria-hidden className="size-4 shrink-0" />
      <span className="shrink-0 font-medium">{t('webSource')}</span>
      <span aria-hidden className="shrink-0 opacity-60">·</span>
      <span className="min-w-0 truncate">{source.title}</span>
      <span className="hidden shrink-0 opacity-75 sm:inline">{sourceHost(source.url)}</span>
      <ExternalLink aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">{t('opensInNewTab')}</span>
    </a>
  )
}
