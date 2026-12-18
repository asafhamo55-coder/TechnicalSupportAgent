import { expect, test } from 'vitest'
import { extraTerms, joinHebrewAbbreviations, wordForms, words } from './terms'

test('Hebrew prefixes are stripped one letter at a time, at most three, leaving at least three letters', () => {
  expect(extraTerms('בחשבוניות')).toEqual(['חשבוניות'])
  expect(extraTerms('ההרשאות')).toEqual(['הרשאות', 'רשאות'])
  expect(extraTerms('וכשהדוח')).toEqual(['כשהדוח', 'שהדוח', 'הדוח'])
  expect(extraTerms('הדוח')).toEqual(['דוח'])
  // Too short to strip, or not a prefix letter.
  expect(extraTerms('דוח')).toEqual([])
  expect(extraTerms('גרסה')).toEqual([])
})

test('a prefixed word and its bare form share a form, so they match in either direction', () => {
  const shared = (a: string, b: string) => wordForms(a).some((f) => wordForms(b).includes(f))
  expect(shared('במשתמשים', 'משתמשים')).toBe(true)
  expect(shared('המשתמשים', 'למשתמשים')).toBe(true)
  expect(shared('בממשק', 'ממשק')).toBe(true)
})

test('English plain plurals get a singular form; ss/us/is endings do not', () => {
  expect(extraTerms('invoices')).toEqual(['invoice'])
  expect(extraTerms('privileges')).toEqual(['privilege'])
  expect(extraTerms('process')).toEqual([])
  expect(extraTerms('status')).toEqual([])
  expect(extraTerms('analysis')).toEqual([])
  expect(extraTerms('bus')).toEqual([])
})

test('Hebrew abbreviations are joined, niqqud is dropped', () => {
  expect(joinHebrewAbbreviations('הדו"ח של מע״מ')).toBe('הדוח של מעמ')
  expect(joinHebrewAbbreviations('שָׁלוֹם')).toBe('שלום')
  // A real quote (space before it) is left alone.
  expect(joinHebrewAbbreviations('הדוח "יתרות"')).toBe('הדוח "יתרות"')
})

test('words: lower-case, codes and versions whole, Hebrew prefix glued by a hyphen dropped', () => {
  expect(words('Error 535 5.7.3 and ORA-28000 in 80040E14')).toEqual(['error', '535', '5.7.3', 'and', 'ora-28000', 'in', '80040e14'])
  expect(words('השדרוג ל-25.1 מופיע כ-Running')).toEqual(['השדרוג', '25.1', 'מופיע', 'running'])
  expect(words('בדו"ח')).toEqual(['בדוח'])
})
