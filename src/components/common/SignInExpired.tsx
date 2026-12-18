'use client'

import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { LogIn } from 'lucide-react'
import { Alert } from '@/ui/components/Alert'
import { buttonVariants } from '@/ui/components/Button'
import { loginHref } from '@/lib/auth/next-path'

/**
 * Shown when a server action reports `signedOut`: the session expired while the page was open. Links
 * to the sign-in page, which comes back to this page afterwards.
 */
export function SignInExpired({ className }: { className?: string }) {
  const t = useTranslations('errors')
  const locale = useLocale()
  const pathname = usePathname()
  return (
    <Alert
      variant="warning"
      className={className}
      title={t('signInExpired')}
      actions={
        <a href={loginHref(locale, pathname)} className={buttonVariants({ variant: 'secondary', size: 'md' })}>
          <LogIn aria-hidden className="rtl:-scale-x-100" />
          {t('signInAgain')}
        </a>
      }
    >
      {t('signInExpiredHint')}
    </Alert>
  )
}
