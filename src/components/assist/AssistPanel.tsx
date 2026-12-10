'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import { Compass, Sparkles } from 'lucide-react'
import { detectCategories } from '@/lib/assist/detect'
import { getGuidance } from '@/lib/assist/guidance'
import { extractTicketFacts, type TicketFacts } from '@/lib/assist/facts'
import { buildReproduce } from '@/lib/assist/reproduce'
import type { LiveAnalysis } from '@/lib/assist/analysis-schema'
import { Badge } from '@/ui/components/Badge'
import { Skeleton } from '@/ui/components/Skeleton'
import { cn } from '@/ui/lib/cn'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { formatCustomerMessage } from '@/components/case/NeedFromCustomer'
import { SourceChip } from '@/components/case/SourceChip'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'
import { StepMarker, StepTitleText, splitStepTitle } from '@/components/common/StepTitle'

export type AnalysisState = {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  data?: LiveAnalysis
  sources?: RetrievedItem[]
}

function CopyList({ items, expected }: { items: string[]; expected?: (string | null)[] }) {
  const t = useTranslations('assist')
  return (
    <ol className="flex flex-col">
      {items.map((item, i) => (
        <li key={item} className="group/row -mx-2 flex items-start gap-2 rounded-lg px-2 text-sm leading-6 hover:bg-subtle/70">
          <span className="num mt-2 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
          <span className="min-w-0 flex-1 py-2 text-foreground">
            {item}
            {expected?.[i] ? (
              <span className="mt-0.5 block text-muted">
                {t('expected')} {expected[i]}
              </span>
            ) : null}
          </span>
          <CopyButton text={expected?.[i] ? `${item}\n${t('expected')} ${expected[i]}` : item} iconOnly />
        </li>
      ))}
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
      <span className="font-medium">{label}</span> <span>{children}</span>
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
                    <span className="min-w-0 break-words">{fact}</span>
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

function RelatedKnowledge({ items }: { items: RetrievedItem[] }) {
  const t = useTranslations('assist')
  return (
    <>
      <SubHeading>{t('related')}</SubHeading>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t('noRelated')}</p>
      ) : (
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
      )}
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
          {setup && <p className="text-sm text-muted">{setup}</p>}
          <ol className="flex flex-col">
            {steps.map((s, i) => (
              <li key={`${i}-${s.text}`} className="-mx-2 flex items-start gap-2 rounded-lg px-2 text-sm leading-6 hover:bg-subtle/70">
                <span className="num mt-2 w-5 shrink-0 text-end text-muted">{i + 1}.</span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-2">
                  <span>{s.text}</span>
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
                        {h.title}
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
                      <span>{q.question}</span>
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
 */
export function AssistPanel({
  text,
  locale,
  related,
  analysis,
  className,
}: {
  text: string
  locale: 'he' | 'en'
  related: RetrievedItem[]
  analysis?: AnalysisState
  /** Placement from the page (e.g. sticky with its own scroll beside the ticket box). */
  className?: string
}) {
  const t = useTranslations()
  const categories = detectCategories(text)
  const started = text.trim().length >= 8
  const facts = extractTicketFacts(text)
  const { questions, checks } = getGuidance(categories, locale, facts)
  const plan = buildReproduce(categories, facts, locale)
  const message = formatCustomerMessage(questions.map((question) => ({ question, why: '' })), locale)
  const ai = analysis?.status === 'ready' ? analysis.data : undefined

  return (
    <aside
      aria-label={t('assist.heading')}
      className={cn('flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-xs', className)}
    >
      <div className="sticky top-0 z-10 flex min-h-14 items-center gap-2.5 rounded-t-xl border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-5">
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
            {(categories.length > 0 || hasFacts(facts)) && (
              <div className="flex flex-col gap-2.5 rounded-xl bg-subtle/60 p-3">
                <FactChips facts={facts} />
                {categories.length > 0 && (
                  <p className="text-sm font-semibold text-foreground">
                    {t('assist.area', { areas: categories.map((c) => t(`taxonomy.${c}`)).join(', ') })}
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-col">
              <Step
                title={t('assist.step1')}
                action={<CopyButton text={`${plan.setup}\n${formatSteps(plan.steps)}`} label={t('assist.copyReproduce')} variant="secondary" />}
              >
                <p className="text-sm text-muted">{plan.setup}</p>
                <CopyList items={plan.steps} expected={plan.expected} />
              </Step>
              <Step title={t('assist.step2')}>
                {checks.length > 0 && (
                  <>
                    <SubHeading>{t('assist.firstChecks')}</SubHeading>
                    <CopyList items={checks} />
                  </>
                )}
                <RelatedKnowledge items={related} />
              </Step>
              <Step title={t('assist.step3')} last action={<CopyButton text={message} label={t('assist.copyAll')} variant="secondary" />}>
                <SubHeading>{t('assist.askCustomer')}</SubHeading>
                <CopyList items={questions} />
              </Step>
            </div>
          </>
        )}
      </div>
    </aside>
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
      <p className="text-sm text-muted">{t('hint')}</p>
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
