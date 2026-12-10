import { expect, test } from 'vitest'
import { verifiedFixFromDraft } from './close'
import type { CloseDraft } from './schemas'

const draft: CloseDraft = {
  outcome: 'resolved',
  rootCause: 'Basic SMTP auth disabled by Microsoft',
  fixThatWorked: 'Switched to Office 365 OAuth via Priority Connect',
  category: 'email',
  priorityVersion: '25.1',
  interface: 'cloud',
  title: 'Mail stopped after Microsoft basic-auth cutoff',
}

test('resolved draft becomes a scrubbed verified fix', () => {
  const k = verifiedFixFromDraft({ ...draft, fixThatWorked: 'Re-ran OAuth, contact dana@corp.co.il 052-1234567' }, { caseId: 'c1', locale: 'en', closedAt: '2026-12-11' })
  expect(k).toMatchObject({ trustTier: 'verified', docType: 'verified_fix', externalId: 'c1', caseId: 'c1', sourceKey: 'verified', language: 'en', priorityVersions: ['25.1'], category: 'email' })
  expect(k.body).not.toMatch(/dana@|052-1234567/)
  expect(k.body).toContain('Basic SMTP auth disabled by Microsoft')
})

test('unresolved never ranks as verified', () => {
  const k = verifiedFixFromDraft({ ...draft, outcome: 'unresolved' }, { caseId: 'c2', locale: 'he', closedAt: '2026-12-11' })
  expect(k.trustTier).toBe('community')
  expect(k.title.startsWith('בעיה פתוחה: ')).toBe(true)
})

test('no version means an empty version list', () => {
  expect(verifiedFixFromDraft({ ...draft, priorityVersion: null }, { caseId: 'c3', locale: 'en', closedAt: '2026-12-11' }).priorityVersions).toEqual([])
})
