'use server'

import { createServerClient } from '@/lib/supabase/server'
import { requireAllowedUser } from '@/lib/auth/allowed'
import { isNotSignedInError } from '@/lib/auth/session'
import { NewPassword } from '@/lib/auth/password'

export type SetPasswordState = { status: 'idle' | 'saved' | 'short' | 'mismatch' | 'error' | 'signedOut' }

export async function setPassword(_prev: SetPasswordState, form: FormData): Promise<SetPasswordState> {
  const parsed = NewPassword.safeParse({ password: form.get('password'), confirm: form.get('confirm') })
  if (!parsed.success) return { status: parsed.error.issues.some((i) => i.path[0] === 'confirm') ? 'mismatch' : 'short' }
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  try {
    requireAllowedUser(user)
  } catch (e) {
    if (isNotSignedInError(e)) return { status: 'signedOut' }
    throw e
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  return { status: error ? 'error' : 'saved' }
}
