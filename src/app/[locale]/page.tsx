import { BookOpen, ChevronRight, CircleCheckBig, ExternalLink, FilePlus2, Hourglass, ListTodo, PartyPopper, Sparkles } from 'lucide-react'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { createServerClient } from '@/lib/supabase/server'
import { loadHome, type HomeData } from '@/lib/home/load'
import type { DashItem, NextStep } from '@/lib/home/dashboard'
import { claudeUrl } from '@/lib/cases/claude-link'
import { OpenInClaudeLink } from '@/components/case/OpenInClaudeLink'
import { CaseStatus } from '@/components/case/CaseStatus'
import { HowItWorks } from '@/components/home/HowItWorks'
import { Alert } from '@/ui/components/Alert'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { EmptyState } from '@/ui/components/EmptyState'
import { Page } from '@/ui/components/Page'
import { cn } from '@/ui/lib/cn'
import { BidiText } from '@/components/common/BidiText'

export const dynamic = 'force-dynamic'

const STEP_ICON: Record<NextStep, typeof Sparkles> = {
  analyze: Sparkles,
  try: ListTodo,
  continue: ListTodo,
  save: CircleCheckBig,
}

export default async function HomePage({ params }: { params: Promise<{ locale: 'he' | 'en' }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('home')
  const format = await getFormatter()
  const now = new Date()
  const when = (iso: string) => format.relativeTime(new Date(iso), now)

  let data: HomeData | null = null
  try {
    data = await loadHome(await createServerClient())
  } catch (err) {
    console.error('home: load failed', err)
  }

  const caseHref = (id: string) => `/${locale}/cases/${id}`

  const row = (item: DashItem, extra?: React.ReactNode) => {
    const Icon = STEP_ICON[item.nextStep]
    return (
      <li key={item.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:px-5">
        <a
          href={caseHref(item.id)}
          className="group -m-1 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="line-clamp-2 font-medium text-foreground group-hover:underline">{item.title}</span>
            <span
              className={cn(
                'flex items-start gap-1.5 text-sm',
                item.nextStep === 'save' ? 'font-medium text-success' : 'text-foreground-secondary',
              )}
            >
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t(`next.${item.nextStep}`, { count: item.tried })}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <CaseStatus status={item.status} />
              <time dateTime={item.lastActivity}>
                {item.nextStep === 'analyze' ? t('created', { when: when(item.createdAt) }) : t('lastActivity', { when: when(item.lastActivity) })}
              </time>
            </span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
          />
        </a>
        {extra}
      </li>
    )
  }

  const list = 'flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface'
  const sectionHeading = 'text-lg font-semibold tracking-[-0.01em] text-foreground'

  return (
    <Page
      header={
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-[-0.015em] text-foreground">{t('title')}</h1>
          <p className="text-sm text-muted">{t('intro')}</p>
        </div>
      }
    >
      <Card variant="elevated" className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="max-w-prose text-base text-foreground-secondary">{t('newTicketHint')}</p>
        <Button asChild size="lg" className="h-14 w-full shrink-0 px-7 text-lg sm:w-auto [&_svg]:size-5">
          <a href={`/${locale}/cases/new`}>
            <FilePlus2 aria-hidden />
            {t('newTicket')}
          </a>
        </Button>
      </Card>

      <HowItWorks />

      {!data ? (
        <Alert variant="error">{t('loadFailed')}</Alert>
      ) : (
        <>
          {data.readyToSave.length > 0 && (
            <Alert
              variant="success"
              role="status"
              title={t('saveNudgeTitle', { count: data.readyToSave.length })}
              actions={
                data.readyToSave.length === 1 ? (
                  <Button asChild size="lg">
                    <a href={`${caseHref(data.readyToSave[0].id)}?save=1`}>
                      <CircleCheckBig aria-hidden />
                      {t('saveFix')}
                    </a>
                  </Button>
                ) : undefined
              }
            >
              <p>{t('saveNudgeBody')}</p>
              {data.readyToSave.length > 1 && (
                <ul className="mt-2 flex flex-col gap-1">
                  {data.readyToSave.map((i) => (
                    <li key={i.id}>
                      <a href={`${caseHref(i.id)}?save=1`} className="inline-flex min-h-11 items-center">
                        {t('saveFix')}: {i.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Alert>
          )}

          {data.inProgress.length === 0 && data.waiting.length === 0 ? (
            <EmptyState
              icon={<PartyPopper />}
              title={t('allCaught')}
              titleAs="h2"
              description={t('allCaughtHint')}
            />
          ) : (
            <>
              {data.inProgress.length > 0 && (
                <section aria-labelledby="home-continue" className="flex flex-col gap-3">
                  <h2 id="home-continue" className={sectionHeading}>
                    {t('continueHeading')}
                  </h2>
                  <ul className={list}>{data.inProgress.slice(0, 8).map((i) => row(i))}</ul>
                </section>
              )}

              {data.waiting.length > 0 && (
                <section aria-labelledby="home-waiting" className="flex flex-col gap-3">
                  <div className="flex flex-col gap-0.5">
                    <h2 id="home-waiting" className={cn(sectionHeading, 'flex items-center gap-2')}>
                      <Hourglass aria-hidden className="size-[18px] text-muted" />
                      {t('waitingHeading')}
                    </h2>
                    <p className="text-sm text-muted">
                      <BidiText text={t('waitingHint')} />
                    </p>
                  </div>
                  <ul className={list}>
                    {data.waiting.slice(0, 8).map((i) =>
                      row(
                        i,
                        <Button asChild variant="secondary" className="w-full shrink-0 sm:w-auto">
                          <OpenInClaudeLink caseId={i.id} href={claudeUrl(i.id, locale)}>
                            <ExternalLink aria-hidden />
                            {t('openInClaude')}
                          </OpenInClaudeLink>
                        </Button>,
                      ),
                    )}
                  </ul>
                </section>
              )}

              <a href={`/${locale}/cases`} className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">
                {t('seeAll')}
                <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
              </a>
            </>
          )}

          <a
            href={`/${locale}/knowledge`}
            className="group flex min-h-11 items-center gap-3 rounded-xl border border-border bg-surface p-4 transition-colors hover:bg-subtle/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary">
              <BookOpen className="size-[18px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium text-foreground">{t('knowledgeLink')}</span>
              <span className="text-sm text-muted">{t('knowledgeLine', { docs: data.knowledgeDocs, fixes: data.verifiedFixes })}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted rtl:-scale-x-100" />
          </a>
        </>
      )}
    </Page>
  )
}
