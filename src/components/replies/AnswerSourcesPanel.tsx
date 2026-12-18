'use client'

import { useId } from 'react'
import { BadgeCheck, ExternalLink, FileQuestion, Info } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/ui/lib/cn'
import { BidiText } from '@/components/common/BidiText'
import { CopyButton } from '@/components/common/CopyButton'
import type { AnswerSource } from '@/lib/replies/sources'

/**
 * "Where this answer comes from", for the technician: every source behind the current message.
 * Official ones can be copied and shared; the rest are labelled as not for the customer. Steps with no
 * source at all are flagged as Claude's reasoning.
 */
export function AnswerSourcesPanel({ sources, unsourced }: { sources: AnswerSource[]; unsourced: number[] }) {
  const t = useTranslations('replies')
  const uid = useId()
  const label = (s: AnswerSource) =>
    s.kind === 'verified_fix' ? (s.caseId ? t('kinds.verified_fix', { caseId: s.caseId.slice(0, 8) }) : t('kinds.verified_fix_nocase')) : t(`kinds.${s.kind}`)

  return (
    <section aria-labelledby={`${uid}-h`} className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex flex-col gap-0.5">
        <h4 id={`${uid}-h`} className="text-sm font-semibold text-foreground">
          {t('sourcesHeading')}
        </h4>
        <p className="text-xs text-muted">{t('sourcesHint')}</p>
      </div>
      {sources.length === 0 ? <p className="text-sm text-muted">{t('noSources')}</p> : null}
      <ul className="flex flex-col gap-2">
        {sources.map((s) => (
          <li key={s.key} className={cn('flex items-start gap-2 rounded-lg px-2 py-1.5', s.shareable ? 'bg-success-subtle' : 'bg-subtle/60')}>
            {s.shareable ? <BadgeCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    <BidiText text={s.title} />
                    <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                  </a>
                ) : (
                  <BidiText text={s.title} />
                )}
                {s.version ? (
                  <span className="text-xs font-normal text-muted">
                    {' · '}
                    <bdi dir="ltr">{s.version}</bdi>
                  </span>
                ) : null}
              </span>
              <span className={cn('text-xs', s.shareable ? 'text-success' : 'text-warning')}>
                <BidiText text={label(s)} />
                {s.steps.length > 0 ? <span className="text-muted"> · {t('usedIn', { count: s.steps.length, steps: s.steps.join(', ') })}</span> : null}
              </span>
            </div>
            {s.shareable && s.url ? <CopyButton text={s.url} label={t('copyLink')} iconOnly /> : null}
          </li>
        ))}
      </ul>
      {unsourced.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {unsourced.map((n) => (
            <li key={n} className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-subtle px-2 py-1.5 text-sm text-foreground">
              <FileQuestion aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
              <span>
                <BidiText text={t('unsourced', { step: n })} />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
