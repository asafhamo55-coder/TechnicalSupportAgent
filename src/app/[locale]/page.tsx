import { getTranslations, setRequestLocale } from 'next-intl/server'
import { NewTicketForm } from '@/components/case/NewTicketForm'

export default async function NewTicketPage({ params }: { params: Promise<{ locale: 'he' | 'en' }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('newTicket')
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">{t('heading')}</h1>
      <NewTicketForm locale={locale} />
    </main>
  )
}
