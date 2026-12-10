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
    shape: 'unknown', since: null,
  })
})

const shape = (t: string) => extractTicketFacts(t).shape

test('failure shape: partial (N of M) wins', () => {
  expect(shape('The interface report shows errors only on about 40 of 900 lines. It worked last month.')).toBe('partial')
  expect(shape('נכשלות 12 מתוך 300 שורות')).toBe('partial')
})

test('failure shape: performance', () => {
  expect(shape('The customer balance report is very slow since last week.')).toBe('performance')
  expect(shape('הדוח "יתרות לקוחות" נתקע כבר שבוע, לפעמים 10 דקות ואז נופל. רק אצל ההנהלה.')).toBe('performance')
  expect(shape('המסך איטי מאוד')).toBe('performance')
})

test('failure shape: single user (one or some users, a known-good user exists)', () => {
  expect(shape('Only one user gets the error in Purchase Orders.')).toBe('single_user')
  expect(shape("Since yesterday some users can send documents by mail and some can't.")).toBe('single_user')
  expect(shape('A new warehouse user sees empty order lines, while her manager sees them.')).toBe('single_user')
  expect(shape('רק אצלי זה לא עובד')).toBe('single_user')
})

test('failure shape: intermittent', () => {
  expect(shape('Sometimes the invoice mail is not sent.')).toBe('intermittent')
  expect(shape('מדי פעם ההדפסה לא יוצאת')).toBe('intermittent')
  expect(shape('לפעמים המשימה לא רצה')).toBe('intermittent')
})

test('failure shape: total after a change, with when it last worked', () => {
  const he = extractTicketFacts('היי, מאז הבוקר כל החשבוניות לא יוצאות. לכל המשתמשים.')
  expect(he).toMatchObject({ shape: 'total_after_change', since: 'מאז הבוקר' })
  expect(extractTicketFacts('בחודש שעבר זה עבד. מקבלים שגיאה 406.')).toMatchObject({ shape: 'total_after_change', since: 'בחודש שעבר' })
  expect(extractTicketFacts('Our integration started failing tonight.')).toMatchObject({ shape: 'total_after_change', since: 'tonight' })
  expect(extractTicketFacts('It used to work. Mail stopped this morning for all users.')).toMatchObject({ shape: 'total_after_change', since: 'this morning' })
  expect(shape('אחרי השדרוג לגרסה 25.0 המשימות המתוזמנות הפסיקו לרוץ.')).toBe('total_after_change')
  expect(shape('The logo is missing where it used to be.')).toBe('total_after_change')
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
