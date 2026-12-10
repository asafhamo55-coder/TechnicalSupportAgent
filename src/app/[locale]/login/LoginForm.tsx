'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Alert } from '@/ui/components/Alert'
import { requestMagicLink, type LoginState } from './actions'

export function LoginForm({ locale, denied }: { locale: string; denied: boolean }) {
  const t = useTranslations('login')
  const [state, action, pending] = useActionState<LoginState, FormData>(requestMagicLink, {
    status: denied ? 'denied' : 'idle',
  })
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t('email')}
        <Input type="email" name="email" required autoComplete="email" dir="ltr" />
      </label>
      <Button type="submit" disabled={pending}>
        {t('send')}
      </Button>
      {state.status === 'sent' && <Alert variant="success">{t('sent')}</Alert>}
      {state.status === 'denied' && <Alert variant="error">{t('denied')}</Alert>}
      {state.status === 'error' && <Alert variant="error">{t('error')}</Alert>}
    </form>
  )
}
