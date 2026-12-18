import { expect, test } from 'vitest'
import { getGuidance, GUIDANCE } from './guidance'
import { TAXONOMY } from '@/lib/ai/schemas'

test('email: asks for the mail method first, gives up to 3 first checks', () => {
  const g = getGuidance(['email'], 'en')
  expect(g.questions[0]).toMatch(/Office 365|Outlook|SMTP/)
  expect(g.checks.length).toBeGreaterThan(0)
  expect(g.checks.length).toBeLessThanOrEqual(3)
})

test('always ends with the generic questions, max 6, no duplicates', () => {
  const g = getGuidance(['email', 'tts'], 'en')
  expect(g.questions.length).toBeLessThanOrEqual(6)
  expect(new Set(g.questions).size).toBe(g.questions.length)
  expect(g.questions.some((q) => /version/i.test(q))).toBe(true)
})

test('no category gives the generic questions only', () => {
  const g = getGuidance([], 'he')
  expect(g.questions.length).toBeGreaterThan(2)
  expect(g.checks).toEqual([])
  expect(g.questions[0]).toMatch(/[א-ת]/)
})

test('every entry has both languages and every taxonomy key is defined', () => {
  for (const k of TAXONOMY) expect(GUIDANCE[k]).toBeDefined()
  for (const entry of Object.values(GUIDANCE))
    for (const item of [...entry.questions, ...entry.checks]) {
      expect(item.en.length).toBeGreaterThan(5)
      expect(item.he).toMatch(/[א-ת]/)
    }
})

test('reproduce steps come first: area-specific, then the generic ones, at most 4', () => {
  const g = getGuidance(['email'], 'en')
  expect(g.reproduce.length).toBeGreaterThan(1)
  expect(g.reproduce.length).toBeLessThanOrEqual(4)
  expect(g.reproduce[0]).toMatch(/Send Test Message/)
  expect(g.reproduce.some((s) => /same user/i.test(s))).toBe(true)
})

test('without a detected area there are still generic reproduce steps, in Hebrew too', () => {
  const g = getGuidance([], 'he')
  expect(g.reproduce.length).toBeGreaterThan(0)
  expect(g.reproduce[0]).toMatch(/[א-ת]/)
})

test('every reproduce entry has both languages', () => {
  for (const entry of Object.values(GUIDANCE))
    for (const item of entry.reproduce) {
      expect(item.en.length).toBeGreaterThan(5)
      expect(item.he).toMatch(/[א-ת]/)
    }
})

test('questions the ticket already answers are not suggested again', async () => {
  const { extractTicketFacts } = await import('./facts')
  const facts = extractTicketFacts('Mail fails for all users, error "535 5.7.3". Priority 25.1 cloud, web interface.')
  const g = getGuidance(['email'], 'en', facts)
  expect(g.questions.some((q) => /Which Priority version/.test(q))).toBe(false)
  expect(g.questions.some((q) => /web interface, the Windows interface/.test(q))).toBe(false)
  expect(g.questions.some((q) => /all users or only some/.test(q))).toBe(false)
  expect(g.questions.some((q) => /exact error message/.test(q))).toBe(false)
})

test('every area explains itself in plain language and gives 3 first checks and 2+ questions, in both languages', () => {
  for (const [key, entry] of Object.entries(GUIDANCE)) {
    expect(entry.meaning.en.length, key).toBeGreaterThan(20)
    expect(entry.meaning.he, key).toMatch(/[א-ת]/)
    if (key === 'other') continue
    expect(entry.checks.length, key).toBeGreaterThanOrEqual(3)
    expect(entry.questions.length, key).toBeGreaterThanOrEqual(2)
    for (const item of [...entry.checks, ...entry.questions]) {
      expect(item.en.length, key).toBeGreaterThan(5)
      expect(item.he, key).toMatch(/[א-ת]/)
    }
  }
})

test('meaning is the primary area’s line, and null without an area', () => {
  expect(getGuidance(['tts', 'email'], 'en').meaning).toBe(GUIDANCE.tts.meaning.en)
  expect(getGuidance(['printing'], 'he').meaning).toBe(GUIDANCE.printing.meaning.he)
  expect(getGuidance([], 'en').meaning).toBeNull()
})

test('the primary area’s checks come first', () => {
  const g = getGuidance(['privileges', 'reports'], 'en')
  expect(g.checks).toEqual(GUIDANCE.privileges.checks.map((c) => c.en))
})

test('an error already described in the ticket is not asked about again', async () => {
  const { extractTicketFacts } = await import('./facts')
  const text = 'Journal entry import fails on 40 of 900 lines. Error mentions transaction date. 25.1 cloud.'
  const g = getGuidance(['interfaces'], 'en', extractTicketFacts(text))
  expect(g.questions.some((q) => /What error appears/.test(q))).toBe(false)
  expect(g.questions.some((q) => /exact error message/.test(q))).toBe(false)
})
