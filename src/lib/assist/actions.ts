'use server'

import { createServerClient } from '@/lib/supabase/server'
import { isAllowedEmail } from '@/lib/auth/allowed'
import { RELATED_PANEL_K, searchKnowledge } from '@/lib/knowledge/search'
import type { RetrievedItem } from '@/lib/knowledge/types'

const MAX_QUERY = 2000

/** Related knowledge for the live assist panel. Never throws: the panel must keep working. */
export async function relatedKnowledgeAction(text: string): Promise<RetrievedItem[]> {
  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user || !isAllowedEmail(user.email) || text.trim().length < 15) return []
  try {
    return await searchKnowledge(text.slice(0, MAX_QUERY), { k: RELATED_PANEL_K })
  } catch (e) {
    console.warn('assist search failed', e)
    return []
  }
}
