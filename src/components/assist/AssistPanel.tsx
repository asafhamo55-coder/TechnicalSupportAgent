'use client'

import { useTranslations } from 'next-intl'
import { Compass, Sparkles } from 'lucide-react'
import { detectCategories } from '@/lib/assist/detect'
import { getGuidance } from '@/lib/assist/guidance'
import { extractTicketFacts, type TicketFacts } from '@/lib/assist/facts'
import { buildReproduce } from '@/lib/assist/reproduce'
import type { LiveAnalysis } from '@/lib/assist/analysis-schema'
import { Badge } from '@/ui/components/Badge'
import { Skeleton } from '@/ui/components/Skeleton'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { formatCustomerMessage } from '@/components/case/NeedFromCustomer'
import { SourceChip } from '@/components/case/SourceChip'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'

export type AnalysisState = {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  data?: LiveAnalysis
  sources?: RetrievedItem[]
}

function CopyList({ items }: { items: string[] }) {
  return (
    <ol className="flex flex-col gap-1">
      {items.map((item, i) => (
        <li key={item} className="flex items-start gap-2 text-sm">
          <span className="mt-2.5 w-4 shrink-0 text-muted">{i + 1}.</span>
          <span className="flex-1 py-2.5">{item}</span>
          <CopyButton text={item} iconOnly />
        </li>
      ))}
    </ol>
  )
}

function Step({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function SubHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  const h = <h4 className="text-xs font-semibold uppercase text-muted">{children}</h4>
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
      <span className="text-muted">{t('fromTicket')}</span>
      {chips.map((c) => (
        <Badge key={c} variant="neutral" size="sm">
          <span dir="ltr">{c}</span>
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
            <li key={r.itemId} className="flex flex-col gap-1.5 rounded-md border-s-2 border-teal-brand bg-subtle px-3 py-2">
              <span className="text-sm font-medium">{r.title}</span>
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
      <div className="flex flex-col gap-3 rounded-md border border-accent/30 p-3">
        <div>
          <Badge variant="ai" size="sm" icon={<Sparkles aria-hidden />}>
            {t('aiBadge')}
          </Badge>
        </div>
        <FactsGrid grid={data.grid} />
        <AreaLine area={data.area} />
      </div>
      <Step title={t('step1')} action={<CopyButton text={reproduceCopy} label={t('copyReproduce')} variant="secondary" />}>
        {setup && <p className="text-sm text-muted">{setup}</p>}
        <ol className="flex flex-col gap-1">
          {steps.map((s, i) => (
            <li key={`${i}-${s.text}`} className="flex items-start gap-2 text-sm">
              <span className="mt-2.5 w-4 shrink-0 text-muted">{i + 1}.</span>
              <div className="flex flex-1 flex-col gap-0.5 py-2.5">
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
                  <li key={`${i}-${h.title}`} className="flex flex-col gap-1 rounded-md border border-border bg-surface p-3">
                    <span className="text-sm font-medium text-foreground">{h.title}</span>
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
        action={data.questions.length > 0 ? <CopyButton text={message} label={t('copyAll')} variant="secondary" /> : undefined}
      >
        {data.questions.length > 0 && (
          <>
            <SubHeading>{t('askCustomer')}</SubHeading>
            <ol className="flex flex-col gap-1">
              {data.questions.map((q, i) => (
                <li key={`${i}-${q.question}`} className="flex items-start gap-2 text-sm">
                  <span className="mt-2.5 w-4 shrink-0 text-muted">{i + 1}.</span>
                  <div className="flex flex-1 flex-col gap-0.5 py-2.5">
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
            <p className="whitespace-pre-wrap rounded-md bg-subtle px-3 py-2 text-sm text-foreground">{data.customerReply}</p>
          </>
        )}
      </Step>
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
}: {
  text: string
  locale: 'he' | 'en'
  related: RetrievedItem[]
  analysis?: AnalysisState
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
    <aside aria-label={t('assist.heading')} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Compass aria-hidden className="size-5 text-teal-brand" />
        {t('assist.heading')}
      </h2>
      {!started ? (
        <p className="text-sm text-muted">{t('assist.hint')}</p>
      ) : ai ? (
        <AiGuidance data={ai} knowledge={mergeSources(analysis?.sources ?? [], related)} locale={locale} />
      ) : (
        <>
          {analysis?.status === 'loading' && (
            <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted">
              <Sparkles aria-hidden className="size-4 shrink-0 text-accent-fg" />
              <span className="shrink-0">{t('assist.analyzing')}</span>
              <Skeleton className="h-2 flex-1" />
            </div>
          )}
          {analysis?.status === 'failed' && <p className="text-xs text-muted">{t('assist.aiFailed')}</p>}
          <FactChips facts={facts} />
          {categories.length > 0 && (
            <p className="text-sm font-medium">{t('assist.area', { areas: categories.map((c) => t(`taxonomy.${c}`)).join(', ') })}</p>
          )}
          <Step
            title={t('assist.step1')}
            action={<CopyButton text={`${plan.setup}\n${formatSteps(plan.steps)}`} label={t('assist.copyReproduce')} variant="secondary" />}
          >
            <p className="text-sm text-muted">{plan.setup}</p>
            <CopyList items={plan.steps} />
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
          <Step title={t('assist.step3')} action={<CopyButton text={message} label={t('assist.copyAll')} variant="secondary" />}>
            <SubHeading>{t('assist.askCustomer')}</SubHeading>
            <CopyList items={questions} />
          </Step>
        </>
      )}
    </aside>
  )
}
