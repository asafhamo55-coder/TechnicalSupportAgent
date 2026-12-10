'use server'

import type { LiveAnalysis } from './analysis-schema'
import type { RetrievedItem } from '@/lib/knowledge/types'

/**
 * TEMPORARY STUB (agent B): the real implementation is built by agent A and
 * replaces this file on merge. Same signature; always reports "no key".
 */
export async function analyzeTicketAction(
  text: string,
  locale: 'he' | 'en',
): Promise<{ ok: true; analysis: LiveAnalysis; sources: RetrievedItem[] } | { ok: false; reason: string }> {
  void text
  void locale
  return { ok: false, reason: 'no_key' }
}
