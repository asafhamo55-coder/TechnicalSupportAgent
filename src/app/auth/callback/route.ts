import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'

export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const next = url.searchParams.get('next') ?? '/he'
  const locale = next.startsWith('/en') ? 'en' : 'he'
  const code = url.searchParams.get('code')
  const supabase = await createServerClient()
  if (code) await supabase.auth.exchangeCodeForSession(code)
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !isAllowedEmail(user.email)) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL(`/${locale}/login?error=denied`, request.url))
  }
  return NextResponse.redirect(new URL(next.startsWith('/') ? next : '/he', request.url))
}
