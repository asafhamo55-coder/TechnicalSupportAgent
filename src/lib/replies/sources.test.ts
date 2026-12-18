import { describe, expect, test } from 'vitest'
import type { Diagnosis } from '@/lib/ai/schemas'
import { checkMessage } from './checklist'
import { composeMessage } from './compose'
import {
  answerSources,
  formatSourceLine,
  insertSourcesBlock,
  isShareableItem,
  isShareableUrl,
  itemKind,
  sourcesBlock,
  unsourcedSteps,
  type SourceItem,
} from './sources'

const item = (over: Partial<SourceItem>): SourceItem => ({
  itemId: 'x',
  title: 'Title',
  sourceUrl: 'https://prioritysoftware.github.io/page',
  trustTier: 'official',
  docType: 'dev_doc',
  updatedAt: null,
  priorityVersions: [],
  caseId: null,
  sourceKey: 'devportal',
  ...over,
})

const ITEMS: SourceItem[] = [
  item({ itemId: 'sop', sourceKey: 'sop', docType: 'sop', title: 'Users and privileges (SOP)', sourceUrl: 'https://cdn.priority-software.com/docs/sop/users.pdf', priorityVersions: ['23.1'], page: 12 }),
  item({ itemId: 'rn', sourceKey: 'release-notes', docType: 'release_note', title: 'Release notes 24.0', sourceUrl: 'https://www.priority-software.com/release-notes/24-0', updatedAt: '2026-03-10T00:00:00Z' }),
  item({ itemId: 'tg', sourceKey: 'community-telegram', trustTier: 'community', docType: 'community', title: 'Telegram thread', sourceUrl: 'https://t.me/priority/123' }),
  item({ itemId: 'guide', sourceKey: 'guides', trustTier: 'community', docType: 'sop', title: 'Privileges guide', sourceUrl: null }),
  item({ itemId: 'vf', sourceKey: 'verified', trustTier: 'verified', docType: 'verified_fix', title: 'Design privilege fix', sourceUrl: null, caseId: 'abcdef12-3456' }),
  item({ itemId: 'partner', sourceKey: 'partner-x', trustTier: 'vendor', docType: 'vendor_doc', title: 'Partner blog', sourceUrl: 'https://partner.example/blog' }),
  item({ itemId: 'yt', sourceKey: 'priority-youtube', docType: 'faq', title: 'Designing screens (video)', sourceUrl: 'https://www.youtube.com/watch?v=abc' }),
  item({ itemId: 'fake', sourceKey: 'devportal', title: 'Mirror', sourceUrl: 'https://evil.example/devportal' }),
]

const diagnosis = (walk: { sourceIds?: string[]; sourceUrls?: string[] }[], webSources: { title: string; url: string }[] = []): Diagnosis => ({
  category: 'form_design',
  summary: 's',
  reproduce: [],
  needFromCustomer: [],
  causes: [],
  recommendations: [],
  customerReplyDraft: '',
  customerSteps: [],
  explain: {
    plainWords: 'p',
    whyItHappens: 'w',
    fixWalkthrough: walk.map((w, i) => ({ action: `step ${i + 1}`, sourceIds: w.sourceIds ?? [], sourceUrls: w.sourceUrls ?? [] })),
    howToKnowItWorked: 'h',
    terms: [],
    confidence: 'medium',
    ifItDidntWork: ['x'],
    customerReply: { language: 'en', text: 'Hello,\n\nWe found it.\n\nI\'m happy to help with anything else.\n\nBest regards,' },
    webSources,
  },
})

describe('shareable filtering', () => {
  test('official Priority sources are shareable', () => {
    for (const id of ['sop', 'rn', 'yt']) expect(isShareableItem(ITEMS.find((i) => i.itemId === id)!), id).toBe(true)
  })

  test('community, AI guides, verified fixes and partner material never are', () => {
    for (const id of ['tg', 'guide', 'vf', 'partner']) expect(isShareableItem(ITEMS.find((i) => i.itemId === id)!), id).toBe(false)
    expect(itemKind(ITEMS.find((i) => i.itemId === 'tg')!)).toBe('community')
    expect(itemKind(ITEMS.find((i) => i.itemId === 'guide')!)).toBe('ai_guide')
    expect(itemKind(ITEMS.find((i) => i.itemId === 'vf')!)).toBe('verified_fix')
    expect(itemKind(ITEMS.find((i) => i.itemId === 'partner')!)).toBe('partner')
  })

  test('an "official" item whose link is not on a Priority host is not shared', () => {
    expect(isShareableItem(ITEMS.find((i) => i.itemId === 'fake')!)).toBe(false)
  })

  test('an official tier from a non-official source key is not shared', () => {
    expect(isShareableItem(item({ sourceKey: 'community-stackoverflow' }))).toBe(false)
  })

  test('web URLs: official Priority hosts and the Priority YouTube channel only', () => {
    expect(isShareableUrl('https://prioritysoftware.github.io/restapi/')).toBe(true)
    expect(isShareableUrl('https://www.priority-software.com/support/')).toBe(true)
    expect(isShareableUrl('https://cdn.priority-software.com/a.pdf')).toBe(true)
    expect(isShareableUrl('https://www.youtube.com/@PrioritySoftware/videos')).toBe(true)
    expect(isShareableUrl('https://www.youtube.com/@SomeoneElse')).toBe(false)
    expect(isShareableUrl('https://stackoverflow.com/q/1')).toBe(false)
    expect(isShareableUrl('https://priority-software.com.evil.example/')).toBe(false)
  })
})

describe('formatting', () => {
  const sources = answerSources(
    diagnosis([{ sourceIds: ['sop', 'tg'] }, { sourceIds: ['rn'], sourceUrls: ['https://prioritysoftware.github.io/forms/'] }, {}], [
      { title: 'Form design', url: 'https://prioritysoftware.github.io/forms/' },
      { title: 'Forum answer', url: 'https://stackoverflow.com/q/1' },
    ]),
    ITEMS,
  )

  test('title — version/date — link; SOP PDFs open on the cited page', () => {
    const sop = sources.find((s) => s.key === 'sop')!
    expect(formatSourceLine(sop)).toBe('- Users and privileges (SOP) — v23.1 — https://cdn.priority-software.com/docs/sop/users.pdf#page=12')
    expect(formatSourceLine(sources.find((s) => s.key === 'rn')!)).toBe('- Release notes 24.0 — 2026-03-10 — https://www.priority-software.com/release-notes/24-0')
    expect(formatSourceLine(sources.find((s) => s.key === 'https://prioritysoftware.github.io/forms/')!)).toBe('- Form design — https://prioritysoftware.github.io/forms/')
  })

  test('the customer block has only the shareable sources, in both languages', () => {
    const en = sourcesBlock(sources, 'en')
    expect(en.split('\n')[0]).toBe('Sources:')
    expect(en).toContain('users.pdf#page=12')
    expect(en).toContain('release-notes/24-0')
    expect(en).toContain('prioritysoftware.github.io/forms/')
    expect(en).not.toMatch(/t\.me|stackoverflow|Telegram|Forum/)
    expect(sourcesBlock(sources, 'he').split('\n')[0]).toBe('מקורות:')
  })

  test('steps that cite a source are recorded, duplicates merged', () => {
    expect(sources.find((s) => s.key === 'https://prioritysoftware.github.io/forms/')!.steps).toEqual([2])
    expect(sources.find((s) => s.key === 'sop')!.steps).toEqual([1])
    expect(sources.filter((s) => s.key === 'https://prioritysoftware.github.io/forms/')).toHaveLength(1)
  })

  test('no shareable sources → no block', () => {
    expect(sourcesBlock(answerSources(diagnosis([{ sourceIds: ['tg'] }]), ITEMS), 'en')).toBe('')
  })

  test('the block goes before the offer and sign-off, or at the end', () => {
    const msg = 'Hi,\n\nBody.\n\nI\'m happy to help with anything else.\n\nBest regards,'
    expect(insertSourcesBlock(msg, 'Sources:\n- A')).toBe('Hi,\n\nBody.\n\nSources:\n- A\n\nI\'m happy to help with anything else.\n\nBest regards,')
    expect(insertSourcesBlock('שלום,\n\nגוף.\n\nבברכה,', 'מקורות:\n- א')).toBe('שלום,\n\nגוף.\n\nמקורות:\n- א\n\nבברכה,')
    expect(insertSourcesBlock('Body only', 'Sources:\n- A')).toBe('Body only\n\nSources:\n- A')
  })
})

describe('no-source flag', () => {
  test('a step with no ids and no URLs is flagged; unknown ids do not count as a source', () => {
    const d = diagnosis([{ sourceIds: ['sop'] }, {}, { sourceIds: ['gone'] }, { sourceUrls: ['https://prioritysoftware.github.io/x'] }])
    expect(unsourcedSteps(d, ITEMS)).toEqual([2, 3])
  })

  test('nothing to flag without a plain-language layer', () => {
    expect(unsourcedSteps(null, ITEMS)).toEqual([])
  })
})

describe('in the composed message', () => {
  const d = diagnosis([{ sourceIds: ['sop', 'tg'] }])

  test('"Add sources" appends the official ones to Claude\'s reply', () => {
    const r = composeMessage({ ticketText: 'The user cannot design screens', diagnosis: d, diagnosisLanguage: 'en', sources: ITEMS }, { type: 'fix', lang: 'en', withSources: true })
    expect(r.text).toContain('Sources:\n- Users and privileges (SOP) — v23.1 — https://cdn.priority-software.com/docs/sop/users.pdf#page=12')
    expect(r.text).not.toContain('Telegram')
    expect(r.text.trimEnd().endsWith('Best regards,')).toBe(true)
    expect(r.shareableCount).toBe(1)
    expect(r.sources.map((s) => s.key)).toEqual(['sop', 'tg'])
    expect(checkMessage(r.text, { sourcesAvailable: true }).find((c) => c.id === 'sources')?.ok).toBe(true)
  })

  test('off: no block, and the checklist asks for it when official sources exist', () => {
    const r = composeMessage({ ticketText: 'The user cannot design screens', diagnosis: d, diagnosisLanguage: 'en', sources: ITEMS }, { type: 'fix', lang: 'en' })
    expect(r.text).not.toContain('Sources:')
    expect(checkMessage(r.text, { sourcesAvailable: true }).find((c) => c.id === 'sources')?.ok).toBe(false)
    expect(checkMessage(r.text).find((c) => c.id === 'sources')).toBeUndefined()
  })
})
