'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Alert } from '@/ui/components/Alert'
import { MIN_PASSWORD_LENGTH } from '@/lib/auth/password-rules'
import { SignInExpired } from '@/components/common/SignInExpired'
import { setPassword, type SetPasswordState } from './actions'

const field = 'flex flex-col gap-1.5 text-sm font-medium text-foreground'

export function SetPasswordForm() {
  const t = useTranslations('account')
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setPassword, {})
  const failed = state.ok === false ? state : null
  const mismatch = failed?.error === 'invalid' && failed.fields.includes('confirm') && !failed.fields.includes('password')
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={field}>
        {t('newPassword')}
        <Input type="password" name="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" dir="ltr" className="min-h-11" />
        <span className="text-xs font-normal text-muted">{t('rule', { n: MIN_PASSWORD_LENGTH })}</span>
      </label>
      <label className={field}>
        {t('confirm')}
        <Input type="password" name="confirm" required autoComplete="new-password" dir="ltr" className="min-h-11" />
      </label>
      <Button type="submit" size="lg" loading={pending}>
        {t('save')}
      </Button>
      {state.ok === true && <Alert variant="success">{t('saved')}</Alert>}
      {failed?.error === 'invalid' && !mismatch && <Alert variant="error">{t('rule', { n: MIN_PASSWORD_LENGTH })}</Alert>}
      {mismatch && <Alert variant="error">{t('mismatch')}</Alert>}
      {failed?.error === 'failed' && <Alert variant="error">{t('error')}</Alert>}
      {failed?.error === 'auth' && <SignInExpired />}
    </form>
  )
}
