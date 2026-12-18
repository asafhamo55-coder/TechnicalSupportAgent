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
  const g = groupOf(q, 'purchase orders')
  expect(texts(q, g)).toEqual(expect.arrayContaining(['purchase orders', 'הזמנת רכש']))
  // The phrase's words are not searched on their own: "orders" alone is in every sales article.
  expect(texts(q)).not.toContain('purchase')
  expect(q.terms.filter((t) => t.text === 'orders' && t.kind === 'word')).toHaveLength(0)
  // "order" (a separate word in the ticket) is its own concept.
  expect(q.terms.find((t) => t.text === 'order' && t.kind === 'word')?.group).not.toBe(g)
})

test('the Web and Windows user interfaces are their own concepts, not load interfaces', () => {
  const q = buildSearchQuery('נושא: בממשק ה-Web אי אפשר להקליט מחדש מקרו שעבד בממשק החלונאי')
  const web = groupOf(q, 'ממשק web')
  const win = groupOf(q, 'ממשק החלונאי')
  expect(web).toBeDefined()
  expect(win).toBeDefined()
  expect(texts(q, web)).toEqual(expect.arrayContaining(['ממשק הוובי', 'web interface']))
  expect(texts(q, win)).toEqual(expect.arrayContaining(['ממשק החלונות', 'windows client']))
  // Neither the bare word nor the load-interface synonyms are searched.
  for (const t of ['ממשק', 'בממשק', 'interface', 'interfaces', 'ממשקים', 'web']) expect(texts(q)).not.toContain(t)
  expect(texts(q, groupOf(q, 'מקרו'))).toContain('macro')
  for (const t of ['אי', 'מחדש']) expect(texts(q)).not.toContain(t)
})

test('generic words weigh less and are not evidence; specific ones are', () => {
  const q = buildSearchQuery('נושא: הודעת שגיאה במסך חשבונית\nהמשתמש מקבל שגיאה בממשק כשהוא מפיק חשבונית')
  const weight = (text: string) => q.terms.find((t) => t.text === text)?.weight ?? 0
  expect(weight('במסך')).toBeLessThan(weight('חשבונית'))
  const evidence = q.evidence.map((t) => t.text)
  expect(evidence).toContain('חשבונית')
  for (const t of ['במסך', 'שגיאה', 'בממשק', 'המשתמש']) expect(evidence).not.toContain(t)
})

test('a ticket of generic words only has no evidence', () => {
  expect(buildSearchQuery('יש הודעת שגיאה במסך והמשתמש לא מצליח להמשיך לעבוד בפריוריטי. נא לבדוק בהקדם').evidence).toEqual([])
})

test('links, versions and status lines of a ticket form are not search words', () => {
  const q = buildSearchQuery('נושא: מקרו לא נשמר\nגרסה: 26.1\nהדגמה: https://example.com/f/demo-video\nסטטוס: נשלחה הודעה לפונה')
  for (const t of ['example.com', 'example', 'demo', 'נשלחה', 'לפונה', '26.1']) expect(texts(q)).not.toContain(t)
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
