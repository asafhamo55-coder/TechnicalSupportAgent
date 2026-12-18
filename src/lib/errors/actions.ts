'use server'

import { createServerClient } from '@/lib/supabase/server'
import { recordError } from './report'

/**
 * Called by the error boundaries for errors that happened in the browser (server errors are already
 * recorded by instrumentation.ts under their digest). Only message, route and ref are read from the
 * input; they are scrubbed again here, since the browser is not trusted to have done it.
 */
export async function reportClientErrorAction(input: { message?: string; route?: string; ref?: string }): Promise<void> {
  const fields = { message: input?.message, route: input?.route, ref: input?.ref, source: 'client' as const }
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    // Signed out: log only. The table is owner-only, and anonymous callers must not be able to fill it.
    await recordError(fields, user ? { db } : undefined)
  } catch {
    await recordError(fields)
  }
}
