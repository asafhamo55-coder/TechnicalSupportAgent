import { createClient } from '@supabase/supabase-js'
import { requireEnv } from './env'

/**
 * Service-role client. SERVER ONLY: bypasses RLS. Used by background jobs
 * (Inngest), which must set owner_id explicitly from env OWNER_USER_ID.
 */
export function createAdminClient() {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminClient must never run in the browser')
  }
  const url = requireEnv('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL)
  const serviceKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY)
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

/** The single user's id; every row written by a job is owned by it. */
export function ownerUserId(): string {
  return requireEnv('OWNER_USER_ID', process.env.OWNER_USER_ID)
}
