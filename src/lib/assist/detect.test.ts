import { expect, test } from 'vitest'
import { detectCategories } from './detect'

test('English email ticket with SMTP error', () => {
  expect(detectCategories('Invoices stopped sending by mail, error 535 5.7.3')[0]).toBe('email')
})

test('Hebrew email ticket', () => {
  expect(detectCategories('המיילים לא נשלחים מפריוריטי מאז יום שני')[0]).toBe('email')
})

test('Hebrew TTS ticket', () => {
  expect(detectCategories('ה-TTS לא מריץ משימות מתוזמנות')[0]).toBe('tts')
})

test('printing and Word templates', () => {
  expect(detectCategories('The Word template for the invoice printout is missing the logo')[0]).toBe('printing')
})

test('login and license messages', () => {
  expect(detectCategories('Users get "Too many concurrent users or license expired" at login')).toEqual(expect.arrayContaining(['licensing']))
})

test('Israeli tax authority allocation number', () => {
  expect(detectCategories('שגיאה 406 בבקשת מספר הקצאה מרשות המסים')[0]).toBe('tax_authority')
})

test('no match returns empty and short text returns empty', () => {
  expect(detectCategories('hello there, something is weird')).toEqual([])
  expect(detectCategories('mail')).toEqual([])
})

test('returns at most two categories, strongest first', () => {
  const r = detectCategories('After the upgrade to 25.1 the TTS stopped sending emails via SMTP')
  expect(r.length).toBeLessThanOrEqual(2)
  expect(r).toContain('email')
})
