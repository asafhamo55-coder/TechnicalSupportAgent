import { getTranslations, setRequestLocale } from 'next-intl/server'
import { KeyRound } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/components/Card'
import { Page } from '@/ui/components/Page'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { appUrl } from '@/lib/mcp/deps'
import { loadHealth } from '@/lib/health/load'
import { connectorUrlFor, envFlags } from '@/lib/health/status'
import { HealthSection } from '@/components/health/HealthSection'
import { SetPasswordForm } from './SetPasswordForm'

export const dynamic = 'force-dynamic'

export default async function AccountPage({ params }: { params: Promise<{ locale: 'he' | 'en' }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('account')

  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  // The middleware already gates this page; checked again because the connector URL carries a secret.
  const allowed = Boolean(user) && isAllowedEmail(user?.email)
  const health = allowed ? await loadHealth(db) : null

  return (
    <Page width="narrow" title={t('title')}>
      <Card>
        <CardHeader>
          <CardTitle as="h2" className="flex items-center gap-2">
            <KeyRound aria-hidden className="size-5 text-primary" />
            {t('save')}
          </CardTitle>
          <p className="text-sm text-muted">{t('intro')}</p>
        </CardHeader>
        <CardContent>
          <SetPasswordForm />
        </CardContent>
      </Card>
      {health && (
        <HealthSection
          locale={locale}
          data={health}
          env={envFlags()}
          connectorUrl={connectorUrlFor(appUrl(), process.env.MCP_SECRET)}
        />
      )}
    </Page>
  )
}
