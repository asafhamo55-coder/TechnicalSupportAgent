import type { ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import en from '../../messages/en.json'
import he from '../../messages/he.json'

const MESSAGES = { en, he } as const

/** Test wrapper: NextIntlClientProvider with the real message files. */
export function Intl({ locale, children }: { locale: 'he' | 'en'; children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Asia/Jerusalem">
      {children}
    </NextIntlClientProvider>
  )
}
