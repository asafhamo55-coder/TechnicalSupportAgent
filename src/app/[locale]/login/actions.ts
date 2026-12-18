'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { safeNextPath } from '@/lib/auth/next-path'

export type LoginState = { status: 'idle' | 'sent' | 'denied' | 'error' }

export async function requestMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '')
  const locale = form.get('locale') === 'en' ? 'en' : 'he'
  const next = safeNextPath(form.get('next') as string | null, `/${locale}`)
  // Refuse before contacting Supabase so no account is ever created for others.
  if (!isAllowedEmail(email)) return { status: 'denied' }
  const h = await headers()
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`
  const supabase = await createServerClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  return { status: error ? 'error' : 'sent' }
}

export type PasswordState = { status: 'idle' | 'invalid' | 'denied' }

export async function signInWithPassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  const locale = form.get('locale') === 'en' ? 'en' : 'he'
  if (!isAllowedEmail(email)) return { status: 'denied' }
  const supabase = await createServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { status: 'invalid' }
  redirect(safeNextPath(form.get('next') as string | null, `/${locale}`))
}
