'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Alert } from '@/ui/components/Alert'
import { requestMagicLink, signInWithPassword, type LoginState, type PasswordState } from './actions'

const field = 'flex flex-col gap-1.5 text-sm font-medium'

export function LoginForm({ locale, denied }: { locale: string; denied: boolean }) {
  const t = useTranslations('login')
  const [pw, pwAction, pwPending] = useActionState<PasswordState, FormData>(signInWithPassword, {
    status: denied ? 'denied' : 'idle',
  })
  const [link, linkAction, linkPending] = useActionState<LoginState, FormData>(requestMagicLink, { status: 'idle' })
  return (
    <div className="flex flex-col gap-6">
      <form action={pwAction} className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        <label className={field}>
          {t('email')}
          <Input type="email" name="email" required autoComplete="email" dir="ltr" />
        </label>
        <label className={field}>
          {t('password')}
          <Input type="password" name="password" required autoComplete="current-password" dir="ltr" />
        </label>
        <Button type="submit" disabled={pwPending}>
          {t('signIn')}
        </Button>
        {pw.status === 'invalid' && <Alert variant="error">{t('invalid')}</Alert>}
        {pw.status === 'denied' && <Alert variant="error">{t('denied')}</Alert>}
      </form>
      <details className="rounded-md border border-border p-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{t('orLink')}</summary>
        <form action={linkAction} className="mt-3 flex flex-col gap-4">
          <input type="hidden" name="locale" value={locale} />
          <label className={field}>
            {t('email')}
            <Input type="email" name="email" required autoComplete="email" dir="ltr" />
          </label>
          <Button type="submit" variant="outline" disabled={linkPending}>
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
