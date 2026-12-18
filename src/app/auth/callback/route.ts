import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { safeNextPath } from '@/lib/auth/next-path'

/** The OTP types Supabase issues in email links. Anything else in `?type=` is a broken link. */
const OTP_TYPES = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'] as const satisfies readonly EmailOtpType[]
type LinkOtpType = (typeof OTP_TYPES)[number]

function isOtpType(v: string | null): v is LinkOtpType {
  return v !== null && (OTP_TYPES as readonly string[]).includes(v)
}

/** Error codes the login page knows (they are i18n keys there): see Route conventions §A, auth callback. */
type CallbackError = 'denied' | 'expired' | 'invalid'

function redirectTo(path: string, request: NextRequest): NextResponse {
  const res = NextResponse.redirect(new URL(path, request.url))
  res.headers.set('Cache-Control', 'no-store')
  return res
}

/**
 * Completes sign-in from either an emailed magic link (?code=, PKCE) or an admin-generated
 * one-time link (?token_hash=&type=), which works even when the email rate limit is hit.
 *
 * Failures redirect to `/<locale>/login?error=<code>`:
 * - `invalid`: the link carries no credentials, or an unknown `type`.
 * - `expired`: Supabase rejected the code or token (expired, already used), or sign-in failed unexpectedly.
 * - `denied`: signed in, but not the allowed user (the session is signed out again).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const next = safeNextPath(url.searchParams.get('next'))
  const locale = next.startsWith('/en') ? 'en' : 'he'
  const fail = (code: CallbackError) => redirectTo(`/${locale}/login?error=${code}`, request)

  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type')
  const otp = tokenHash && isOtpType(type) ? { token_hash: tokenHash, type } : null
  if (!code && !otp) return fail('invalid')

  try {
    const supabase = await createServerClient()
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp(otp!)
    if (error) {
      console.error('auth callback: sign-in link rejected', error)
      return fail('expired')
    }
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) {
      await supabase.auth.signOut()
      return fail('denied')
    }
  } catch (e) {
    console.error('auth callback failed', e)
    return fail('expired')
  }
  return redirectTo(next, request)
}
