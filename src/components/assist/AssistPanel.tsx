'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import { CheckCheck, CircleHelp, Compass, Lightbulb, Sparkles } from 'lucide-react'
import { assess } from '@/lib/assist/detect'
import { getGuidance } from '@/lib/assist/guidance'
import { extractTicketFacts, type TicketFacts } from '@/lib/assist/facts'
import { buildReproduce } from '@/lib/assist/reproduce'
import type { LiveAnalysis } from '@/lib/assist/analysis-schema'
import { Badge } from '@/ui/components/Badge'
import { Button } from '@/ui/components/Button'
import { Skeleton } from '@/ui/components/Skeleton'
import { cn } from '@/ui/lib/cn'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { formatCustomerMessage } from '@/components/case/NeedFromCustomer'
import { SourceChip } from '@/components/case/SourceChip'
import type { HintFeedbackInput, HintFeedbackResult, PanelSnapshot } from '@/lib/assist/feedback'
import { HintFeedback } from './HintFeedback'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'
import { StepMarker, StepTitleText, splitStepTitle } from '@/components/common/StepTitle'
import { BidiText } from '@/components/common/BidiText'

/** `off`: live AI analysis is not configured (no API key), on purpose; `failed`: it is, but this run failed. */
export type AnalysisState = {
  status: 'idle' | 'loading' | 'ready' | 'failed' | 'off'
  data?: LiveAnalysis
  sources?: RetrievedItem[]
}

/**
 * A numbered list with a copy button per row. `expected[i]` / `actual[i]`: the step's expected result and
 * (for the ticket's own last step) the actual result the ticket reports, each under its own label.
 */
function CopyList({
  items,
  expected,
  actual,
  where,
  see,
}: {
  items: string[]
  expected?: (string | null)[]
  actual?: (string | null)[]
  /** Per item, where it is in Priority (menu path or screen) and what the reader should see. */
  where?: (string | null)[]
  see?: (string | null)[]
}) {
  const t = useTranslations('assist')
  return (
    <ol className="flex flex-col">
      {items.map((item, i) => {
        const lines = [
          where?.[i] ? ([t('checkWhere'), where[i]] as const) : null,
          see?.[i] ? ([t('checkExpect'), see[i]] as const) : null,
          expected?.[i] ? ([t('expected'), expected[i]] as const) : null,
          actual?.[i] ? ([t('actualFromTicket'), actual[i]] as const) : null,
        ].filter((l): l is readonly [string, string] => l !== null)
        return (
          <li key={item} className="group/row -mx-2 flex items-start gap-2 rounded-lg px-2 text-sm leading-6 hover:bg-subtle/70">
            <span className="num mt-2 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
            <span className="min-w-0 flex-1 py-2 text-foreground">
              <BidiText text={item} />
              {lines.map(([label, value]) => (
                <span key={label} className="mt-0.5 block text-muted">
                  {label} <BidiText text={value} />
                </span>
              ))}
            </span>
            <CopyButton text={[item, ...lines.map(([label, value]) => `${label} ${value}`)].join('\n')} iconOnly />
          </li>
        )
      })}
    </ol>
  )
}

/**
 * One of the three working steps, with a numbered marker and a rail to the next step. The message
 * reads "1. Reproduce the issue": the number is drawn as the marker and kept in the heading for
 * screen readers only, so the heading's accessible name stays the full message.
 */
function Step({
  title,
  action,
  last = false,
  children,
}: {
  title: string
  action?: React.ReactNode
  last?: boolean
  children: React.ReactNode
}) {
  const id = useId()
  const [n] = splitStepTitle(title)
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 sm:grid-cols-[2rem_minmax(0,1fr)] sm:gap-x-3">
      <div aria-hidden className="hidden flex-col items-center sm:flex">
        <StepMarker n={n} />
        {!last && <span className="mt-2 w-px flex-1 bg-border" />}
      </div>
      <div className={cn('flex min-w-0 flex-col gap-3', !last && 'pb-6')}>
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <StepMarker n={n} className="size-7 ring-2 sm:hidden" />
            <h3 id={id} className="text-base font-semibold tracking-[-0.01em] text-foreground">
              <StepTitleText title={title} />
            </h3>
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  )
}

function SubHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  const h = <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{children}</h4>
  if (!action) return h
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {h}
      {action}
    </div>
  )
}

/** A muted "Label: value" line (Expected:, Why:, Explains:…). */
function LabeledLine({ label, children, muted = true }: { label: string; children: string; muted?: boolean }) {
  return (
    <p className={muted ? 'text-sm text-muted' : 'text-sm text-foreground'}>
      <span className="font-medium">{label}</span>{' '}
      <span>
        <BidiText text={children} />
      </span>
    </p>
  )
}

/** The snippet with its answering sentence marked, so the eye lands on it first. */
function Snippet({ snippet, highlight }: { snippet: string; highlight?: string }) {
  const at = highlight ? snippet.indexOf(highlight) : -1
  return (
    <p className="line-clamp-5 flex-1 whitespace-pre-wrap text-sm text-foreground">
      {at < 0 || !highlight ? (
        snippet
      ) : (
        <>
          {snippet.slice(0, at)}
          <mark className="rounded-sm bg-warning-subtle px-0.5 font-semibold text-foreground">{highlight}</mark>
          {snippet.slice(at + highlight.length)}
        </>
      )}
    </p>
  )
}

/** What was read from the ticket: shown so the technician can trust (or correct) the tailored steps. */
function FactChips({ facts }: { facts: TicketFacts }) {
  const t = useTranslations('assist')
  const chips = [
    facts.version && `v${facts.version}`,
    facts.deployment && t(facts.deployment),
    facts.interface && t(facts.interface),
    facts.scope && t(facts.scope === 'all' ? 'scopeAll' : facts.scope === 'some' ? 'scopeSome' : 'scopeOne'),
    facts.afterUpgrade && t('afterUpgrade'),
    ...facts.codes,
  ].filter((c): c is string => Boolean(c))
  if (chips.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="me-0.5 text-muted">{t('fromTicket')}</span>
      {chips.map((c) => (
        <Badge key={c} variant="info" size="md" className="font-medium">
          <span dir={/[\u0590-\u05FF]/.test(c) ? 'rtl' : 'ltr'}>{c}</span>
        </Badge>
      ))}
    </div>
  )
}

const DIMENSIONS = [
  ['what', 'dimWhat'],
  ['where', 'dimWhere'],
  ['when', 'dimWhen'],
  ['extent', 'dimExtent'],
] as const

const KINDS = [
  ['is', 'factIs', 'success'],
  ['isNot', 'factIsNot', 'neutral'],
  ['unknown', 'factUnknown', 'warning'],
] as const

/** IS / IS-NOT / unknown per dimension. One row per dimension, stacked lines: readable at 375px. */
function FactsGrid({ grid }: { grid: LiveAnalysis['grid'] }) {
  const t = useTranslations('assist')
  const rows = DIMENSIONS.filter(([dim]) => KINDS.some(([kind]) => grid[dim][kind].length > 0))
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <SubHeading>{t('factsHeading')}</SubHeading>
      <dl className="flex flex-col gap-2">
        {rows.map(([dim, label]) => (
          <div key={dim} className="flex gap-2 text-sm">
            <dt className="w-14 shrink-0 font-medium text-foreground">{t(label)}</dt>
            <dd className="flex min-w-0 flex-1 flex-col gap-1">
              {KINDS.flatMap(([kind, kindLabel, variant]) =>
                grid[dim][kind].map((fact, i) => (
                  <div key={`${kind}-${i}`} className="flex items-start gap-1.5">
                    <Badge variant={variant} size="sm" className="mt-0.5 shrink-0">
                      {t(kindLabel)}
                    </Badge>
                    <span className="min-w-0 break-words">
                      <BidiText text={fact} />
                    </span>
                  </div>
                )),
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const CONFIDENCE = {
  high: ['confidenceHigh', 'success'],
  medium: ['confidenceMedium', 'info'],
  low: ['confidenceLow', 'warning'],
} as const

function AreaLine({ area }: { area: LiveAnalysis['area'] }) {
  const t = useTranslations()
  const [confidenceKey, variant] = CONFIDENCE[area.confidence]
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="font-medium">{t('assist.aiArea', { primary: t(`taxonomy.${area.primary}`) })}</span>
        {area.secondary && <span className="text-muted">{t('assist.aiAreaSecondary', { secondary: t(`taxonomy.${area.secondary}`) })}</span>}
        <Badge variant={variant} size="sm">
          {t(`assist.${confidenceKey}`)}
        </Badge>
      </p>
      {area.evidence.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-muted">{t('assist.evidence')}</span>
          {area.evidence.map((e) => (
            <Badge key={e} variant="neutral" size="sm">
              <span dir="auto">{e}</span>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

/** Related knowledge; nothing at all (not even the heading) when the search found nothing. */
function RelatedKnowledge({ items }: { items: RetrievedItem[] }) {
  const t = useTranslations('assist')
  if (items.length === 0) return null
  return (
    <>
      <SubHeading>{t('related')}</SubHeading>
      <ul className="flex flex-col gap-2">
        {items.map((r) => (
          <li key={r.itemId} className="flex flex-col gap-2 rounded-lg border border-border border-s-[3px] border-s-teal-brand bg-subtle/60 px-3 py-2.5">
            <span className="text-sm font-semibold text-foreground">{r.title}</span>
            {r.snippet && (
              <div className="flex items-start gap-1">
                <Snippet snippet={r.snippet} highlight={r.highlight} />
                <CopyButton text={r.snippet} iconOnly />
              </div>
            )}
            <SourceChip item={r} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Sources the AI was grounded on first, then the live related-knowledge search; one entry per item. */
function mergeSources(...lists: RetrievedItem[][]): RetrievedItem[] {
  const seen = new Set<string>()
  return lists.flat().filter((r) => (seen.has(r.itemId) ? false : (seen.add(r.itemId), true)))
}

function AiGuidance({ data, knowledge, locale }: { data: LiveAnalysis; knowledge: RetrievedItem[]; locale: 'he' | 'en' }) {
  const t = useTranslations('assist')
  const byId = new Map(knowledge.map((r) => [r.itemId, r]))
  const { setup, steps } = data.reproduce
  const stepText = (s: { text: string; expected: string }) => `${s.text}\n${t('expected')} ${s.expected}`
  const reproduceCopy = `${setup}\n${steps.map((s, i) => `${i + 1}. ${s.text}\n   ${t('expected')} ${s.expected}`).join('\n')}`
  const message = formatCustomerMessage(data.questions.map(({ question }) => ({ question, why: '' })), locale)

  return (
    <>
      <div className="flex flex-col gap-4 rounded-xl border border-accent/30 bg-accent-subtle/40 p-4">
        <div>
          <Badge variant="ai" size="sm" icon={<Sparkles aria-hidden />}>
            {t('aiBadge')}
          </Badge>
        </div>
        <FactsGrid grid={data.grid} />
        <AreaLine area={data.area} />
      </div>
      <div className="flex flex-col">
        <Step title={t('step1')} action={<CopyButton text={reproduceCopy} label={t('copyReproduce')} variant="secondary" />}>
          {setup && (
            <p className="text-sm text-muted">
              <BidiText text={setup} />
            </p>
          )}
          <ol className="flex flex-col">
            {steps.map((s, i) => (
              <li key={`${i}-${s.text}`} className="-mx-2 flex items-start gap-2 rounded-lg px-2 text-sm leading-6 hover:bg-subtle/70">
                <span className="num mt-2 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-2">
                  <span>
                    <BidiText text={s.text} />
                  </span>
                  <LabeledLine label={t('expected')}>{s.expected}</LabeledLine>
                </div>
                <CopyButton text={stepText(s)} iconOnly />
              </li>
            ))}
          </ol>
        </Step>
        <Step title={t('step2')}>
          {data.hypotheses.length > 0 && (
            <>
              <SubHeading>{t('hypotheses')}</SubHeading>
              <ol className="flex flex-col gap-2">
                {data.hypotheses.map((h, i) => {
                  const cited = h.sourceIds.map((id) => byId.get(id)).filter((r): r is RetrievedItem => Boolean(r))
                  return (
                    <li key={`${i}-${h.title}`} className="flex flex-col gap-1.5 rounded-lg border border-border bg-surface p-3 shadow-xs">
                      <span className="flex items-start gap-2 text-sm font-semibold text-foreground">
                        <span aria-hidden className="num mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-primary-subtle text-xs text-primary">
                          {i + 1}
                        </span>
                        <span className="min-w-0">
                          <BidiText text={h.title} />
                        </span>
                      </span>
                      <LabeledLine label={t('explains')}>{h.explainsExtent}</LabeledLine>
                      <LabeledLine label={t('check')} muted={false}>
                        {h.check}
                      </LabeledLine>
                      <LabeledLine label={t('expected')}>{h.expected}</LabeledLine>
                      {cited.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {cited.map((r) => (
                            <SourceChip key={r.itemId} item={r} />
                          ))}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </>
          )}
          <RelatedKnowledge items={knowledge} />
        </Step>
        <Step
          title={t('step3')}
          last
          action={data.questions.length > 0 ? <CopyButton text={message} label={t('copyAll')} variant="secondary" /> : undefined}
        >
          {data.questions.length > 0 && (
            <>
              <SubHeading>{t('askCustomer')}</SubHeading>
              <ol className="flex flex-col">
                {data.questions.map((q, i) => (
                  <li key={`${i}-${q.question}`} className="-mx-2 flex items-start gap-2 rounded-lg px-2 text-sm leading-6 hover:bg-subtle/70">
                    <span className="num mt-2 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-2">
                      <span>
                        <BidiText text={q.question} />
                      </span>
                      <LabeledLine label={t('why')}>{q.discriminates}</LabeledLine>
                    </div>
                    <CopyButton text={q.question} iconOnly />
                  </li>
                ))}
              </ol>
            </>
          )}
          {data.customerSteps.length > 0 && (
            <>
              <SubHeading action={<CopyButton text={formatSteps(data.customerSteps)} label={t('copyCustomerSteps')} />}>
                {t('customerSteps')}
              </SubHeading>
              <CopyList items={data.customerSteps} />
            </>
          )}
          {data.customerReply && (
            <>
              <SubHeading action={<CopyButton text={data.customerReply} label={t('copyReply')} />}>{t('reply')}</SubHeading>
              <p className="whitespace-pre-wrap rounded-lg border border-border bg-subtle/60 px-3 py-2.5 text-sm leading-6 text-foreground">{data.customerReply}</p>
            </>
          )}
        </Step>
      </div>
    </>
  )
}

/**
 * Live guidance next to the ticket box, in the order the technician works:
 * 1 reproduce the issue, 2 pinpoint the problem, 3 guide the customer.
 * Rules give an instant skeleton; a ready AI analysis (spec §14) replaces it,
 * and anything else (loading, failed, absent) keeps the rules guidance.
 * Wrong advice costs Asaf's trust, so area-specific steps appear only when the rules are confident, and
 * only for the primary area; otherwise the panel says it is not sure, lists what to ask, and points to Claude.
 */
export function AssistPanel({
  text,
  locale,
  related,
  analysis,
  className,
  scrolls = false,
  onAnalyzeInClaude,
  analyzingInClaude = false,
  onHintFeedback,
}: {
  text: string
  locale: 'he' | 'en'
  related: RetrievedItem[]
  analysis?: AnalysisState
  /** Placement from the page (e.g. sticky with its own scroll beside the ticket box). */
  className?: string
  /**
   * The page gives the panel its own scroll on wide screens (`className` sets lg:overflow-y-auto): the
   * panel's title then stays at the top of that scroll. Elsewhere the title scrolls with the page, so it
   * never slides under the app header.
   */
  scrolls?: boolean
  /** Saves the case and opens it in Claude; shown as the main action when the rules are not sure. */
  onAnalyzeInClaude?: () => void
  analyzingInClaude?: boolean
  /** Saves a "This hint is wrong" report; the button is shown only when this is given. */
  onHintFeedback?: (input: HintFeedbackInput) => Promise<HintFeedbackResult>
}) {
  const t = useTranslations()
  const area = assess(text)
  // Never mix a second area's steps into the first's.
  const categories = area.confident && area.primary ? [area.primary] : []
  const started = text.trim().length >= 8
  const facts = extractTicketFacts(text)
  const { meaning, why, questions, checks, checkDetails, terms } = getGuidance(categories, locale, facts)
  const plan = buildReproduce(categories, facts, locale)
  const message = formatCustomerMessage(questions.map((question) => ({ question, why: '' })), locale)
  const ai = analysis?.status === 'ready' ? analysis.data : undefined
  const snapshot: PanelSnapshot = {
    area: area.primary,
    secondary: area.secondary,
    confidence: area.confidence,
    confident: area.confident,
    reproduce: categories.length > 0 ? plan.steps : [],
    checks,
    questions,
    related: related.map((r) => r.title),
  }

  return (
    <aside
      aria-label={t('assist.heading')}
      className={cn('flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-xs', className)}
    >
      <div
        className={cn(
          'flex min-h-14 items-center gap-2.5 rounded-t-xl border-b border-border bg-surface px-4 sm:px-5',
          scrolls && 'lg:sticky lg:top-0 lg:z-raised',
        )}
      >
        <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-teal-brand/10 text-teal-brand">
          <Compass className="size-[18px]" />
        </span>
        <h2 className="text-base font-semibold tracking-[-0.01em] text-foreground">{t('assist.heading')}</h2>
      </div>
      <div className="flex flex-col gap-5 p-4 sm:p-5">
        {!started ? (
          <EmptyHint />
        ) : ai ? (
          <AiGuidance data={ai} knowledge={mergeSources(analysis?.sources ?? [], related)} locale={locale} />
        ) : (
          <>
            {analysis?.status === 'loading' && <AnalyzingNotice />}
            {analysis?.status === 'failed' && <p className="text-xs text-muted">{t('assist.aiFailed')}</p>}
            {analysis?.status === 'off' && (
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Lightbulb aria-hidden className="size-3.5 shrink-0 text-teal-brand" />
                <span>{t('assist.quickHints')}</span>
              </p>
            )}
            {categories.length === 0 ? (
              <NotSure facts={facts} questions={questions} message={message} onAnalyze={onAnalyzeInClaude} analyzing={analyzingInClaude} />
            ) : (
              <>
                <div className="flex flex-col gap-2.5 rounded-xl bg-subtle/60 p-3">
                  <FactChips facts={facts} />
                  <p className="text-sm font-semibold text-foreground">
                    {t('assist.area', { areas: categories.map((c) => t(`taxonomy.${c}`)).join(', ') })}
                  </p>
                  {meaning && <Meaning text={meaning} />}
                  {why && <Why text={why} />}
                </div>
                <TicketContext facts={facts} />
                <div className="flex flex-col">
                  <Step
                    title={t('assist.step1')}
                    action={<CopyButton text={`${plan.setup}\n${formatSteps(plan.steps)}`} label={t('assist.copyReproduce')} variant="secondary" />}
                  >
                    <p className="text-sm text-muted">
                      <BidiText text={plan.setup} />
                    </p>
                    <CopyList items={plan.steps} expected={plan.expected} actual={plan.actual} />
                  </Step>
                  <Step title={t('assist.step2')}>
                    {checks.length > 0 && (
                      <>
                        <SubHeading>{t('assist.firstChecks')}</SubHeading>
                        <CopyList items={checks} where={checkDetails.map((c) => c.where)} see={checkDetails.map((c) => c.expect)} />
                      </>
                    )}
                    <RelatedKnowledge items={related} />
                    <Terms terms={terms} />
                  </Step>
                  <Step
                    title={t('assist.step3')}
                    last
                    action={questions.length > 0 ? <CopyButton text={message} label={t('assist.copyAll')} variant="secondary" /> : undefined}
                  >
                    <SubHeading>{t('assist.askCustomer')}</SubHeading>
                    {questions.length > 0 ? <CopyList items={questions} /> : <p className="text-sm text-muted">{t('assist.nothingToAsk')}</p>}
                  </Step>
                </div>
              </>
            )}
            {onHintFeedback && <HintFeedback text={text} panel={snapshot} onSave={onHintFeedback} />}
          </>
        )}
      </div>
    </aside>
  )
}

/** "What this usually means": one plain-language line for the detected area, so the steps below make sense. */
function Meaning({ text }: { text: string }) {
  const t = useTranslations('assist')
  return (
    <div className="flex items-start gap-2 text-sm leading-6">
      <Lightbulb aria-hidden className="mt-1 size-4 shrink-0 text-teal-brand" />
      <p className="min-w-0 text-foreground">
        <span className="font-medium">{t('usuallyMeans')}</span>{' '}
        <span>
          <BidiText text={text} />
        </span>
      </p>
    </div>
  )
}

/** The usual underlying cause in simple words, under the meaning line. */
function Why({ text }: { text: string }) {
  const t = useTranslations('assist')
  return (
    <p className="ps-6 text-sm leading-6 text-muted">
      <span className="font-medium">{t('whyUsually')}</span>{' '}
      <span>
        <BidiText text={text} />
      </span>
    </p>
  )
}

/** A short glossary of the terms used in this guidance: term, then what it means in plain words. */
function Terms({ terms }: { terms: { term: string; meaning: string }[] }) {
  const t = useTranslations('assist')
  if (terms.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <SubHeading>{t('terms')}</SubHeading>
      <dl className="flex flex-col gap-1.5 text-sm leading-6">
        {terms.map(({ term, meaning }) => (
          <div key={term}>
            <dt className="inline font-medium text-foreground">
              <BidiText text={term} />
              <span aria-hidden className="font-normal text-muted">
                {' — '}
              </span>
            </dt>
            <dd className="inline text-muted">
              <BidiText text={meaning} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * What the ticket already reports as checked (so it is not asked again), and administrative requests
 * kept apart from the diagnosis as a small checklist.
 */
function TicketContext({ facts }: { facts: TicketFacts }) {
  const t = useTranslations('assist')
  const id = useId()
  if (facts.alreadyChecked.length === 0 && facts.adminTasks.length === 0 && !facts.statusNote && !facts.reproducedOnStandard) return null
  return (
    <div className="flex flex-col gap-4">
      {facts.reproducedOnStandard && (
        <section className="flex flex-col gap-1.5 rounded-xl border border-warning/40 bg-warning-subtle/50 p-3">
          <SubHeading>{t('escalateTitle')}</SubHeading>
          <p className="text-sm leading-6 text-foreground">{t('escalateHint')}</p>
        </section>
      )}
      {facts.statusNote && (
        <section className="flex flex-col gap-1.5">
          <SubHeading>{t('statusDone')}</SubHeading>
          <p className="flex items-start gap-2 text-sm leading-6 text-foreground">
            <CheckCheck aria-hidden className="mt-1 size-4 shrink-0 text-success" />
            <span dir="auto" className="min-w-0 break-words">
              {facts.statusNote}
            </span>
          </p>
        </section>
      )}
      {facts.alreadyChecked.length > 0 && (
        <section className="flex flex-col gap-2">
          <SubHeading>{t('alreadyChecked')}</SubHeading>
          <ul className="flex flex-col gap-1.5">
            {facts.alreadyChecked.map((c) => (
              <li key={c} className="flex items-start gap-2 text-sm leading-6 text-foreground">
                <CheckCheck aria-hidden className="mt-1 size-4 shrink-0 text-success" />
                <span dir="auto" className="min-w-0 break-words">
                  {c}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {facts.adminTasks.length > 0 && (
        <section className="flex flex-col gap-2 rounded-xl border border-dashed border-border-strong p-3">
          <SubHeading>{t('adminTasks')}</SubHeading>
          <p className="text-xs text-muted">{t('adminHint')}</p>
          <ul className="flex flex-col gap-1">
            {facts.adminTasks.map((task, i) => (
              <li key={task}>
                <label htmlFor={`${id}-${i}`} className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1 text-sm leading-6 text-foreground">
                  <input id={`${id}-${i}`} type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" />
                  <span dir="auto" className="min-w-0 break-words">
                    {task}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/**
 * The rules are not sure what the ticket is about: no guessed area and no area steps. Shows what was read
 * from the ticket, the information still missing, and Claude as the way to a real diagnosis.
 */
function NotSure({
  facts,
  questions,
  message,
  onAnalyze,
  analyzing,
}: {
  facts: TicketFacts
  questions: string[]
  message: string
  onAnalyze?: () => void
  analyzing: boolean
}) {
  const t = useTranslations('assist')
  return (
    <div className="flex flex-col gap-4">
      {hasFacts(facts) && (
        <div className="rounded-xl bg-subtle/60 p-3">
          <FactChips facts={facts} />
        </div>
      )}
      <TicketContext facts={facts} />
      <div className="flex items-start gap-2 text-sm leading-6">
        <CircleHelp aria-hidden className="mt-1 size-4 shrink-0 text-muted" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="font-medium text-foreground">{t('unsureTitle')}</p>
          <p className="text-muted">
            <BidiText text={t('unsureArea')} />
          </p>
        </div>
      </div>
      {onAnalyze && (
        <div className="flex flex-col gap-2 rounded-xl border border-accent/30 bg-accent-subtle/40 p-3">
          <p className="text-sm text-foreground">
            <BidiText text={t('analyzeHint')} />
          </p>
          <Button type="button" size="lg" className="w-full sm:w-auto sm:self-start" icon={<Sparkles />} loading={analyzing} disabled={analyzing} onClick={onAnalyze}>
            {t('analyzeInClaude')}
          </Button>
        </div>
      )}
      {questions.length > 0 && (
        <section className="flex flex-col gap-2">
          <SubHeading action={<CopyButton text={message} label={t('copyAll')} variant="secondary" />}>{t('missingInfo')}</SubHeading>
          <CopyList items={questions} />
        </section>
      )}
    </div>
  )
}

function hasFacts(f: TicketFacts): boolean {
  return Boolean(f.version || f.deployment || f.interface || f.scope || f.afterUpgrade || f.codes.length > 0)
}

/** Before typing: what the panel will do, as three quiet step previews. */
function EmptyHint() {
  const t = useTranslations('assist')
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        <BidiText text={t('hint')} />
      </p>
      <ol aria-hidden className="flex flex-col gap-2">
        {(['step1', 'step2', 'step3'] as const).map((k) => {
          const [n, label] = splitStepTitle(t(k))
          return (
            <li key={k} className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong px-3 py-2.5 text-sm text-foreground-secondary">
              <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-subtle text-xs font-semibold text-muted">{n ?? '•'}</span>
              {label}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** AI analysis in flight: an announced status line plus a skeleton of the grid it will fill. */
function AnalyzingNotice() {
  const t = useTranslations('assist')
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-accent/30 bg-accent-subtle/40 p-3">
      <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm font-medium text-accent-fg">
        <Sparkles aria-hidden className="size-4 shrink-0 animate-pulse motion-reduce:animate-none" />
        <span>{t('analyzing')}</span>
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-2.5 w-11/12" />
        <Skeleton className="h-2.5 w-4/5" />
        <Skeleton className="h-2.5 w-2/3" />
      </div>
    </div>
  )
}
