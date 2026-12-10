import { Suspense } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Heebo, Inter } from 'next/font/google'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { dirFor } from '@/i18n/dir'
import { LocaleToggle } from '@/components/LocaleToggle'
import '../globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const heebo = Heebo({ subsets: ['hebrew', 'latin'], variable: '--font-heebo', display: 'swap' })

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'app' })
  return { title: t('name'), description: t('tagline') }
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  const t = await getTranslations('app')
  const nav = await getTranslations("nav")
  return (
    <html lang={locale} dir={dirFor(locale)} className={`${inter.variable} ${heebo.variable}`}>
      <body className="min-h-dvh" style={{ fontFamily: 'var(--font-inter), var(--font-heebo), system-ui, sans-serif' }}>
        <NextIntlClientProvider>
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4">
            <a href={`/${locale}`} className="flex items-center gap-2 text-base font-semibold text-foreground">
              <span aria-hidden className="inline-block size-2.5 rounded-sm bg-teal-brand" />
              {t('name')}
            </a>
            <nav className="flex items-center gap-1">
              <a href={`/${locale}/cases`} className="inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-foreground-secondary hover:text-foreground">
                {nav("cases")}
              </a>
              <a href={`/${locale}/account`} className="inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-foreground-secondary hover:text-foreground">
                {nav("account")}
              </a>
              <Suspense>
                <LocaleToggle />
              </Suspense>
            </nav>
          </header>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
