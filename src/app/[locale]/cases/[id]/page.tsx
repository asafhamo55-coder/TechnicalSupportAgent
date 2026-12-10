import { notFound } from 'next/navigation'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { getCaseDetail } from '@/lib/cases/repo'
import { isTaxonomyKey } from '@/lib/ai/schemas'
import { CaseScreen } from '@/components/case/CaseScreen'
import { CaseStatus } from '@/components/case/CaseStatus'

export const dynamic = 'force-dynamic'

export default async function CasePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  setRequestLocale(locale)
  const t = await getTranslations()
  const format = await getFormatter()
  const db = await createServerClient()
  const detail = /^[0-9a-f-]{36}$/i.test(id) ? await getCaseDetail({ db, ownerId: '' }, id) : null
  if (!detail) notFound()

  const category = detail.category && isTaxonomyKey(detail.category) ? t(`taxonomy.${detail.category}`) : null
  const meta = [
    <span key="id" dir="ltr" className="num">
      #{detail.id.slice(0, 8)}
    </span>,
    detail.priority_version ? (
      <span key="v" dir="ltr" className="num">
        v{detail.priority_version}
      </span>
    ) : null,
    category ? <span key="c">{category}</span> : null,
    detail.label ? <span key="l">{detail.label}</span> : null,
    <time key="d" dateTime={detail.created_at}>
      {t('caseView.created', { date: format.dateTime(new Date(detail.created_at), { dateStyle: 'medium' }) })}
    </time>,
  ].filter(Boolean)

  return (
    <CaseScreen
      detail={detail}
      header={{
        title: detail.title ?? detail.body.split('\n')[0].slice(0, 90),
        meta: <CaseStatus status={detail.status} />,
        description: (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {meta.map((m, i) => (
              <span key={i} className="flex items-center gap-2">
                {i > 0 && (
                  <span aria-hidden className="text-border-strong">
                    ·
                  </span>
                )}
                {m}
              </span>
            ))}
          </span>
        ),
      }}
    />
  )
}
