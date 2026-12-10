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
  expect(plan(EMAIL_SOME).steps[0]).toMatch(/Send Test Message/)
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
