import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * Liveness for uptime monitors. No auth (the middleware skips /api), and on purpose nothing but
 * `ok` and the release version: no env, no database round-trip, no user data.
 */
export function GET() {
  return NextResponse.json(
    { ok: true, version: process.env.NEXT_PUBLIC_APP_VERSION ?? 'unknown' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
