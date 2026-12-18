import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAuthorizedCron } from '@/lib/supabase/keepalive'
import { recordKeepalive } from '@/lib/health/record'

export const dynamic = 'force-dynamic'

// Called daily by Vercel Cron (vercel.json), which sends `Authorization: Bearer $CRON_SECRET`.
export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const { error } = await createAdminClient().from('sources').select('id').limit(1)
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  // For the Account page ("last keep-alive"). Never fails the keep-alive itself.
  await recordKeepalive()
  return NextResponse.json({ ok: true })
}
