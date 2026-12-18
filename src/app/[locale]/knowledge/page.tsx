import { BookOpen, CheckCircle2, CircleAlert, FileText, Search, ShieldCheck } from 'lucide-react'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { loadKnowledgeOverview } from '@/lib/knowledge/overview-load'
import { loadThumbnails } from '@/lib/knowledge/images'
import { parseLibraryParams } from '@/lib/knowledge/library'
import { loadLibraryFacets, loadLibraryPage, type LibraryFacets, type LibraryPage } from '@/lib/knowledge/library-load'
import type { KnowledgeImageView } from '@/lib/knowledge/image-view'
import { LibrarySearch } from '@/components/knowledge/LibrarySearch'
import { LibraryResults } from '@/components/knowledge/LibraryResults'
import { isEventOnlySource, type KnowledgeOverview, type SourceSummary } from '@/lib/knowledge/overview'
import { Alert } from '@/ui/components/Alert'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { Kpi } from '@/ui/components/StatCard'
import { Page } from '@/ui/components/Page'
import { cn } from '@/ui/lib/cn'

export const dynamic = 'force-dynamic'

export default async function KnowledgePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: 'he' | 'en' }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { locale } = await params
  const library = parseLibraryParams(await searchParams)
  setRequestLocale(locale)
  const t = await getTranslations('knowledge')
  const tLib = await getTranslations('library')
  const format = await getFormatter()
  const now = new Date()
  const when = (iso: string) => format.relativeTime(new Date(iso), now)
  const num = (n: number) => format.number(n)

  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  // The search runs with the service role (as everywhere else): only for the one allowed user.
  const allowed = Boolean(user) && isAllowedEmail(user?.email)

  const [data, facets, results] = await Promise.all([
    loadKnowledgeOverview(db).catch((err): KnowledgeOverview | null => {
      console.error('knowledge: load failed', err)
      return null
    }),
    loadLibraryFacets(db).catch((err): LibraryFacets | null => {
      console.error('knowledge: facets failed', err)
      return null
    }),
    allowed
      ? loadLibraryPage(db, library).catch((err): LibraryPage | 'failed' => {
          console.error('knowledge: library search failed', err)
          return 'failed'
        })
      : Promise.resolve(null),
  ])
  const withPictures = (results === 'failed' ? null : results)?.results.filter((r) => r.screenshots > 0).map((r) => r.itemId) ?? []
  const thumbs = withPictures.length ? await loadThumbnails(db, withPictures, 1) : new Map<string, KnowledgeImageView[]>()
  const sourceNames = new Map((facets?.sources ?? []).map((s) => [s.key, s.name]))

  const sourceName = (s: SourceSummary) => (s.known ? t(`source.${s.key as 'verified'}.name`) : s.name)

  const sourceCard = (s: SourceSummary) => (
    <li key={s.key}>
      <Card className="flex h-full flex-col gap-3 p-4 sm:p-5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="font-semibold text-foreground">{sourceName(s)}</h3>
          {s.known && <p className="text-sm text-muted">{t(`source.${s.key as 'verified'}.desc`)}</p>}
        </div>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-foreground-secondary">
          <span>{t('sourceDocs', { count: s.docs })}</span>
          <span aria-hidden className="text-border-strong">
            ·
          </span>
          <span>{t('sourceChunks', { count: s.chunks })}</span>
        </p>
        {s.searchablePct !== null && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-foreground-secondary">{t('sourceSearchable', { pct: s.searchablePct })}</span>
            <span
              role="progressbar"
              aria-label={t('searchable')}
              aria-valuenow={s.searchablePct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 overflow-hidden rounded-full bg-subtle"
            >
              <span
                className={cn('block h-full rounded-full', s.searchablePct === 100 ? 'bg-success' : 'bg-primary')}
                style={{ width: `${s.searchablePct}%` }}
              />
            </span>
          </div>
        )}
        <p className="text-xs text-muted">{s.lastUpdated ? t('updated', { when: when(s.lastUpdated) }) : t('neverUpdated')}</p>
        {s.lastRun ? (
          s.lastRun.ok ? (
            <p className="flex items-start gap-1.5 text-sm text-foreground-secondary">
              <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              {t('lastRunOk', { when: when(s.lastRun.at), added: s.lastRun.added, updated: s.lastRun.updated })}
            </p>
          ) : (
            <Alert variant="warning" role="note" title={t('lastRunFailed', { when: when(s.lastRun.at) })}>
              <p>{t(`problem.${s.lastRun.problem ?? 'unknown'}`)}</p>
              {s.lastRun.error && (
                <details className="mt-2">
                  <summary className="min-h-11 cursor-pointer content-center text-xs font-medium">{t('details')}</summary>
                  <code dir="ltr" className="block whitespace-pre-wrap break-all rounded-md bg-surface p-2 text-xs text-muted">
                    {s.lastRun.error.slice(0, 400)}
                  </code>
                </details>
              )}
            </Alert>
          )
        ) : s.key === 'verified' ? null : (
          <p className="text-xs text-muted">{isEventOnlySource(s.key) ? t('noRuns') : t('notRunYet')}</p>
        )}
      </Card>
    </li>
  )

  return (
    <Page title={t('title')} description={t('intro')}>
      {!data ? (
        <Alert variant="error">{t('loadFailed')}</Alert>
      ) : data.totals.docs === 0 ? (
        <EmptyState icon={<BookOpen />} title={t('empty')} titleAs="h2" description={t('emptyHint')} />
      ) : (
        <>
          <section aria-labelledby="library-search" className="flex flex-col gap-3">
            <h2 id="library-search" className="text-lg font-semibold tracking-[-0.01em] text-foreground">
              {tLib('heading')}
            </h2>
            <LibrarySearch locale={locale} params={library} facets={facets} />
            {results === 'failed' ? (
              <Alert variant="error">{tLib('loadFailed')}</Alert>
            ) : results ? (
              <LibraryResults locale={locale} params={library} page={results} sourceNames={sourceNames} thumbs={thumbs} />
            ) : null}
          </section>

          <h2 className="border-t border-border pt-6 text-lg font-semibold tracking-[-0.01em] text-foreground">{tLib('overviewHeading')}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi icon={<FileText />} label={t('docs')} value={num(data.totals.docs)} hint={t('docsHint', { chunks: data.totals.chunks })} />
            <Kpi
              icon={<Search />}
              label={t('searchable')}
              value={data.totals.searchablePct === null ? '—' : `${data.totals.searchablePct}%`}
              hint={data.totals.searchablePct === null ? t('searchableNone') : data.totals.searchablePct < 100 ? t('searchableHint') : undefined}
            />
            <Kpi
              icon={<ShieldCheck />}
              label={t('fixes')}
              value={num(data.verifiedFixes)}
              hint={
                <>
                  <span className="block">{t('fixesHint')}</span>
                  {data.openIssues > 0 && <span className="block">{t('unresolvedCount', { count: num(data.openIssues) })}</span>}
                </>
              }
            />
          </div>

          {data.verifiedFixes === 0 && (
            <Alert variant="info" title={t('noFixesTitle')}>
              <p>{t('noFixesBody')}</p>
            </Alert>
          )}

          <section aria-labelledby="knowledge-sources" className="flex flex-col gap-3">
            <h2 id="knowledge-sources" className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] text-foreground">
              {t('sourcesHeading')}
              {data.sources.some((s) => s.lastRun && !s.lastRun.ok) && <CircleAlert aria-hidden className="size-[18px] text-warning" />}
            </h2>
            <ul className="grid gap-3 md:grid-cols-2">{data.sources.map(sourceCard)}</ul>
          </section>
        </>
      )}
    </Page>
  )
}
