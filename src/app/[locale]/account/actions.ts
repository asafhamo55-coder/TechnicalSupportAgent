'use server'

import { createServerClient } from '@/lib/supabase/server'
import { requireAllowedUser } from '@/lib/auth/allowed'
import { NewPassword } from '@/lib/auth/password'

export type SetPasswordState = { status: 'idle' | 'saved' | 'short' | 'mismatch' | 'error' }

export async function setPassword(_prev: SetPasswordState, form: FormData): Promise<SetPasswordState> {
  const parsed = NewPassword.safeParse({ password: form.get('password'), confirm: form.get('confirm') })
  if (!parsed.success) return { status: parsed.error.issues.some((i) => i.path[0] === 'confirm') ? 'mismatch' : 'short' }
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  requireAllowedUser(user)
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  return { status: error ? 'error' : 'saved' }
}
