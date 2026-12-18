import { ChevronRight, FilePlus2, Inbox, Search } from 'lucide-react'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { listCases } from '@/lib/cases/repo'
import { TAXONOMY, isTaxonomyKey } from '@/lib/ai/schemas'
import { CaseStatus } from '@/components/case/CaseStatus'
import { EmptyState } from '@/ui/components/EmptyState'
import { Input } from '@/ui/components/Input'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Page } from '@/ui/components/Page'

export const dynamic = 'force-dynamic'

const STATUSES = ['open', 'resolved', 'unresolved'] as const
const select =
  'min-h-11 w-full min-w-0 rounded-lg border border-input bg-surface px-3 text-base text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-48 sm:text-sm'

export default async function CasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ status?: string; category?: string; q?: string }>
}) {
  const { locale } = await params
  const sp = await searchParams
  setRequestLocale(locale)
  const t = await getTranslations()
  const format = await getFormatter()
  const db = await createServerClient()
  const status = STATUSES.find((s) => s === sp.status)
  const category = sp.category && isTaxonomyKey(sp.category) ? sp.category : undefined
  const query = sp.q?.slice(0, 100)
  const rows = await listCases({ db, ownerId: '' }, { status, category, query })
  const filtered = Boolean(status || category || query)

  return (
    <Page
      title={t('cases.heading')}
      description={t('cases.intro')}
      actions={
        <Button asChild size="lg">
          <a href={`/${locale}/cases/new`}>
            <FilePlus2 aria-hidden />
            {t('nav.newTicket')}
          </a>
        </Button>
      }
    >
      <Card>
        <form className="flex flex-col gap-2 p-3 sm:flex-row sm:flex-wrap sm:items-center" role="search">
          <Input
            name="q"
            type="search"
            defaultValue={sp.q ?? ''}
            placeholder={t('cases.search')}
            aria-label={t('cases.search')}
            prefix={<Search aria-hidden />}
            className="min-h-11 min-w-0 flex-1 sm:basis-56"
          />
          <select name="status" defaultValue={status ?? ''} className={select} aria-label={t('cases.allStatuses')}>
            <option value="">{t('cases.allStatuses')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`caseView.status.${s}`)}
              </option>
            ))}
          </select>
          <select name="category" defaultValue={category ?? ''} className={select} aria-label={t('cases.allCategories')}>
            <option value="">{t('cases.allCategories')}</option>
            {TAXONOMY.map((k) => (
              <option key={k} value={k}>
                {t(`taxonomy.${k}`)}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <Button type="submit" variant="secondary" size="lg" className="flex-1 sm:flex-none">
              {t('cases.filter')}
            </Button>
            {filtered && (
              <Button asChild variant="ghost" size="lg">
                <a href={`/${locale}/cases`}>{t('cases.reset')}</a>
              </Button>
            )}
          </div>
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox />}
          title={t('cases.empty')}
          titleAs="h2"
          description={t('cases.emptyHint')}
          action={
            filtered ? (
              <Button asChild variant="secondary" size="lg">
                <a href={`/${locale}/cases`}>{t('cases.reset')}</a>
              </Button>
            ) : (
              <Button asChild size="lg">
                <a href={`/${locale}/cases/new`}>
                  <FilePlus2 aria-hidden />
                  {t('nav.newTicket')}
                </a>
              </Button>
            )
          }
        />
      ) : (
        <section className="flex flex-col gap-2">
          <p className="text-sm text-muted">{t('cases.count', { count: rows.length })}</p>
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {rows.map((c) => (
              <li key={c.id}>
                <a
                  href={`/${locale}/cases/${c.id}`}
                  className="group flex min-h-11 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-subtle/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="line-clamp-2 font-medium text-foreground">{c.title ?? c.body.slice(0, 120)}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      <CaseStatus status={c.status} />
                      {c.category && isTaxonomyKey(c.category) && <span>{t(`taxonomy.${c.category}`)}</span>}
                      {c.label && <span>· {c.label}</span>}
                      <span>
                        · <time dateTime={c.created_at}>{format.dateTime(new Date(c.created_at), { dateStyle: 'medium' })}</time>
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden
                    className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                  />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  )
}
