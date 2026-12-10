'use client'

import { BadgeCheck, BookOpen, ExternalLink, Package, Users, type LucideIcon } from 'lucide-react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import type { TrustTier } from '@/lib/knowledge/types'
import { cn } from '@/ui/lib/cn'
import type { SourceRef } from './types'

const TIER_ICON: Record<TrustTier, LucideIcon> = {
  verified: BadgeCheck,
  official: BookOpen,
  vendor: Package,
  community: Users,
}

const TIER_TONE: Record<TrustTier, string> = {
  verified: 'border-success/25 bg-success-subtle text-success',
  official: 'border-primary/20 bg-primary-subtle text-primary',
  vendor: 'border-border bg-subtle text-foreground-secondary',
  community: 'border-warning/25 bg-warning-subtle text-warning',
}

// Single user, based in Israel: dates render in Israel time so a date-only
// `updatedAt` never shifts a day.
const TIME_ZONE = 'Asia/Jerusalem'

/** A citation chip: trust tier, title, date/version. Links to the source. */
export function SourceChip({ item, className }: { item: SourceRef; className?: string }) {
  const t = useTranslations('case.source')
  const format = useFormatter()
  const locale = useLocale()
  const Icon = TIER_ICON[item.trustTier]

  const date = item.updatedAt
    ? format.dateTime(new Date(item.updatedAt), { dateStyle: 'medium', timeZone: TIME_ZONE })
    : null
  const tierLabel =
    item.trustTier === 'verified' ? t('verified', { date: date ?? '' }).trim() : t(item.trustTier)
  const meta = [item.trustTier !== 'verified' ? date : null, item.priorityVersions[0] ? `v${item.priorityVersions[0]}` : null]
    .filter(Boolean)
    .join(' · ')

  // A verified fix lives on its own case page; everything else links out.
  const caseHref = item.trustTier === 'verified' && item.caseId ? `/${locale}/cases/${item.caseId}` : null
  const href = caseHref ?? item.sourceUrl
  const external = !caseHref && !!item.sourceUrl

  const body = (
    <>
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="shrink-0 font-medium">{tierLabel}</span>
      <span aria-hidden className="shrink-0 opacity-60">·</span>
      <span className="min-w-0 truncate">{item.title}</span>
      {meta ? <span className="shrink-0 opacity-75">{meta}</span> : null}
      {external ? (
        <>
          <ExternalLink aria-hidden className="size-3.5 shrink-0" />
          <span className="sr-only">{t('opensInNewTab')}</span>
        </>
      ) : null}
    </>
  )

  const classes = cn(
    'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border px-3 text-sm',
    TIER_TONE[item.trustTier],
    className,
  )

  if (!href) {
    return (
      <span className={classes} title={item.title}>
        {body}
      </span>
    )
  }
  return (
    <a
      href={href}
      title={item.title}
      className={cn(
        classes,
        'hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      )}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {body}
    </a>
  )
}
