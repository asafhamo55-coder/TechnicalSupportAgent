'use server'

import type { ZodError } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { NewPassword } from '@/lib/auth/password'

// TODO(P-002): import ActionResult, AUTH, FAILED and invalid from the shared module
// (src/lib/auth/action-result.ts) once it lands. Same shape as Route conventions §B.
type ActionAuth = { ok: false; error: 'auth'; signedOut: true }
type ActionInvalid = { ok: false; error: 'invalid'; fields: string[] }
type ActionFailed = { ok: false; error: 'failed' }
type ActionResult<T extends object = Record<never, never>> = ({ ok: true } & T) | ActionAuth | ActionInvalid | ActionFailed

const AUTH: ActionAuth = { ok: false, error: 'auth', signedOut: true }
const FAILED: ActionFailed = { ok: false, error: 'failed' }
const invalid = (error: ZodError): ActionInvalid => ({
  ok: false,
  error: 'invalid',
  fields: [...new Set(error.issues.map((i) => i.path.join('.')))],
})

/**
 * `useActionState` state of the set-password form. The form starts from `{}` (nothing submitted yet).
 * `invalid.fields` names the failing inputs: `'password'` (too short or missing), `'confirm'` (mismatch).
 */
export type SetPasswordState = ActionResult | Record<string, never>

export async function setPassword(_prev: SetPasswordState, form: FormData): Promise<SetPasswordState> {
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return AUTH
    const parsed = NewPassword.safeParse({ password: form.get('password'), confirm: form.get('confirm') })
    if (!parsed.success) return invalid(parsed.error)
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
    if (error) {
      console.error('setPassword update failed', error.message)
      return FAILED
    }
    return { ok: true }
  } catch (e) {
    console.error('setPassword failed', e)
    return FAILED
  }
}
