import { setRequestLocale, getTranslations } from 'next-intl/server'

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('nav')
  return <main className="mx-auto max-w-3xl p-4">{t('newTicket')}</main>
}
