import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAuthorizedCron } from '@/lib/supabase/keepalive'
import { recordKeepalive } from '@/lib/health/record'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

// Route conventions §A: generic message in the body, detail only in the server log.
function jsonError(status: 401 | 500, code: 'UNAUTHORIZED' | 'INTERNAL', message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE })
}

// Called daily by Vercel Cron (vercel.json), which sends `Authorization: Bearer $CRON_SECRET`.
export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return jsonError(401, 'UNAUTHORIZED', 'unauthorized')
  }
  try {
    const { error } = await createAdminClient().from('sources').select('id').limit(1)
    if (error) {
      console.error('keepalive: database query failed', error)
      return jsonError(500, 'INTERNAL', 'database unreachable')
    }
  } catch (e) {
    console.error('keepalive: database query threw', e)
    return jsonError(500, 'INTERNAL', 'database unreachable')
  }
  // For the Account page ("last keep-alive"). Never fails the keep-alive itself.
  await recordKeepalive()
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
