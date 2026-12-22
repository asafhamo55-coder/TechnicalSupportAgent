import { notFound } from 'next/navigation'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { getCaseDetail } from '@/lib/cases/repo'
import { isTaxonomyKey } from '@/lib/ai/schemas'
import { loadThumbnails } from '@/lib/knowledge/images'
import { loadConnectorLastAt } from '@/lib/health/load'
import { claudeSetupReason } from '@/lib/health/claude-setup'
import { CaseScreen } from '@/components/case/CaseScreen'
import { CaseStatus } from '@/components/case/CaseStatus'

export const dynamic = 'force-dynamic'

const isCaseId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

export default async function CasePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>
  searchParams: Promise<{ save?: string }>
}) {
  const { locale, id } = await params
  const { save } = await searchParams
  setRequestLocale(locale)
  const t = await getTranslations()
  const format = await getFormatter()
  const db = await createServerClient()
  // A malformed id would make Postgres throw (invalid uuid): treat it as missing, like an unknown id.
  const detail = isCaseId(id) ? await getCaseDetail({ db, ownerId: '' }, id) : null
  if (!detail) notFound()
  // Cited items' first screenshots (signed for this user), shown in their chips and under fix steps.
  const thumbs = detail.sources.length ? await loadThumbnails(db, detail.sources.map((s) => s.itemId)) : null
  const sources = thumbs?.size ? detail.sources.map((s) => (thumbs.has(s.itemId) ? { ...s, images: thumbs.get(s.itemId) } : s)) : detail.sources

  // "Claude isn't connected" banner: only worth a heartbeat read while there is no diagnosis.
  const claudeSetup = detail.diagnosis
    ? null
    : claudeSetupReason(
        { hasDiagnosis: false, connectorLastAt: await loadConnectorLastAt(db), openedInClaudeAt: detail.opened_in_claude_at },
        Date.now(),
      )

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
      detail={{ ...detail, sources }}
      autoOpenSave={save === '1'}
      claudeSetup={claudeSetup}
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
