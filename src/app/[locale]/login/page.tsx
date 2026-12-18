import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Card } from '@/ui/components/Card'
import { BrandMark } from '@/components/shell/AppHeader'
import { safeNextPath } from '@/lib/auth/next-path'
import { LoginForm } from './LoginForm'

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const { locale } = await params
  const { error, next } = await searchParams
  setRequestLocale(locale)
  const t = await getTranslations()
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] w-full max-w-sm flex-col justify-center py-6">
      <Card className="flex flex-col gap-6 p-6 shadow-md sm:p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandMark className="size-11 rounded-xl [&>svg]:size-6" />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-[-0.015em] text-foreground">{t('login.title')}</h1>
            <p className="text-sm text-muted">{t('login.intro')}</p>
          </div>
        </div>
        <LoginForm locale={locale} denied={error === 'denied'} next={safeNextPath(next, `/${locale}`)} />
      </Card>
    </div>
  )
}
