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
  issue: '',
  environment: '',
  causeTest: '',
  internalResolution: '',
}

const kcs: CloseDraft = {
  ...draft,
  issue: 'Our invoices stopped going out by mail, error 535 5.7.3',
  environment: 'Priority 25.1 · Cloud · Web interface',
  causeTest: 'Send Test Message from Mail Options; expect 535 5.7.3',
  internalResolution: 'Register the app in Entra ID, then set the OAuth constants',
}

test('knowledge body follows the KCS order with English headings', () => {
  const { body } = verifiedFixFromDraft(kcs, { caseId: 'c1', locale: 'en', closedAt: '2026-12-11' })
  const heads = ['Issue', 'Environment', 'Cause', 'Cause test', 'Resolution', 'Internal resolution'].map((h) => body.indexOf(`${h}:`))
  for (const at of heads) expect(at).toBeGreaterThan(-1)
  expect(heads).toEqual([...heads].sort((a, b) => a - b))
  expect(body).toContain('Our invoices stopped going out by mail, error 535 5.7.3')
  expect(body).toContain('Priority 25.1 · Cloud · Web interface')
  expect(body).toContain('Send Test Message from Mail Options')
  expect(body).toContain('Register the app in Entra ID')
})

test('Hebrew headings, and scrubbing covers the new fields', () => {
  const { body } = verifiedFixFromDraft(
    { ...kcs, issue: 'המייל נתקע, דברו עם dana@corp.co.il', internalResolution: 'התקשר 052-1234567' },
    { caseId: 'c1', locale: 'he', closedAt: '2026-12-11' },
  )
  for (const h of ['בעיה:', 'סביבה:', 'גורם:', 'בדיקת גורם:', 'פתרון:', 'פתרון פנימי:']) expect(body).toContain(h)
  expect(body).not.toMatch(/dana@|052-1234567/)
})

test('old drafts without KCS fields: issue falls back to the title, empty sections are left out', () => {
  const { body } = verifiedFixFromDraft(draft, { caseId: 'c1', locale: 'en', closedAt: '2026-12-11' })
  expect(body).toContain('Issue: Mail stopped after Microsoft basic-auth cutoff')
  expect(body).not.toContain('Environment:')
  expect(body).not.toContain('Cause test:')
  expect(body).not.toContain('Internal resolution:')
  expect(body).toContain('Resolution:')
})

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
