'use client'

import { BadgeCheck, BookOpen, ExternalLink, Package, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { trustLabel, type TrustLabel } from '@/lib/knowledge/trust-label'
import { cn } from '@/ui/lib/cn'
import type { SourceRef } from './types'

const TIER_ICON: Record<TrustLabel, LucideIcon> = {
  verified: BadgeCheck,
  aiGuide: Sparkles,
  official: BookOpen,
  vendor: Package,
  community: Users,
}

const TIER_TONE: Record<TrustLabel, string> = {
  aiGuide: 'border-accent/30 bg-accent-subtle text-accent-fg',
  verified: 'border-success/25 bg-success-subtle text-success',
  official: 'border-primary/20 bg-primary-subtle text-primary',
  vendor: 'border-border bg-subtle text-foreground-secondary',
  community: 'border-warning/25 bg-warning-subtle text-warning',
}

// Single user, based in Israel: dates render in Israel time so a date-only
// `updatedAt` never shifts a day.
const TIME_ZONE = 'Asia/Jerusalem'

/**
 * A citation chip: trust tier, title, date/version, and a small screenshot when the item has one.
 * Links to the item in the knowledge library (which links on to the original); a verified fix links
 * to the case it came from.
 */
export function SourceChip({ item, className }: { item: SourceRef; className?: string }) {
  const t = useTranslations('case.source')
  const tLib = useTranslations('library.chip')
  const format = useFormatter()
  const locale = useLocale()
  // The label follows the source too: AI-compiled guides are not "community – unverified".
  const label = trustLabel(item)
  const Icon = TIER_ICON[label]

  const date = item.updatedAt
    ? format.dateTime(new Date(item.updatedAt), { dateStyle: 'medium', timeZone: TIME_ZONE })
    : null
  const tierLabel =
    label === 'verified' ? t('verified', { date: date ?? '' }).trim() : t(label)
  const meta = [item.trustTier !== 'verified' ? date : null, item.priorityVersions[0] ? `v${item.priorityVersions[0]}` : null]
    .filter(Boolean)
    .join(' · ')

  // A verified fix lives on its own case page; everything else opens in the knowledge library.
  const caseHref = item.trustTier === 'verified' && item.caseId ? `/${locale}/cases/${item.caseId}` : null
  const href = caseHref ?? (item.itemId ? `/${locale}/knowledge/${item.itemId}` : item.sourceUrl)
  const external = !caseHref && !item.itemId && !!item.sourceUrl
  const thumb = item.images?.find((i) => i.url)

  const body = (
    <>
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
        <img
          src={thumb.url!}
          alt=""
          width={36}
          height={24}
          loading="lazy"
          decoding="async"
          className="-ms-1.5 h-6 w-9 shrink-0 rounded-[4px] border border-current/20 bg-surface object-cover object-top"
        />
      ) : null}
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="shrink-0 font-medium">{tierLabel}</span>
      <span aria-hidden className="shrink-0 opacity-60">·</span>
      <span className="min-w-0 truncate">{item.title}</span>
      {meta ? <span className="shrink-0 opacity-75">{meta}</span> : null}
      {thumb && item.images ? <span className="sr-only">{tLib('hasScreenshots', { count: item.images.length })}</span> : null}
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
    TIER_TONE[label],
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
