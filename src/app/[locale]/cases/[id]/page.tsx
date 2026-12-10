import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { getCaseDetail } from '@/lib/cases/repo'
import { searchKnowledge } from '@/lib/knowledge/search'
import { CaseScreen } from '@/components/case/CaseScreen'
import { CaseStatus } from '@/components/case/CaseStatus'

export const dynamic = 'force-dynamic'

export default async function CasePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const t = await getTranslations('caseView')
  const db = await createServerClient()
  const detail = /^[0-9a-f-]{36}$/i.test(id) ? await getCaseDetail({ db, ownerId: '' }, id) : null
  if (!detail) notFound()
  const related = detail.diagnosis ? [] : await searchKnowledge(detail.body.slice(0, 2000), { k: 5 }).catch(() => [])
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <span dir="ltr">#{detail.id.slice(0, 8)}</span>
        <CaseStatus status={detail.status} />
        {detail.priority_version && <span dir="ltr">v{detail.priority_version}</span>}
        {detail.label && <span>· {detail.label}</span>}
      </div>
      <section aria-label={t('problem')} className="rounded-lg border border-border bg-surface p-4">
        <p className="line-clamp-6 whitespace-pre-wrap text-base">{detail.body}</p>
      </section>
      <CaseScreen detail={detail} related={related} />
    </main>
  )
}
