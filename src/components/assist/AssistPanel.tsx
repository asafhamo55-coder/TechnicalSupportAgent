'use client'

import { useTranslations } from 'next-intl'
import { Compass } from 'lucide-react'
import { detectCategories } from '@/lib/assist/detect'
import { getGuidance } from '@/lib/assist/guidance'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { formatCustomerMessage } from '@/components/case/NeedFromCustomer'
import { SourceChip } from '@/components/case/SourceChip'
import { CopyButton } from '@/components/common/CopyButton'

/** Live guidance next to the ticket box: area, questions for the customer, first checks, related knowledge. */
export function AssistPanel({ text, locale, related }: { text: string; locale: 'he' | 'en'; related: RetrievedItem[] }) {
  const t = useTranslations()
  const categories = detectCategories(text)
  const started = text.trim().length >= 8
  const { questions, checks } = getGuidance(categories, locale)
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
          {categories.length > 0 && (
            <p className="text-sm font-medium">{t('assist.area', { areas: categories.map((c) => t(`taxonomy.${c}`)).join(', ') })}</p>
          )}
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t('assist.askCustomer')}</h3>
              <CopyButton text={message} label={t('assist.copyAll')} variant="secondary" />
            </div>
            <ol className="flex flex-col gap-1">
              {questions.map((q, i) => (
                <li key={q} className="flex items-start gap-2 text-sm">
                  <span className="mt-2.5 w-4 shrink-0 text-muted">{i + 1}.</span>
                  <span className="flex-1 py-2.5">{q}</span>
                  <CopyButton text={q} iconOnly />
                </li>
              ))}
            </ol>
          </section>
          {checks.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{t('assist.firstChecks')}</h3>
              <ol className="flex flex-col gap-1">
                {checks.map((c, i) => (
                  <li key={c} className="flex items-start gap-2 text-sm">
                    <span className="mt-2.5 w-4 shrink-0 text-muted">{i + 1}.</span>
                    <span className="flex-1 py-2.5">{c}</span>
                    <CopyButton text={c} iconOnly />
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{t('assist.related')}</h3>
            {related.length === 0 ? (
              <p className="text-sm text-muted">{t('assist.noRelated')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {related.map((r) => (
                  <li key={r.itemId} className="flex flex-col gap-1">
                    <span className="text-sm font-medium">{r.title}</span>
                    <SourceChip item={r} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </aside>
  )
}
