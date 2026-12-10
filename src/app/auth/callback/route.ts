import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { safeNextPath } from '@/lib/auth/next-path'

/**
 * Completes sign-in from either an emailed magic link (?code=, PKCE) or an admin-generated
 * one-time link (?token_hash=&type=), which works even when the email rate limit is hit.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const next = safeNextPath(url.searchParams.get('next'))
  const locale = next.startsWith('/en') ? 'en' : 'he'
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null
  const supabase = await createServerClient()
  if (code) await supabase.auth.exchangeCodeForSession(code)
  else if (tokenHash && type) await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !isAllowedEmail(user.email)) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL(`/${locale}/login?error=denied`, request.url))
  }
  return NextResponse.redirect(new URL(next, request.url))
}
