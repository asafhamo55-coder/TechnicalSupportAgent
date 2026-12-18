import { createAdminClient } from '@/lib/supabase/admin'
import { recordError } from './report'

/**
 * Records a server error under its Next.js digest. Uses the service-role client with the single
 * owner's id (there is no user session in instrumentation); logs only when that is not configured.
 */
export async function recordServerError(err: unknown, routePath: string | undefined): Promise<void> {
  const digest = (err as { digest?: unknown } | null)?.digest
  const input = { message: err, route: routePath, ref: digest, source: 'server' as const }
  const ownerId = process.env.OWNER_USER_ID
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY || !ownerId) {
    await recordError(input)
    return
  }
  try {
    await recordError(input, { db: createAdminClient(), ownerId })
  } catch {
    await recordError(input)
  }
}
