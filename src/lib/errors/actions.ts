'use server'

import { z } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { recordError } from './report'

/**
 * The failure variants of the shared server-action result (route conventions §B) that this action
 * can return. Kept local until the shared `ActionResult` helper lands next to `src/lib/auth/session.ts`.
 */
export type ReportClientErrorResult =
  | { ok: true }
  | { ok: false; error: 'auth'; signedOut: true }
  | { ok: false; error: 'invalid'; fields: string[] }
  | { ok: false; error: 'failed' }

/** Only these three fields are read; anything else in the input is dropped. Lengths are capped by the scrubber. */
const ClientErrorInput = z.object({
  message: z.string().optional(),
  route: z.string().optional(),
  ref: z.string().optional(),
})

/**
 * Called by the error boundaries for errors that happened in the browser (server errors are already
 * recorded by instrumentation.ts under their digest). Only message, route and ref are read from the
 * input; they are scrubbed again here, since the browser is not trusted to have done it.
 *
 * Only the allowed user is recorded. Anyone else (signed out, or another account) gets `auth` and
 * nothing is written, not even to the server log, so an anonymous caller cannot flood `[app-error]`
 * lines (P-032). Never throws.
 */
export async function reportClientErrorAction(input: unknown): Promise<ReportClientErrorResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return { ok: false, error: 'auth', signedOut: true }

    const parsed = ClientErrorInput.safeParse(input)
    if (!parsed.success) {
      const fields = [...new Set(parsed.error.issues.map((i) => i.path.join('.') || 'input'))]
      return { ok: false, error: 'invalid', fields }
    }

    const { message, route, ref } = parsed.data
    await recordError({ message, route, ref, source: 'client' }, { db })
    return { ok: true }
  } catch (e) {
    console.error('reportClientError failed', e instanceof Error ? e.name : 'error')
    return { ok: false, error: 'failed' }
  }
}
