'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { newErrorRef } from '@/lib/errors/scrub'
import { reportClientErrorAction } from '@/lib/errors/actions'
import { ErrorView } from './ErrorView'

type RouteErrorProps = { error: Error & { digest?: string }; reset: () => void }

/**
 * Body of every segment's error.tsx. A server error arrives with a digest, which is already recorded
 * by instrumentation.ts under that digest: show it as the reference. A browser error has none: make a
 * reference and report it (scrubbed on the server).
 */
export function RouteError({ error, reset }: RouteErrorProps) {
  const t = useTranslations('system')
  const locale = useLocale() === 'en' ? 'en' : 'he'
  const router = useRouter()
  const [, start] = useTransition()
  const [errorRef] = useState(() => error.digest ?? newErrorRef())

  useEffect(() => {
    if (error.digest) return
    reportClientErrorAction({
      message: error.message,
      route: typeof window === 'undefined' ? undefined : window.location.pathname,
      ref: errorRef,
    }).catch(() => {})
  }, [error, errorRef])

  // A server-rendered segment only recovers if its data is fetched again: refresh, then re-render.
  const retry = () =>
    start(() => {
      router.refresh()
      reset()
    })

  return (
    <ErrorView
      locale={locale}
      errorRef={errorRef}
      onRetry={retry}
      labels={{
        title: t('errorTitle'),
        body: t('errorBody'),
        tryAgain: t('tryAgain'),
        home: t('home'),
        reference: t('reference'),
        referenceHint: t('referenceHint'),
      }}
    />
  )
}
