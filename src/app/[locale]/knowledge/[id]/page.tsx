import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, FolderOpen, ImageIcon, ListTree } from 'lucide-react'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { parseArticle, placeImages, tableOfContents, TOC_MIN_ENTRIES } from '@/lib/knowledge/article'
import { loadItemImages } from '@/lib/knowledge/images'
import { loadArticle } from '@/lib/knowledge/library-load'
import type { KnowledgeImageView } from '@/lib/knowledge/image-view'
import { ArticleBody } from '@/components/knowledge/ArticleBody'
import { ScreenshotFigure } from '@/components/knowledge/ScreenshotFigure'
import { SourceBadge, TrustBadge } from '@/components/knowledge/badges'
import { BidiText } from '@/components/common/BidiText'
import { buttonVariants } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Page } from '@/ui/components/Page'
import { cn } from '@/ui/lib/cn'

export const dynamic = 'force-dynamic'

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
const TIME_ZONE = 'Asia/Jerusalem'

/** One knowledge item, readable: text, contents for long items, and its screenshots where they belong. */
export default async function KnowledgeItemPage({ params }: { params: Promise<{ locale: 'he' | 'en'; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const t = await getTranslations('library')
  const format = await getFormatter()
  const db = await createServerClient()
  // A malformed id would make Postgres throw (invalid uuid): treat it as missing.
  const item = isUuid(id) ? await loadArticle(db, id) : null
  if (!item) notFound()

  const [images, source] = await Promise.all([
    loadItemImages(db, item.id).catch((err): KnowledgeImageView[] => {
      console.warn('knowledge item: screenshots failed', err)
      return []
    }),
    db.from('sources').select('name').eq('key', item.source_key).maybeSingle(),
  ])

  let blocks = parseArticle(item.body)
  // SOP sections start with their own name, which the title already carries.
  const lead = blocks[0]
  if (lead?.kind === 'heading' && lead.level === 1 && item.title.includes(lead.text)) blocks = blocks.slice(1)
  const toc = tableOfContents(blocks)
  const placed = placeImages(blocks, images.filter((i) => i.url))
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: TIME_ZONE })
  const dir = item.language === 'he' ? 'rtl' : 'ltr'

  const meta = [
    t(`docType.${item.doc_type}`),
    item.category,
    item.language !== locale ? t(`languageName.${item.language}`) : null,
    item.priority_versions?.[0] ? t('article.version', { version: item.priority_versions[0] }) : null,
    item.published_at ? t('article.published', { date: date(item.published_at) }) : null,
    item.updated_at && item.updated_at !== item.published_at ? t('article.updated', { date: date(item.updated_at) }) : null,
  ].filter((x): x is string => Boolean(x))

  const hasContents = toc.length >= TOC_MIN_ENTRIES
  const contents = (key: string) =>
    hasContents ? (
      <nav aria-labelledby={`article-contents-${key}`} className="flex flex-col gap-1">
        <h2 id={`article-contents-${key}`} className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <ListTree aria-hidden className="size-4" />
          {t('article.contents')}
        </h2>
        <ol dir={dir} lang={item.language} className="flex flex-col">
          {toc.map((e) => (
            <li key={e.id}>
              <a
                href={`#${e.id}`}
                className={cn(
                  'flex min-h-11 items-center rounded-md px-2 text-sm text-foreground-secondary hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-9',
                  e.level >= 3 && 'ps-5',
                )}
              >
                <span className="line-clamp-2 [overflow-wrap:anywhere]">
                  <BidiText text={e.text} />
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    ) : null

  return (
    <Page
      width={hasContents ? 'default' : 'narrow'}
      header={
        <header className="flex flex-col gap-3">
          <a
            href={`/${locale}/knowledge`}
            className="-ms-2 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t('article.back')}
          </a>
          <h1 dir={dir} lang={item.language} className="text-2xl font-semibold leading-tight tracking-[-0.015em] text-foreground [overflow-wrap:anywhere] sm:text-3xl">
            <BidiText text={item.title} />
          </h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <TrustBadge tier={item.trust_tier} sourceKey={item.source_key} />
            <SourceBadge sourceKey={item.source_key} name={(source.data?.name as string | undefined) ?? undefined} />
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
            {images.length > 0 ? (
              <span className="flex items-center gap-2">
                <span aria-hidden className="text-border-strong">
                  ·
                </span>
                <ImageIcon aria-hidden className="size-4" />
                {t('article.screenshotCount', { count: images.length })}
              </span>
            ) : null}
          </p>
          {item.source_url || (item.doc_type === 'verified_fix' && item.case_id) ? (
            <div className="flex flex-wrap gap-2">
              {item.source_url ? (
                <a href={item.source_url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                  <ExternalLink aria-hidden />
                  {t('article.openSource')}
                  <span className="sr-only">{t('article.opensInNewTab')}</span>
                </a>
              ) : null}
              {item.doc_type === 'verified_fix' && item.case_id ? (
                <a href={`/${locale}/cases/${item.case_id}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                  <FolderOpen aria-hidden />
                  {t('article.openCase')}
                </a>
              ) : null}
            </div>
          ) : null}
        </header>
      }
    >
      <div className={cn('grid gap-6', hasContents && 'lg:grid-cols-[minmax(0,1fr)_15rem]')}>
        {hasContents ? (
          <details className="rounded-xl border border-border bg-surface lg:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-foreground-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {t('article.contents')}
            </summary>
            <div className="px-2 pb-2">{contents('phone')}</div>
          </details>
        ) : null}
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="p-4 sm:p-6">
            <article dir={dir} lang={item.language}>
              <ArticleBody blocks={placed.blocks} />
            </article>
          </Card>
          {placed.rest.length > 0 ? (
            <section aria-labelledby="more-screenshots" className="flex flex-col gap-3">
              <h2 id="more-screenshots" className="text-lg font-semibold tracking-[-0.01em] text-foreground">
                {t('article.moreScreenshots')}
              </h2>
              <div dir={dir} lang={item.language} className="grid gap-4 sm:grid-cols-2">
                {placed.rest.map((img) => (
                  <ScreenshotFigure key={img.ord} image={img} label={t('article.screenshot', { n: img.ord + 1 })} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
        {hasContents ? <aside className="hidden lg:sticky lg:top-below-header lg:block lg:max-h-below-header lg:self-start lg:overflow-y-auto">{contents('side')}</aside> : null}
      </div>
    </Page>
  )
}
