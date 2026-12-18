import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Heebo, Inter } from 'next/font/google'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { dirFor } from '@/i18n/dir'
import { AppHeader } from '@/components/shell/AppHeader'
import { ReleaseFooter } from '@/components/shell/ReleaseFooter'
import { CommandCenter } from '@/components/shell/CommandCenter'
import { MotionProvider } from '@/components/shell/MotionProvider'
import { THEME_INIT_SCRIPT } from '@/ui/lib/theme-script'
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
  return (
    // suppressHydrationWarning: THEME_INIT_SCRIPT adds the `dark` class before React hydrates.
    <html
      lang={locale}
      dir={dirFor(locale)}
      // Scrolling a control into view (focus, find, anchors) stops above the phone tab bar.
      className={`${inter.variable} ${heebo.variable} scroll-pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:scroll-pb-0`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        className="min-h-dvh bg-background text-foreground antialiased"
        style={{ fontFamily: 'var(--font-inter), var(--font-heebo), system-ui, sans-serif' }}
      >
        <NextIntlClientProvider>
          <MotionProvider>
            <AppHeader locale={locale} />
            <main id="main" tabIndex={-1} className="px-4 pb-4 pt-6 focus:outline-none sm:px-6 md:pb-8 md:pt-8 lg:px-8">
              {children}
            </main>
            <ReleaseFooter locale={locale as 'he' | 'en'} />
            <CommandCenter locale={locale} />
          </MotionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
