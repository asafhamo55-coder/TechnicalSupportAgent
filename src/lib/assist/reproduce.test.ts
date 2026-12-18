import { expect, test } from 'vitest'
import { buildReproduce } from './reproduce'
import { extractTicketFacts } from './facts'
import { detectCategories } from './detect'

const plan = (text: string, locale: 'he' | 'en' = 'en') => buildReproduce(detectCategories(text), extractTicketFacts(text), locale)

const JOURNAL = "Our monthly journal entry import from the payroll system fails. The interface report shows errors only on about 40 of 900 lines. Error mentions transaction date. 25.1 cloud."
const EMAIL_HE = 'מאז הבוקר כל החשבוניות לא יוצאות במייל. מקבלים: "535 5.7.3 Authentication unsuccessful". גרסה 25.1 בענן. לכל המשתמשים.'
const EMAIL_SOME = "Some users can't send invoices by mail. 24.1 on-prem."

test('the environment is a setup note, not step 1', () => {
  const r = plan(JOURNAL)
  expect(r.setup).toMatch(/test environment/)
  expect(r.setup).toMatch(/25\.1/)
  expect(r.steps[0]).not.toMatch(/test environment/)
})

test('partial failure: step 1 isolates a failing vs a working line, step 2 compares the error detail', () => {
  const r = plan(JOURNAL)
  expect(r.steps[0]).toMatch(/40 of 900/)
  expect(r.steps[0]).toMatch(/fails.*loads|loads.*fails/)
  expect(r.steps[1]).toMatch(/transaction date/)
})

test('step 1 differs per ticket and follows the issue', () => {
  const firsts = [plan(JOURNAL).steps[0], plan(EMAIL_SOME).steps[0], plan('After the upgrade to 25.0 scheduled tasks (TTS) stopped running. on-prem').steps[0]]
  expect(new Set(firsts).size).toBe(3)
  // Step 1 follows the failure shape; the area's key test (Send Test Message) is still in the plan.
  expect(plan(EMAIL_SOME).steps.some((s) => /Send Test Message/.test(s))).toBe(true)
})

// --- failure shape decides the plan; every plan has a parallel `expected` array ---

const SLOW = 'The customer balances report is very slow, it takes 10 minutes instead of 30 seconds. We run it for all years. Cloud 25.1.'
const ONE_USER = 'Only one user cannot open Purchase Orders, everyone else can. 24.0.'
const EMAIL_EN = 'Mail stopped this morning for all users: "535 5.7.3 Authentication unsuccessful". 25.1 cloud.'
const SOMETIMES = 'Sometimes the invoice mail is not sent, other days it works. 24.1 on-prem.'

test('expected is the same length as steps, and every shape step has an expected result', () => {
  for (const t of [JOURNAL, EMAIL_HE, EMAIL_SOME, SLOW, ONE_USER, EMAIL_EN, SOMETIMES, 'It does not work.']) {
    for (const locale of ['en', 'he'] as const) {
      const r = plan(t, locale)
      expect(r.expected).toHaveLength(r.steps.length)
      expect(r.steps.length).toBeLessThanOrEqual(5)
    }
  }
  for (const t of [JOURNAL, SLOW, ONE_USER, EMAIL_EN, SOMETIMES]) expect(plan(t).expected[0]).toEqual(expect.any(String))
})

test('partial: a 2-record file (one failing + one passing control), swap one field at a time', () => {
  const r = plan(JOURNAL)
  expect(r.steps[0]).toMatch(/2-record file/)
  expect(r.steps[0]).toMatch(/control/)
  expect(r.expected[0]).toMatch(/fails with the same error/)
  expect(r.expected[0]).toMatch(/control.*loads|loads.*control/)
  expect(r.steps[1]).toMatch(/transaction date/)
  expect(r.expected[1]).toMatch(/transaction date/)
  expect(r.steps.some((s) => /one at a time/.test(s))).toBe(true)
  const he = plan(JOURNAL, 'he')
  expect(he.steps[0]).toMatch(/קובץ של 2 רשומות/)
  expect(he.expected[0]).toMatch(/[֐-׿]/)
})

test('total after a change: diff what changed since it last worked', () => {
  const r = plan(EMAIL_EN)
  expect(r.steps[0]).toMatch(/this morning/)
  expect(r.steps[0]).toMatch(/config/i)
  expect(r.steps[0]).toMatch(/version/)
  expect(r.steps[0]).toMatch(/credential|password/)
  expect(r.steps[0]).toMatch(/period/)
  expect(r.expected[0]).toEqual(expect.any(String))
  const he = plan(EMAIL_HE, 'he')
  expect(he.steps[0]).toMatch(/מאז הבוקר/)
  expect(he.steps[0]).toMatch(/מה השתנה/)
})

test('single user: the same action as a known-good user, swap privileges/settings one at a time', () => {
  const r = plan(ONE_USER)
  expect(r.steps[0]).toMatch(/user who does not have the problem/)
  expect(r.steps[1]).toMatch(/privileges/)
  expect(r.steps[1]).toMatch(/one at a time/)
  expect(r.expected[0]).toMatch(/known-good user/)
  expect(plan(ONE_USER, 'he').steps[0]).toMatch(/משתמש שאין לו את הבעיה/)
})

test('performance: same query with a narrower range, compare timings', () => {
  const r = plan(SLOW)
  expect(r.steps[0]).toMatch(/time it/i)
  expect(r.steps[1]).toMatch(/narrower/)
  expect(r.expected[1]).toMatch(/faster/)
  expect(plan(SLOW, 'he').steps[1]).toMatch(/טווח צר/)
})

test('intermittent: correlate the failure times with scheduled jobs, period rollover and load', () => {
  const r = plan(SOMETIMES)
  expect(r.steps.join(' ')).toMatch(/scheduled/)
  expect(r.steps.join(' ')).toMatch(/period/)
  expect(r.steps.join(' ')).toMatch(/load/)
  expect(plan(SOMETIMES, 'he').steps.join(' ')).toMatch(/משימות מתוזמנות/)
})

test('Hebrew email: exact message to confirm, invoice, setup in Hebrew', () => {
  const r = plan(EMAIL_HE, 'he')
  expect(r.setup).toMatch(/סביבת הבדיקות של הלקוח/)
  expect(r.steps.some((s) => s.includes('חשבונית'))).toBe(true)
  expect(r.steps.some((s) => s.includes('"535 5.7.3 Authentication unsuccessful"'))).toBe(true)
  expect(r.steps.length).toBeLessThanOrEqual(5)
})

test('some users: compare with a user who does not have the problem', () => {
  expect(plan(EMAIL_SOME).steps.some((s) => /user who does not have the problem/.test(s))).toBe(true)
})

test('after an upgrade: before/after check with the version', () => {
  expect(plan('After the upgrade to 25.0 scheduled tasks (TTS) stopped. on-prem').steps.some((s) => /upgrade to 25\.0/.test(s) && /CU/.test(s))).toBe(true)
})

test('nothing detected still gives concrete steps', () => {
  const r = plan('It does not work.')
  expect(r.steps.length).toBeGreaterThanOrEqual(1)
  expect(r.setup).toMatch(/test company/)
})

// --- the ticket's own steps: its actual result is labelled actual, never "expected" ---
const MACRO_HE = [
  'בממשק ה-Web אי אפשר להקליט מחדש מקרו שעבד בממשק החלונאי. גרסה: 26.1',
  '',
  'שלבי המקרו',
  '',
  'מתחילים במסך פק"עות.',
  'נכנסים לתוך מק"ט במסך מוצרים.',
  'מדביקים את הנספחים במסך הבן "נספחים".',
  '',
  'תוצאה צפויה: אפשר לעצור את ההקלטה, המקרו נשמר.',
  'תוצאה בפועל: אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.',
].join('\n')

test("ticket steps: the last one carries the ticket's actual result as actual and its expected result as expected", () => {
  const r = plan(MACRO_HE, 'he')
  expect(r.steps.slice(0, 3)).toEqual(['מתחילים במסך פק"עות.', 'נכנסים לתוך מק"ט במסך מוצרים.', 'מדביקים את הנספחים במסך הבן "נספחים".'])
  expect(r.actual).toHaveLength(r.steps.length)
  expect(r.actual[2]).toBe('אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.')
  expect(r.expected[2]).toBe('אפשר לעצור את ההקלטה, המקרו נשמר.')
  // The actual result is never shown as an expected result.
  expect(r.expected).not.toContain('אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.')
  expect(r.actual[0]).toBeNull()
  expect(r.actual[1]).toBeNull()
})

test('ticket steps with only an actual result: no expected line on the last step', () => {
  const r = plan(MACRO_HE.replace(/^תוצאה צפויה:.*$/m, ''), 'he')
  expect(r.actual[2]).toMatch(/אי אפשר לעצור/)
  expect(r.expected[2]).toBeNull()
})

test('plans built without ticket steps have no actual results', () => {
  for (const t of [JOURNAL, EMAIL_HE, EMAIL_SOME]) {
    const r = plan(t)
    expect(r.actual).toHaveLength(r.steps.length)
    expect(r.actual.every((a) => a === null)).toBe(true)
  }
})
