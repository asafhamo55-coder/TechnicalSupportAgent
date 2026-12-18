import { EVAL_TICKETS } from '@/lib/assist/eval-tickets'
import { expect, test } from 'vitest'
import type { Diagnosis } from '@/lib/ai/schemas'
import { caseArea, caseQuestions, claudeReply, composeMessage, defaultLanguage, normalizeLanguage, type CaseContext } from './compose'

const TICKET_HE = EVAL_TICKETS.find((t) => t.text.includes('הרשאות העיצוב'))!.text

const diagnosis = (over: Partial<NonNullable<Diagnosis['explain']>> = {}): Diagnosis => ({
  category: 'form_design',
  summary: 's',
  reproduce: [],
  needFromCustomer: [{ question: 'לאיזו קבוצת הרשאות המשתמש משויך?', why: 'internal' }],
  causes: [],
  recommendations: [],
  customerReplyDraft: '',
  customerSteps: [],
  explain: {
    plainWords: 'קבוצת ההרשאות גוברת על ההרשאה האישית. זה נפוץ.',
    whyItHappens: 'w',
    fixWalkthrough: [{ action: 'סמנו "עיצוב מערכת" בקבוצת ההרשאות.', expect: 'התיבה מסומנת.', sourceIds: [], sourceUrls: [] }],
    howToKnowItWorked: 'אפשר לעצב את כרטיס הלקוח.',
    terms: [],
    confidence: 'medium',
    ifItDidntWork: ['x'],
    customerReply: { language: 'he', text: 'שלום,\n\nככל הנראה קבוצת ההרשאות גוברת על ההרשאה האישית.' },
    webSources: [],
    ...over,
  },
})

test('defaults to the ticket language, not the UI language', () => {
  expect(defaultLanguage({ ticketText: TICKET_HE, diagnosisLanguage: 'en' })).toBe('he')
  expect(defaultLanguage({ ticketText: 'The user cannot design screens', diagnosisLanguage: 'he' })).toBe('en')
  expect(defaultLanguage({ ticketText: '', diagnosis: diagnosis() })).toBe('he')
})

test('normalizeLanguage accepts common codes', () => {
  expect(normalizeLanguage('he-IL')).toBe('he')
  expect(normalizeLanguage('iw')).toBe('he')
  expect(normalizeLanguage('EN')).toBe('en')
  expect(normalizeLanguage('fr')).toBeNull()
})

test('area from the diagnosis, else detected from the ticket', () => {
  expect(caseArea({ ticketText: '', diagnosis: diagnosis() })).toBe('form_design')
  expect(caseArea({ ticketText: TICKET_HE })).toBe('form_design')
  expect(caseArea({ ticketText: 'hello there' })).toBeNull()
})

test("questions: the diagnosis's when in the same language, otherwise the area guidance", () => {
  const ctx: CaseContext = { ticketText: TICKET_HE, diagnosis: diagnosis(), diagnosisLanguage: 'he' }
  expect(caseQuestions(ctx, 'he')).toEqual(['לאיזו קבוצת הרשאות המשתמש משויך?'])
  expect(caseQuestions(ctx, 'en')[0]).toMatch(/Which screen/)
})

test("Here's the fix uses Claude's reply in the chosen language, with the customer's name", () => {
  const ctx: CaseContext = { ticketText: TICKET_HE, diagnosis: diagnosis(), diagnosisLanguage: 'he' }
  const r = composeMessage(ctx, { type: 'fix', lang: 'he', name: 'דנה' })
  expect(r.fromClaude).toBe(true)
  expect(r.text.startsWith('שלום דנה,\n\nככל הנראה')).toBe(true)
})

test("the alternate-language reply is used when it matches the chosen language", () => {
  const d = diagnosis({ customerReplyAlt: { language: 'en', text: 'Hello,\n\nMost likely the privilege group overrides the personal privilege.' } })
  expect(claudeReply(d, 'en')).toMatch(/Most likely/)
  const r = composeMessage({ ticketText: TICKET_HE, diagnosis: d, diagnosisLanguage: 'he' }, { type: 'fix', lang: 'en', name: 'Dana' })
  expect(r.fromClaude).toBe(true)
  expect(r.text).toMatch(/^Hi Dana,/)
})

test('without a reply in that language, the fix is built from the walkthrough steps', () => {
  const d = diagnosis({ customerReply: { language: 'en', text: 'Hello' } })
  const r = composeMessage({ ticketText: TICKET_HE, diagnosis: d, diagnosisLanguage: 'he' }, { type: 'fix', lang: 'he' })
  expect(r.fromClaude).toBe(false)
  expect(r.text).toContain('1. סמנו "עיצוב מערכת" בקבוצת ההרשאות.')
  expect(r.text).toContain('אמורים לראות: התיבה מסומנת.')
  expect(r.text).toContain('קבוצת ההרשאות גוברת על ההרשאה האישית.')
  expect(r.text).not.toContain('זה נפוץ') // only the first sentence of the summary
  expect(r.text).toContain('בנושא עיצוב מסכים')
})

test('steps in another language are not mixed in: a placeholder is left instead', () => {
  const d = diagnosis({ customerReply: { language: 'he', text: 'שלום' } })
  const r = composeMessage({ ticketText: TICKET_HE, diagnosis: d, diagnosisLanguage: 'he' }, { type: 'fix', lang: 'en' })
  expect(r.stepsMissing).toBe(true)
  expect(r.text).not.toMatch(/[א-ת]/)
})

test('works with no diagnosis at all (new ticket)', () => {
  const r = composeMessage({ ticketText: TICKET_HE }, { type: 'ack_questions', lang: 'he' })
  expect(r.text).toMatch(/^שלום,/)
  expect(r.text).toContain('1. ')
  expect(r.text).toContain('בנושא עיצוב מסכים')
})

test('a custom topic replaces the area wording', () => {
  const r = composeMessage({ ticketText: TICKET_HE }, { type: 'status_update', lang: 'en', topic: 'the customer card layout' })
  expect(r.text).toContain('the customer card layout')
})

test('legacy diagnoses: the old reply draft is the fix when its language matches', () => {
  const d: Diagnosis = { ...diagnosis(), explain: undefined, customerReplyDraft: 'Hi, we found the cause.' }
  expect(claudeReply(d, 'en')).toBe('Hi, we found the cause.')
  expect(claudeReply(d, 'he')).toBeNull()
})
