'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { safeNextPath } from '@/lib/auth/next-path'
// P-038: the one origin helper, from configuration (APP_URL / Vercel), never from request headers.
// TODO(P-038): import from the shared module once `appUrl()` moves out of the MCP wiring.
import { appUrl } from '@/lib/mcp/deps'

export type LoginState = { status: 'idle' | 'sent' | 'denied' | 'error' }

const field = z.preprocess((v) => (typeof v === 'string' ? v : undefined), z.string().optional())

/** The login forms' fields; every field is optional text so parsing never throws on odd input. */
const LoginForm = z.object({
  email: field.transform((v) => (v ?? '').trim()),
  password: field.transform((v) => v ?? ''),
  locale: field.transform((v): 'he' | 'en' => (v === 'en' ? 'en' : 'he')),
  next: field.transform((v) => v ?? null),
})

function readForm(form: FormData) {
  const parsed = LoginForm.safeParse({
    email: form.get('email'),
    password: form.get('password'),
    locale: form.get('locale'),
    next: form.get('next'),
  })
  return parsed.success ? parsed.data : null
}

export async function requestMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  try {
    const input = readForm(form)
    // Refuse before contacting Supabase so no account is ever created for others.
    if (!input || !isAllowedEmail(input.email)) return { status: 'denied' }
    const next = safeNextPath(input.next, `/${input.locale}`)
    const supabase = await createServerClient()
    const { error } = await supabase.auth.signInWithOtp({
      email: input.email,
      options: { emailRedirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    if (error) console.error('requestMagicLink failed', error)
    return { status: error ? 'error' : 'sent' }
  } catch (e) {
    console.error('requestMagicLink failed', e)
    return { status: 'error' }
  }
}

export type PasswordState = { status: 'idle' | 'invalid' | 'denied' }

export async function signInWithPassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  let destination: string
  try {
    const input = readForm(form)
    if (!input || !isAllowedEmail(input.email)) return { status: 'denied' }
    if (!input.password) return { status: 'invalid' }
    const supabase = await createServerClient()
    const { error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password })
    if (error) return { status: 'invalid' }
    destination = safeNextPath(input.next, `/${input.locale}`)
  } catch (e) {
    console.error('signInWithPassword failed', e)
    return { status: 'invalid' }
  }
  // redirect() throws NEXT_REDIRECT, so it stays outside the try/catch.
  redirect(destination)
}
