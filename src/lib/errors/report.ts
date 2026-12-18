import type { SupabaseClient } from '@supabase/supabase-js'
import { toErrorRecord, type ErrorRecord, type ErrorSource } from './scrub'

/**
 * Tiny server-side error logger: one row per error in public.app_errors (message, route, ref; no
 * ticket text, no stack, no request data). Never throws: a broken logger must not turn one error into
 * two. Always also writes the scrubbed record to the server log, so Vercel's log shows the same ref
 * the user sees.
 *
 * `db` is either the signed-in user's client (RLS: owner_id defaults to auth.uid()) or the
 * service-role client, in which case `ownerId` must be passed.
 */
export async function recordError(
  input: { message?: unknown; route?: unknown; ref?: unknown; source: ErrorSource },
  target?: { db: SupabaseClient; ownerId?: string },
): Promise<ErrorRecord> {
  const record = toErrorRecord(input)
  console.error(`[app-error] ref=${record.ref} source=${record.source} route=${record.route ?? '-'} ${record.message}`)
  if (!target) return record
  try {
    const row = target.ownerId ? { ...record, owner_id: target.ownerId } : record
    const { error } = await target.db.from('app_errors').insert(row)
    if (error) console.error(`[app-error] ref=${record.ref} not stored: ${error.code ?? 'error'}`)
  } catch {
    console.error(`[app-error] ref=${record.ref} not stored`)
  }
  return record
}
