'use client'

import { useTranslations } from 'next-intl'

/** The screen-reader text of a loading skeleton, in the page's language. */
export function LoadingLabel() {
  return <>{useTranslations('system')('loading')}</>
}
