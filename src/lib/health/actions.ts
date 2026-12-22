'use server'

import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { appUrl } from '@/lib/mcp/deps'
import { connectorUrlFor } from './status'

export type ConnectorUrlResult = { ok: true; url: string } | { ok: false; error: 'auth' | 'notConfigured' | 'failed' }

/**
 * The full connector URL, for the case page's "Copy connector URL" button. Fetched on click so the secret is
 * never in the page HTML. Only for the signed-in allowed owner. The URL is never logged.
 */
export async function connectorUrlAction(): Promise<ConnectorUrlResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return { ok: false, error: 'auth' }
    const url = connectorUrlFor(appUrl(), process.env.MCP_SECRET)
    return url ? { ok: true, url: url.full } : { ok: false, error: 'notConfigured' }
  } catch (e) {
    console.error('connectorUrl failed', e instanceof Error ? e.message : e)
    return { ok: false, error: 'failed' }
  }
}
