import { ChevronLeft, ChevronRight, ImageIcon, SearchX } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { highlightParts, libraryHref, LIBRARY_PAGE_SIZE, type LibraryParams } from '@/lib/knowledge/library'
import type { LibraryPage, LibraryResult } from '@/lib/knowledge/library-load'
import type { KnowledgeImageView } from '@/lib/knowledge/image-view'
import { BidiText } from '@/components/common/BidiText'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { cn } from '@/ui/lib/cn'
import { SourceBadge, TrustBadge } from './badges'

const TIME_ZONE = 'Asia/Jerusalem'

function ResultCard({
  r,
  locale,
  sourceName,
  thumb,
}: {
  r: LibraryResult
  locale: string
  sourceName?: string
  thumb?: KnowledgeImageView
}) {
  const t = useTranslations('library')
  const format = useFormatter()
  const href = `/${locale}/knowledge/${r.itemId}`
  const meta = [
    t(`docType.${r.docType}`),
    r.category,
    r.language !== locale ? t(`languageName.${r.language}`) : null,
    r.priorityVersions[0] ? `v${r.priorityVersions[0]}` : null,
    r.date ? format.dateTime(new Date(r.date), { dateStyle: 'medium', timeZone: TIME_ZONE }) : null,
  ].filter((x): x is string => Boolean(x))

  return (
    <li>
      <Card className="flex gap-3 p-4 sm:p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h3 className="text-base font-semibold leading-6 text-foreground" dir="auto" lang={r.language}>
            <a
              href={href}
              className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [overflow-wrap:anywhere]"
            >
              <BidiText text={r.title} />
            </a>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <TrustBadge tier={r.trustTier} sourceKey={r.sourceKey} />
            <SourceBadge sourceKey={r.sourceKey} name={sourceName} />
          </div>
          <p className="flex flex-wrap gap-x-2 gap-y-0.5 text-sm text-muted">
            {meta.map((m, i) => (
              <span key={i} className="flex items-center gap-2">
                {i > 0 ? (
                  <span aria-hidden className="text-border-strong">
                    ·
                  </span>
                ) : null}
                <bdi>{m}</bdi>
              </span>
            ))}
          </p>
          {r.passage ? (
            <p dir="auto" lang={r.language} className="line-clamp-5 text-sm leading-6 text-foreground-secondary [overflow-wrap:anywhere]">
              {highlightParts(r.passage, r.highlight).map((p, i) =>
                p.mark ? (
                  <mark key={i} className="rounded-sm bg-warning-subtle px-0.5 text-foreground">
                    <BidiText text={p.text} />
                  </mark>
                ) : (
                  <BidiText key={i} text={p.text} />
                ),
              )}
            </p>
          ) : null}
          {r.screenshots > 0 ? (
            <p className="flex items-center gap-1.5 text-sm text-foreground-secondary">
              <ImageIcon aria-hidden className="size-4 text-muted" />
              {t('screenshots', { count: r.screenshots })}
            </p>
          ) : null}
        </div>
        {thumb?.url ? (
          <a
            href={href}
            tabIndex={-1}
            aria-hidden
            className="hidden h-[4.5rem] w-28 shrink-0 overflow-hidden rounded-md border border-border bg-subtle sm:block"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable */}
            <img src={thumb.url} alt="" width={112} height={72} loading="lazy" decoding="async" className="size-full object-cover object-top" />
          </a>
        ) : null}
      </Card>
    </li>
  )
}

function LibraryPager({ locale, params, total, shown }: { locale: string; params: LibraryParams; total: number; shown: number }) {
  const t = useTranslations('library')
  const first = (params.page - 1) * LIBRARY_PAGE_SIZE + 1
  const hasPrev = params.page > 1
  const hasNext = first - 1 + shown < total
  if (!hasPrev && !hasNext) return null
  const btn =
    'inline-flex min-h-11 items-center gap-1 rounded-lg border border-border-strong bg-surface px-3 text-sm font-medium text-foreground shadow-xs hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
  const off = 'inline-flex min-h-11 cursor-not-allowed items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium text-muted opacity-60'
  return (
    <nav aria-label={t('pagination')} className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <span className="num">{t('showing', { first, last: first - 1 + shown, total })}</span>
      <div className="flex gap-2">
        {hasPrev ? (
          <a href={libraryHref(locale, params, { page: params.page - 1 })} rel="prev" className={btn}>
            <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t('previous')}
          </a>
        ) : (
          <span className={off} aria-disabled="true">
            <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t('previous')}
          </span>
        )}
        {hasNext ? (
          <a href={libraryHref(locale, params, { page: params.page + 1 })} rel="next" className={btn}>
            {t('next')}
            <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </a>
        ) : (
          <span className={off} aria-disabled="true">
            {t('next')}
            <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </span>
        )}
      </div>
    </nav>
  )
}

/** Search results or the browsed list, with the answering sentence highlighted and a pager. */
export function LibraryResults({
  locale,
  params,
  page,
  sourceNames,
  thumbs,
  className,
}: {
  locale: string
  params: LibraryParams
  page: LibraryPage
  sourceNames: Map<string, string>
  thumbs: Map<string, KnowledgeImageView[]>
  className?: string
}) {
  const t = useTranslations('library')
  const summary = page.searched ? t('searchResults', { count: page.total, q: params.q }) : t('browseResults', { count: page.total })
  return (
    <section aria-labelledby="library-results" className={cn('flex flex-col gap-3', className)}>
      <h2 id="library-results" className="text-sm font-medium text-muted" aria-live="polite">
        <bdi>{summary}</bdi>
      </h2>
      {page.results.length === 0 ? (
        <EmptyState icon={<SearchX />} title={t('empty')} titleAs="h3" description={t('emptyHint')} />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {page.results.map((r) => (
              <ResultCard key={r.itemId} r={r} locale={locale} sourceName={sourceNames.get(r.sourceKey)} thumb={thumbs.get(r.itemId)?.[0]} />
            ))}
          </ul>
          <LibraryPager locale={locale} params={params} total={page.total} shown={page.results.length} />
        </>
      )}
    </section>
  )
}
