import { expect, test } from 'vitest'
import { extractTicketFacts } from './facts'

test('Hebrew email ticket: version, cloud, all users, invoice, exact message and code', () => {
  const f = extractTicketFacts(
    'היי, מאז הבוקר כל החשבוניות שאנחנו שולחים ללקוחות מפריוריטי לא יוצאות. מקבלים הודעה: "535 5.7.3 Authentication unsuccessful". גרסה 25.1 בענן. זה קורה לכל המשתמשים.',
  )
  expect(f).toMatchObject({ version: '25.1', deployment: 'cloud', scope: 'all', afterUpgrade: false })
  expect(f.documents).toEqual(['invoice'])
  expect(f.messages).toEqual(['535 5.7.3 Authentication unsuccessful'])
  expect(f.codes).toEqual(['535 5.7.3'])
})

test('English: some users, on-prem, Windows client, version without an SMTP code confusion', () => {
  const f = extractTicketFacts(
    "Since yesterday some users can send documents by mail and some can't. Priority 24.1 on-prem, Windows client.",
  )
  expect(f).toMatchObject({ version: '24.1', deployment: 'onprem', interface: 'windows', scope: 'some' })
})

test('after an upgrade, Hebrew on-prem', () => {
  const f = extractTicketFacts('אחרי השדרוג לגרסה 25.0 בשבוע שעבר, המשימות המתוזמנות הפסיקו לרוץ. התקנה מקומית.')
  expect(f).toMatchObject({ version: '25.0', deployment: 'onprem', afterUpgrade: true })
})

test('web interface and a single user', () => {
  const f = extractTicketFacts('Only one user gets the error in the web interface, in Purchase Orders.')
  expect(f).toMatchObject({ interface: 'web', scope: 'one' })
  expect(f.documents).toEqual(['purchase_order'])
})

test('nothing to extract gives empty facts', () => {
  expect(extractTicketFacts('Priority is not working well. Please fix ASAP.')).toEqual({
    version: null, deployment: null, interface: null, scope: null, afterUpgrade: false, documents: [], messages: [], codes: [], partial: null, errorHint: null,
  })
})

test('reads a partial failure and an unquoted error description', () => {
  const f = extractTicketFacts('The interface report shows errors only on about 40 of 900 lines. Error mentions transaction date. 25.1 cloud.')
  expect(f.partial).toEqual({ failed: 40, total: 900 })
  expect(f.errorHint).toBe('transaction date')
})

test('Hebrew partial failure and error description', () => {
  const f = extractTicketFacts('נכשלות 12 מתוך 300 שורות. השגיאה מדברת על תאריך ערך.')
  expect(f.partial).toEqual({ failed: 12, total: 300 })
  expect(f.errorHint).toBe('תאריך ערך')
})
