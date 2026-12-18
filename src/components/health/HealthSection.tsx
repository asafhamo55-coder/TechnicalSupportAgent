import type { ReactNode } from 'react'
import { Activity, BookOpen, CalendarClock, Database, Plug, Tag } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import { CopyButton } from '@/components/common/CopyButton'
import { Alert } from '@/ui/components/Alert'
import { StatusPill, type StatusTone } from '@/ui/components/Badge'
import { Card } from '@/ui/components/Card'
import { KeyValue, KeyValueList } from '@/ui/components/KeyValue'
import { formatReleaseDate, releaseInfo } from '@/lib/release'
import type { HealthData } from '@/lib/health/load'
import {
  connectorStatus,
  jobsStatus,
  keepaliveStatus,
  knowledgeStatus,
  worst,
  type EnvFlags,
  type Level,
} from '@/lib/health/status'

const TONE: Record<Level, StatusTone> = { green: 'success', amber: 'warning', red: 'danger' }

/** Loading knowledge from the Mac, in the order the README gives. */
const MAC_COMMANDS = ['pnpm seed:knowledge', 'pnpm seed:guides', 'pnpm seed:community', 'pnpm embed:pending']

export type HealthSectionProps = {
  locale: 'he' | 'en'
  data: HealthData
  env: EnvFlags
  /**
   * The full connector URL. Pass it ONLY after checking the signed-in user is the allowed user:
   * it carries the connector's secret. Without it, only the masked form or nothing is shown.
   */
  connectorUrl: { full: string; masked: string } | null
  now?: Date
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="list-decimal space-y-1 ps-5 text-sm text-foreground-secondary marker:text-muted">
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  )
}

function Block({
  icon,
  title,
  help,
  level,
  levelLabel,
  children,
}: {
  icon: ReactNode
  title: string
  help?: string
  level: Level
  levelLabel: string
  children: ReactNode
}) {
  return (
    <li>
      <Card className="flex flex-col gap-3 p-4 sm:p-5" data-health-level={level}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2">
            <span aria-hidden className="mt-0.5 text-primary [&_svg]:size-5">
              {icon}
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground">{title}</h3>
              {help && <p className="text-sm text-muted">{help}</p>}
            </div>
          </div>
          <StatusPill tone={TONE[level]} label={levelLabel} size="md" />
        </div>
        <div className="flex flex-col gap-3 text-sm text-foreground">{children}</div>
      </Card>
    </li>
  )
}

export async function HealthSection({ locale, data, env, connectorUrl, now = new Date() }: HealthSectionProps) {
  const t = await getTranslations({ locale, namespace: 'health' })
  const tk = await getTranslations({ locale, namespace: 'knowledge' })
  const format = await getFormatter({ locale })
  const when = (iso: string) => format.relativeTime(new Date(iso), now)
  const nowMs = now.getTime()

  const k = data.knowledge
  const failedSources = k ? k.sources.filter((s) => s.lastRun && !s.lastRun.ok).length : 0
  const connector = connectorStatus({ secretConfigured: env.mcpSecretConfigured, lastUsedAt: data.connector.lastAt }, nowMs)
  const knowledge = k
    ? knowledgeStatus({ docs: k.totals.docs, chunks: k.totals.chunks, embedded: k.totals.embedded, failedSources })
    : { level: 'amber' as Level, reason: 'unavailable' as const }
  const jobs = jobsStatus({ inngestConfigured: env.inngestConfigured, lastRunAt: data.lastRunAt }, nowMs)
  const keepalive = keepaliveStatus({ cronSecretConfigured: env.cronSecretConfigured, lastAt: data.keepaliveLastAt }, nowMs)
  const overall = worst([connector.level, knowledge.level, jobs.level, keepalive.level])
  const level = (l: Level) => t(`level.${l}`)

  const connectorSteps = [t('connector.steps.s1'), t('connector.steps.s2'), t('connector.steps.s3'), t('connector.steps.s4'), t('connector.steps.s5')]
  const release = releaseInfo()

  return (
    <section aria-labelledby="health-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="health-title" className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Activity aria-hidden className="size-5 text-primary" />
            {t('title')}
          </h2>
          <p className="text-sm text-muted">{t('intro')}</p>
        </div>
        <StatusPill tone={TONE[overall]} label={t(`overall.${overall}`)} size="md" />
      </div>

      {data.partial && <Alert variant="warning">{t('partial')}</Alert>}

      <ul className="flex flex-col gap-3">
        {/* 1. Claude connector */}
        <Block icon={<Plug />} title={t('connector.title')} help={t('connector.help')} level={connector.level} levelLabel={level(connector.level)}>
          {connector.reason === 'noSecret' ? (
            <p>{t('connector.noSecret')}</p>
          ) : (
            <>
              {data.connector.lastAt ? (
                <p>
                  {t('connector.lastUsed', { when: when(data.connector.lastAt) })}
                  {data.connector.tool && (
                    <span className="text-muted">
                      {' · '}
                      {t('connector.lastTool', { tool: data.connector.tool })}
                    </span>
                  )}
                </p>
              ) : null}
              {connector.reason !== 'ok' && (
                <>
                  <p className="font-medium">{connector.reason === 'never' ? t('connector.never') : t('connector.idle')}</p>
                  <Steps items={connectorSteps} />
                </>
              )}
              {connectorUrl && (
                <div className="flex flex-col gap-1.5 rounded-md border border-border bg-subtle p-3">
                  <span className="text-xs font-medium text-muted">{t('connector.urlLabel')}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <code dir="ltr" className="min-w-0 break-all text-xs text-foreground">
                      {connectorUrl.masked}
                    </code>
                    <CopyButton text={connectorUrl.full} label={t('connector.copyUrl')} variant="secondary" />
                  </div>
                  <p className="text-xs text-muted">{t('connector.urlNote')}</p>
                </div>
              )}
            </>
          )}
        </Block>

        {/* 2. Knowledge */}
        <Block icon={<BookOpen />} title={t('knowledge.title')} help={t('knowledge.help')} level={knowledge.level} levelLabel={level(knowledge.level)}>
          {!k ? (
            <p>{t('knowledge.unavailable')}</p>
          ) : (
            <>
              <p>
                {t('knowledge.docs', { n: k.totals.docs })}
                {k.totals.searchablePct !== null && ` · ${t('knowledge.searchable', { pct: k.totals.searchablePct })}`}
                {` · ${t('knowledge.pending', { n: Math.max(0, k.totals.chunks - k.totals.embedded) })}`}
              </p>
              {knowledge.reason === 'ok' && <p className="text-muted">{t('knowledge.ok')}</p>}
              {knowledge.reason === 'empty' && <p>{t('knowledge.empty')}</p>}
              {knowledge.reason === 'failed' && <p>{t('knowledge.failed', { n: failedSources })}</p>}
              {(knowledge.reason === 'pending' || (knowledge.reason === 'failed' && k.totals.embedded < k.totals.chunks)) && (
                <p>{t('knowledge.pendingHelp')}</p>
              )}
              {k.sources.length > 0 && (
                <div>
                  <h4 className="mb-1 text-xs font-medium text-muted">{t('knowledge.bySource')}</h4>
                  <ul className="flex flex-col gap-1">
                    {k.sources.map((s) => {
                      const ok = data.lastOkBySource[s.key]
                      return (
                        <li key={s.key} className="flex flex-wrap gap-x-2 text-foreground-secondary">
                          <span className="font-medium text-foreground">{s.known ? tk(`source.${s.key as 'verified'}.name`) : s.name}</span>
                          <span>{t('knowledge.docs', { n: s.docs })}</span>
                          {s.searchablePct !== null && <span>· {t('knowledge.searchable', { pct: s.searchablePct })}</span>}
                          <span className="text-muted">· {ok ? t('knowledge.lastOk', { when: when(ok) }) : t('knowledge.neverOk')}</span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </Block>

        {/* 3. Background jobs */}
        <Block icon={<CalendarClock />} title={t('jobs.title')} help={t('jobs.help')} level={jobs.level} levelLabel={level(jobs.level)}>
          <p>{env.inngestConfigured ? t('jobs.connected') : t('jobs.notConnected')}</p>
          <p className="text-foreground-secondary">{data.lastRunAt ? t('jobs.lastRun', { when: when(data.lastRunAt) }) : t('jobs.noRuns')}</p>
          {jobs.reason === 'stale' && <p>{t('jobs.stale')}</p>}
          {!env.inngestConfigured && (
            <>
              <div className="flex flex-col gap-1.5">
                <h4 className="font-medium">{t('jobs.connect.title')}</h4>
                <Steps items={[t('jobs.connect.s1'), t('jobs.connect.s2'), t('jobs.connect.s3'), t('jobs.connect.s4'), t('jobs.connect.s5')]} />
              </div>
              <div className="flex flex-col gap-1.5">
                <h4 className="font-medium">{t('jobs.mac.title')}</h4>
                <p className="text-foreground-secondary">{t('jobs.mac.intro')}</p>
                <ol className="flex flex-col gap-1">
                  {MAC_COMMANDS.map((c) => (
                    <li key={c} className="flex items-center gap-2">
                      <code dir="ltr" className="rounded bg-subtle px-1.5 py-0.5 text-xs">
                        {c}
                      </code>
                      <CopyButton text={c} iconOnly />
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-muted">{t('jobs.mac.note')}</p>
              </div>
            </>
          )}
        </Block>

        {/* 4. Database keep-alive */}
        <Block icon={<Database />} title={t('keepalive.title')} help={t('keepalive.help')} level={keepalive.level} levelLabel={level(keepalive.level)}>
          <p>{env.cronSecretConfigured ? t('keepalive.secretSet') : t('keepalive.noSecret')}</p>
          {env.cronSecretConfigured && (
            <p className="text-foreground-secondary">
              {data.keepaliveLastAt ? t('keepalive.last', { when: when(data.keepaliveLastAt) }) : t('keepalive.never')}
            </p>
          )}
          {keepalive.reason === 'late' && <p>{t('keepalive.late')}</p>}
          {keepalive.reason === 'stale' && <p>{t('keepalive.stale')}</p>}
          {keepalive.reason === 'noSecret' && <Steps items={[t('keepalive.fix.s1'), t('keepalive.fix.s2'), t('keepalive.fix.s4')]} />}
          {(keepalive.reason === 'late' || keepalive.reason === 'stale') && <Steps items={[t('keepalive.fix.s3'), t('keepalive.fix.s4')]} />}
        </Block>
      </ul>

      {/* 5. Release */}
      <Card className="p-4 sm:p-5">
        <h3 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
          <Tag aria-hidden className="size-5 text-primary" />
          {t('release.title')}
        </h3>
        <KeyValueList className="sm:grid-cols-3">
          <KeyValue label={t('release.version')} value={<bdi>{release.version}</bdi>} />
          <KeyValue label={t('release.date')} value={release.releasedAt ? formatReleaseDate(release.releasedAt, locale) : t('release.unknown')} />
          <KeyValue label={t('release.commit')} value={release.commit ? <code dir="ltr">{release.commit}</code> : t('release.unknown')} />
        </KeyValueList>
      </Card>
    </section>
  )
}

