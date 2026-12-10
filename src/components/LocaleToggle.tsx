'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { swapLocale, type Locale } from '@/i18n/dir'
import { cn } from '@/ui/lib/cn'

const OPTIONS: { locale: Locale; label: string }[] = [
  { locale: 'he', label: 'עב' },
  { locale: 'en', label: 'EN' },
]

export function LocaleToggle() {
  const current = useLocale() as Locale
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const t = useTranslations('locale')
  return (
    <nav aria-label={t('switchTo')} className="inline-flex rounded-md border border-border p-0.5" dir="ltr">
      {OPTIONS.map(({ locale, label }) => (
        <a
          key={locale}
          href={swapLocale(pathname, search ? `?${search}` : '', locale)}
          hrefLang={locale}
          aria-current={locale === current ? 'true' : undefined}
          className={cn(
            'inline-flex min-h-11 min-w-11 items-center justify-center rounded px-3 text-sm font-medium',
            locale === current ? 'bg-primary text-primary-fg' : 'text-muted hover:text-foreground',
          )}
        >
          {label}
        </a>
      ))}
    </nav>
  )
}
