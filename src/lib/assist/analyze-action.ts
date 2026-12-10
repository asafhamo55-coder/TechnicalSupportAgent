'use server'

import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { analyzeTicket, type AnalyzeResult } from './analyze'

const MIN_CHARS = 40

/** Live Haiku analysis for the assist panel. Never throws: on any failure the rules-only panel stays. */
export async function analyzeTicketAction(text: string, locale: 'he' | 'en'): Promise<AnalyzeResult> {
  try {
    const db = await createServerClient()
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user || !isAllowedEmail(user.email)) return { ok: false, reason: 'error' }
    if (typeof text !== 'string' || text.trim().length < MIN_CHARS) return { ok: false, reason: 'error' }
    return await analyzeTicket({ text, locale: locale === 'he' ? 'he' : 'en' })
  } catch (e) {
    console.warn('analyze action failed', e)
    return { ok: false, reason: 'error' }
  }
}
