import type { TrustTier } from './types'

/**
 * Which trust label a knowledge item shows. Mostly its trust tier, but the source decides first:
 * the AI-compiled guides (source "guides") are neither community answers nor official docs, so they
 * get their own "AI-compiled guide – verify" label; forum, Stack Overflow and Telegram sources
 * ("community-…") are community whatever tier they were stored with.
 */
export type TrustLabel = TrustTier | 'aiGuide'

/** Same value as GUIDES_SOURCE_KEY in src/lib/sources/guides.ts (kept here so client code needs no loader). */
export const AI_GUIDE_SOURCE_KEY = 'guides'

export function trustLabel(item: { trustTier: TrustTier; sourceKey?: string | null }): TrustLabel {
  const key = item.sourceKey ?? ''
  if (key === AI_GUIDE_SOURCE_KEY) return 'aiGuide'
  if (item.trustTier !== 'verified' && /^community(?:-|$)/.test(key)) return 'community'
  return item.trustTier
}
