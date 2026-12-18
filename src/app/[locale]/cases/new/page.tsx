import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Page } from '@/ui/components/Page'
import { NewTicketForm } from '@/components/case/NewTicketForm'

export default async function NewTicketPage({ params }: { params: Promise<{ locale: 'he' | 'en' }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('newTicket')
  return (
    <Page width="wide" title={t('heading')} description={t('intro')}>
      <NewTicketForm locale={locale} aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)} />
    </Page>
  )
}
