'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Alert } from '@/ui/components/Alert'
import { MIN_PASSWORD_LENGTH } from '@/lib/auth/password'
import { setPassword, type SetPasswordState } from './actions'

const field = 'flex flex-col gap-1.5 text-sm font-medium'

export function SetPasswordForm() {
  const t = useTranslations('account')
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setPassword, { status: 'idle' })
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={field}>
        {t('newPassword')}
        <Input type="password" name="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" dir="ltr" />
        <span className="text-xs font-normal text-muted">{t('rule', { n: MIN_PASSWORD_LENGTH })}</span>
      </label>
      <label className={field}>
        {t('confirm')}
        <Input type="password" name="confirm" required autoComplete="new-password" dir="ltr" />
      </label>
      <Button type="submit" disabled={pending}>
        {t('save')}
      </Button>
      {state.status === 'saved' && <Alert variant="success">{t('saved')}</Alert>}
      {state.status === 'short' && <Alert variant="error">{t('rule', { n: MIN_PASSWORD_LENGTH })}</Alert>}
      {state.status === 'mismatch' && <Alert variant="error">{t('mismatch')}</Alert>}
      {state.status === 'error' && <Alert variant="error">{t('error')}</Alert>}
    </form>
  )
}
