'use client'

import { useTranslations } from 'next-intl'
import { Compass } from 'lucide-react'
import { detectCategories } from '@/lib/assist/detect'
import { getGuidance } from '@/lib/assist/guidance'
import { extractTicketFacts, type TicketFacts } from '@/lib/assist/facts'
import { buildReproduce } from '@/lib/assist/reproduce'
import { Badge } from '@/ui/components/Badge'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { formatCustomerMessage } from '@/components/case/NeedFromCustomer'
import { SourceChip } from '@/components/case/SourceChip'
import { CopyButton, formatSteps } from '@/components/common/CopyButton'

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

/**
 * Live guidance next to the ticket box, in the order the technician works:
 * 1 reproduce the issue, 2 pinpoint the problem, 3 guide the customer.
 */
export function AssistPanel({ text, locale, related }: { text: string; locale: 'he' | 'en'; related: RetrievedItem[] }) {
  const t = useTranslations()
  const categories = detectCategories(text)
  const started = text.trim().length >= 8
  const facts = extractTicketFacts(text)
  const { questions, checks } = getGuidance(categories, locale, facts)
  const plan = buildReproduce(categories, facts, locale)
  const message = formatCustomerMessage(questions.map((question) => ({ question, why: '' })), locale)

  return (
    <aside aria-label={t('assist.heading')} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Compass aria-hidden className="size-5 text-teal-brand" />
        {t('assist.heading')}
      </h2>
      {!started ? (
        <p className="text-sm text-muted">{t('assist.hint')}</p>
      ) : (
        <>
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
                <h4 className="text-xs font-semibold uppercase text-muted">{t('assist.firstChecks')}</h4>
                <CopyList items={checks} />
              </>
            )}
            <h4 className="text-xs font-semibold uppercase text-muted">{t('assist.related')}</h4>
            {related.length === 0 ? (
              <p className="text-sm text-muted">{t('assist.noRelated')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {related.map((r) => (
                  <li key={r.itemId} className="flex flex-col gap-1.5 rounded-md border-s-2 border-teal-brand bg-subtle px-3 py-2">
                    <span className="text-sm font-medium">{r.title}</span>
                    {r.snippet && (
                      <div className="flex items-start gap-1">
                        <p className="line-clamp-5 flex-1 whitespace-pre-wrap text-sm text-foreground">{r.snippet}</p>
                        <CopyButton text={r.snippet} iconOnly />
                      </div>
                    )}
                    <SourceChip item={r} />
                  </li>
                ))}
              </ul>
            )}
          </Step>
          <Step title={t('assist.step3')} action={<CopyButton text={message} label={t('assist.copyAll')} variant="secondary" />}>
            <h4 className="text-xs font-semibold uppercase text-muted">{t('assist.askCustomer')}</h4>
            <CopyList items={questions} />
          </Step>
        </>
      )}
    </aside>
  )
}
