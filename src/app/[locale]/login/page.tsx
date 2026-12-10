import { getTranslations, setRequestLocale } from 'next-intl/server'
import { LoginForm } from './LoginForm'

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { locale } = await params
  const { error } = await searchParams
  setRequestLocale(locale)
  const t = await getTranslations('login')
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <LoginForm locale={locale} denied={error === 'denied'} />
    </main>
  )
}
