import { getTranslations, setRequestLocale } from 'next-intl/server'
import { SetPasswordForm } from './SetPasswordForm'

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('account')
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-sm text-muted">{t('intro')}</p>
      <SetPasswordForm />
    </main>
  )
}
