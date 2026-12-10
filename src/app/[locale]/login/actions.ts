'use server'

import { headers } from 'next/headers'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'

export type LoginState = { status: 'idle' | 'sent' | 'denied' | 'error' }

export async function requestMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '')
  const locale = form.get('locale') === 'en' ? 'en' : 'he'
  // Refuse before contacting Supabase so no account is ever created for others.
  if (!isAllowedEmail(email)) return { status: 'denied' }
  const h = await headers()
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`
  const supabase = await createServerClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${origin}/auth/callback?next=/${locale}` },
  })
  return { status: error ? 'error' : 'sent' }
}
