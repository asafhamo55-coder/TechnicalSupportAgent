import { NextResponse, type NextRequest } from 'next/server'
import createIntlMiddleware from 'next-intl/middleware'
import { createServerClient } from '@supabase/ssr'
import { routing } from './i18n/routing'
import { loginRedirect } from './lib/auth/gate'
import { isAllowedEmail } from './lib/auth/allowed'

const intl = createIntlMiddleware(routing)

export default async function middleware(request: NextRequest) {
  const response = intl(request)
  // next-intl may redirect (e.g. "/" → "/he"); let that happen first.
  if (response.headers.get('location')) return response

  const bypass = process.env.E2E_BYPASS_AUTH === '1' && process.env.NODE_ENV !== 'production'
  if (bypass) return response

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options)
      },
    },
  })
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Signed in is not enough: only the single allowed user gets past the gate.
  const target = loginRedirect(request.nextUrl.pathname, Boolean(user) && isAllowedEmail(user?.email))
  if (!target) return response
  const redirect = NextResponse.redirect(new URL(target, request.url))
  for (const c of response.cookies.getAll()) redirect.cookies.set(c)
  return redirect
}

// Excludes API routes, the auth callback, the Claude connector and static files.
export const config = { matcher: ['/((?!api|auth|mcp|_next|_vercel|.*\\..*).*)'] }
