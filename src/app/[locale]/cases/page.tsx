import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { listCases } from '@/lib/cases/repo'
import { TAXONOMY, isTaxonomyKey } from '@/lib/ai/schemas'
import { CaseStatus } from '@/components/case/CaseStatus'
import { EmptyState } from '@/ui/components/EmptyState'
import { Input } from '@/ui/components/Input'
import { Button } from '@/ui/components/Button'

export const dynamic = 'force-dynamic'

const STATUSES = ['open', 'resolved', 'unresolved'] as const
const select = 'min-h-11 min-w-0 max-w-full flex-1 basis-40 rounded-md border border-border-strong bg-surface px-3 text-base'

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
  const rows = await listCases({ db, ownerId: '' }, { status, category, query: sp.q?.slice(0, 100) })

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t('cases.heading')}</h1>
        <Button asChild size="md">
          <a href={`/${locale}`}>{t('nav.newTicket')}</a>
        </Button>
      </div>
      <form className="flex flex-wrap gap-2" role="search">
        <Input name="q" defaultValue={sp.q ?? ''} placeholder={t('cases.search')} aria-label={t('cases.search')} className="min-w-0 flex-1 basis-48" />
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
        <Button type="submit" variant="outline">
          {t('cases.filter')}
        </Button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title={t('cases.empty')} description={t('cases.emptyHint')} />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {rows.map((c) => (
            <li key={c.id}>
              <a href={`/${locale}/cases/${c.id}`} className="flex min-h-11 flex-col gap-1 p-4 hover:bg-subtle">
                <span className="line-clamp-2 font-medium text-foreground">{c.title ?? c.body.slice(0, 120)}</span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <CaseStatus status={c.status} />
                  {c.category && isTaxonomyKey(c.category) && <span>{t(`taxonomy.${c.category}`)}</span>}
                  {c.label && <span>· {c.label}</span>}
                  <span>· {format.dateTime(new Date(c.created_at), { dateStyle: 'medium' })}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
