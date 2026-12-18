'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Alert } from '@/ui/components/Alert'
import { requestMagicLink, signInWithPassword, type LoginState, type PasswordState } from './actions'

const field = 'flex flex-col gap-1.5 text-sm font-medium text-foreground'

/** `next`: where to go after signing in (already checked to be an in-app path). */
export function LoginForm({ locale, denied, next }: { locale: string; denied: boolean; next?: string }) {
  const t = useTranslations('login')
  const [pw, pwAction, pwPending] = useActionState<PasswordState, FormData>(signInWithPassword, {
    status: denied ? 'denied' : 'idle',
  })
  const [link, linkAction, linkPending] = useActionState<LoginState, FormData>(requestMagicLink, { status: 'idle' })
  return (
    <div className="flex flex-col gap-6">
      <form action={pwAction} className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <label className={field}>
          {t('email')}
          <Input type="email" name="email" required autoComplete="email" dir="ltr" className="min-h-11" />
        </label>
        <label className={field}>
          {t('password')}
          <Input type="password" name="password" required autoComplete="current-password" dir="ltr" className="min-h-11" />
        </label>
        <Button type="submit" size="lg" loading={pwPending}>
          {t('signIn')}
        </Button>
        {pw.status === 'invalid' && <Alert variant="error">{t('invalid')}</Alert>}
        {pw.status === 'denied' && <Alert variant="error">{t('denied')}</Alert>}
      </form>
      <details className="group rounded-lg border border-border bg-subtle/50">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          {t('orLink')}
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <form action={linkAction} className="flex flex-col gap-4 px-3 pb-3 pt-1">
          <input type="hidden" name="locale" value={locale} />
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <label className={field}>
            {t('email')}
            <Input type="email" name="email" required autoComplete="email" dir="ltr" className="min-h-11" />
          </label>
          <Button type="submit" variant="secondary" size="lg" loading={linkPending}>
            {t('send')}
          </Button>
          {link.status === 'sent' && <Alert variant="success">{t('sent')}</Alert>}
          {link.status === 'denied' && <Alert variant="error">{t('denied')}</Alert>}
          {link.status === 'error' && <Alert variant="error">{t('error')}</Alert>}
        </form>
      </details>
    </div>
  )
}
