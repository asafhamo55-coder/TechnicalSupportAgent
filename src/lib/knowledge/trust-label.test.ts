import { expect, test } from 'vitest'
import { trustLabel } from './trust-label'

test('AI-compiled guides get their own label, whatever tier they were stored with', () => {
  expect(trustLabel({ trustTier: 'community', sourceKey: 'guides' })).toBe('aiGuide')
  expect(trustLabel({ trustTier: 'official', sourceKey: 'guides' })).toBe('aiGuide')
})

test('forum, Stack Overflow and Telegram stay community', () => {
  expect(trustLabel({ trustTier: 'community', sourceKey: 'community-telegram' })).toBe('community')
  expect(trustLabel({ trustTier: 'community', sourceKey: 'community-stackoverflow' })).toBe('community')
  expect(trustLabel({ trustTier: 'vendor', sourceKey: 'community-forum' })).toBe('community')
})

test('partner sites, official sources and verified fixes keep their tier', () => {
  expect(trustLabel({ trustTier: 'vendor', sourceKey: 'priority-guru' })).toBe('vendor')
  expect(trustLabel({ trustTier: 'official', sourceKey: 'sop' })).toBe('official')
  expect(trustLabel({ trustTier: 'verified', sourceKey: 'verified' })).toBe('verified')
})

test('items loaded without a source key fall back to the tier', () => {
  expect(trustLabel({ trustTier: 'community' })).toBe('community')
  expect(trustLabel({ trustTier: 'official', sourceKey: null })).toBe('official')
})
