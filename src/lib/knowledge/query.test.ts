import { expect, test } from 'vitest'
import { buildSearchQuery } from './query'

const texts = (q: ReturnType<typeof buildSearchQuery>, group?: number) =>
  q.terms.filter((t) => group === undefined || t.group === group).map((t) => t.text)
const groupOf = (q: ReturnType<typeof buildSearchQuery>, text: string) => q.terms.find((t) => t.text === text)?.group

test('codes and quoted messages come first, as phrases, with the highest weights', () => {
  const q = buildSearchQuery('מקבלים הודעה: "535 5.7.3 Authentication unsuccessful". גרסה 25.1 בענן.')
  expect(q.codes).toEqual(['535 5.7.3'])
  expect(q.phrases).toEqual(['535 5.7.3 Authentication unsuccessful'])
  expect(q.terms[0]).toEqual({ text: '535 5.7.3', group: 0, weight: 3, kind: 'code' })
  expect(q.terms[1]).toEqual({ text: '535 5.7.3 authentication unsuccessful', group: 1, weight: 2, kind: 'phrase' })
})

test('greetings, filler, versions and plain numbers are dropped; HTTP status codes are kept', () => {
  const q = buildSearchQuery('היי, תודה רבה! דחוף. Hi please help ASAP, since yesterday we got HTTP 429 on 900 lines in 26.1')
  expect(q.keywords).toEqual(expect.arrayContaining(['429', 'http', 'lines']))
  for (const w of ['היי', 'תודה', 'דחוף', 'hi', 'please', 'asap', 'yesterday', '900', '26.1']) expect(texts(q)).not.toContain(w)
})

test('a stopword with a Hebrew prefix is still a stopword', () => {
  const q = buildSearchQuery('לכל המשתמשים ושלום')
  expect(texts(q)).not.toContain('לכל')
  expect(texts(q)).not.toContain('ושלום')
})

test('Hebrew words get their prefix-stripped forms in the same group, at a lower weight', () => {
  const q = buildSearchQuery('השגיאה מופיעה בממשק')
  const g = groupOf(q, 'בממשק')
  expect(g).toBeDefined()
  expect(texts(q, g)).toEqual(expect.arrayContaining(['בממשק', 'ממשק', 'משק']))
  const word = q.terms.find((t) => t.text === 'בממשק')!
  const form = q.terms.find((t) => t.text === 'ממשק')!
  expect(form.kind).toBe('form')
  expect(form.weight).toBeLessThan(word.weight)
})

test('Priority synonyms bridge Hebrew and English, in both directions', () => {
  const he = buildSearchQuery('אין הרשאות לטופס והדוח לא עולה')
  expect(texts(he, groupOf(he, 'הרשאות'))).toEqual(expect.arrayContaining(['permissions', 'privileges']))
  expect(texts(he, groupOf(he, 'לטופס'))).toEqual(expect.arrayContaining(['form', 'טופס']))
  expect(texts(he, groupOf(he, 'והדוח'))).toEqual(expect.arrayContaining(['report', 'דוח']))

  const en = buildSearchQuery('The status of the procedure in the interface')
  expect(texts(en, groupOf(en, 'status'))).toContain('סטטוס')
  expect(texts(en, groupOf(en, 'procedure'))).toContain('תוכנית')
  expect(texts(en, groupOf(en, 'interface'))).toContain('ממשק')
  expect(en.terms.find((t) => t.text === 'ממשק')?.kind).toBe('synonym')
})

test('multi-word concepts are matched as phrases and take their words', () => {
  const q = buildSearchQuery('A user can open Purchase Orders but the order lines are empty')
  const g = groupOf(q, 'purchase')
  expect(texts(q, g)).toEqual(expect.arrayContaining(['purchase', 'orders', 'הזמנת רכש']))
  // "order" (a separate word in the ticket) is its own concept; "orders" is not counted twice.
  expect(q.terms.find((t) => t.text === 'order' && t.kind === 'word')?.group).not.toBe(g)
  expect(q.terms.filter((t) => t.text === 'orders' && t.kind === 'word')).toHaveLength(1)
})

test('Hebrew abbreviations are joined before matching', () => {
  const q = buildSearchQuery('הדו"ח לא מציג מע"מ')
  expect(texts(q)).toEqual(expect.arrayContaining(['הדוח', 'דוח', 'report', 'vat']))
  expect(q.phrases).toEqual([])
})

test('the number of concepts is capped, most telling first', () => {
  const long = Array.from({ length: 80 }, (_, i) => `word${i}x`).join(' ')
  const q = buildSearchQuery(`MAXREPTIME ${long}`, { maxGroups: 10 })
  expect(new Set(q.terms.map((t) => t.group)).size).toBe(10)
  expect(q.keywords[0]).toBe('maxreptime')
})

test('websearch carries every term, phrases quoted, for the legacy keyword function', () => {
  const q = buildSearchQuery('"Too many concurrent users" בכניסה')
  expect(q.websearch).toContain('"too many concurrent users"')
  expect(q.websearch).toContain('כניסה')
  expect(q.websearch).toContain('login')
})

test('an empty or filler-only ticket gives no terms', () => {
  expect(buildSearchQuery('').terms).toEqual([])
  expect(buildSearchQuery('היי, תודה!').terms).toEqual([])
})
