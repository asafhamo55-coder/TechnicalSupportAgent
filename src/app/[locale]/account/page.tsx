import { getTranslations, setRequestLocale } from 'next-intl/server'
import { KeyRound } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/components/Card'
import { Page } from '@/ui/components/Page'
import { SetPasswordForm } from './SetPasswordForm'

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('account')
  return (
    <Page width="narrow" title={t('title')} className="max-w-xl">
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
    </Page>
  )
}
