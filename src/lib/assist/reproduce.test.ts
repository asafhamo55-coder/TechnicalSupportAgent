import { expect, test } from 'vitest'
import { buildReproduce } from './reproduce'
import { extractTicketFacts } from './facts'

const heEmail = 'מאז הבוקר כל החשבוניות לא יוצאות במייל. מקבלים: "535 5.7.3 Authentication unsuccessful". גרסה 25.1 בענן. לכל המשתמשים.'

test('Hebrew email ticket: specific environment, user, document and exact expected message', () => {
  const steps = buildReproduce(['email'], extractTicketFacts(heEmail), 'he')
  expect(steps[0]).toMatch(/סביבת הבדיקות של הלקוח/)
  expect(steps[0]).toMatch(/25\.1/)
  expect(steps.some((s) => s.includes('חשבונית'))).toBe(true)
  expect(steps.some((s) => s.includes('"535 5.7.3 Authentication unsuccessful"'))).toBe(true)
  expect(steps.length).toBeLessThanOrEqual(6)
})

test('English: some users → compare with a working user; on-prem → test company on their server', () => {
  const steps = buildReproduce(['email'], extractTicketFacts("Some users can't send invoices by mail. 24.1 on-prem."), 'en')
  expect(steps[0]).toMatch(/test company on the customer's server/)
  expect(steps[0]).toMatch(/one of the affected users/)
  expect(steps.some((s) => /user who does not have the problem/.test(s))).toBe(true)
  expect(steps.some((s) => /invoice/.test(s))).toBe(true)
})

test('after an upgrade adds a before/after check with the version', () => {
  const steps = buildReproduce(['tts'], extractTicketFacts('After the upgrade to 25.0 scheduled tasks stopped. on-prem'), 'en')
  expect(steps.some((s) => /upgrade to 25\.0/.test(s) && /CU/.test(s))).toBe(true)
})

test('no facts and no area still gives concrete generic steps', () => {
  const steps = buildReproduce([], extractTicketFacts('It does not work.'), 'en')
  expect(steps.length).toBeGreaterThanOrEqual(2)
  expect(steps[0]).toMatch(/test company/)
})
