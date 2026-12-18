'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import en from '../../messages/en.json'
import he from '../../messages/he.json'
import { ErrorView } from '@/components/system/ErrorView'
import { newErrorRef } from '@/lib/errors/scrub'
import { reportClientErrorAction } from '@/lib/errors/actions'
import { THEME_INIT_SCRIPT } from '@/ui/lib/theme-script'
import './globals.css'

const SYSTEM = { en: en.system, he: he.system } as const

/**
 * Last-resort boundary: replaces the root layout when the layout itself fails, so it renders its own
 * <html> and has no translation provider. Same screen as the segment boundaries; never a stack.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pathname = usePathname() ?? ''
  const locale = pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'he'
  const s = SYSTEM[locale]
  const [errorRef] = useState(() => error.digest ?? newErrorRef())

  useEffect(() => {
    if (error.digest) return
    reportClientErrorAction({ message: error.message, route: pathname, ref: errorRef }).catch(() => {})
  }, [error, errorRef, pathname])

  return (
    <html lang={locale} dir={locale === 'he' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <title>{s.errorTitle}</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-background px-4 pt-6 text-foreground antialiased" style={{ fontFamily: 'system-ui, sans-serif' }}>
        <main id="main">
          <ErrorView
            locale={locale}
            errorRef={errorRef}
            onRetry={reset}
            labels={{
              title: s.errorTitle,
              body: s.errorBody,
              tryAgain: s.tryAgain,
              home: s.home,
              reference: s.reference,
              referenceHint: s.referenceHint,
            }}
          />
        </main>
      </body>
    </html>
  )
}
