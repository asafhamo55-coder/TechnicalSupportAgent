import { expect, test } from 'vitest'
import { bestPassage, bestPassageWithHighlight } from './passage'

const CHUNK = `shows the results of the file parse. The form should show all properties. You can delete properties.
Transaction and reference dates must fall in an open fiscal period. If the transaction date is in a closed period, the line is rejected.
Use the -stackerr option to record errors per line.`

test('returns the sentences that answer the query, starting at a sentence boundary', () => {
  const p = bestPassage(CHUNK, 'journal entry import fails, error mentions transaction date')
  expect(p.startsWith('Transaction and reference dates')).toBe(true)
  expect(p).toContain('closed period')
  expect(p).not.toContain('shows the results')
})

test('falls back to the start of the text when nothing matches, at most maxChars', () => {
  expect(bestPassage(CHUNK, 'zzz qqq', 60).length).toBeLessThanOrEqual(61)
})

const Q = 'journal entry import fails, error mentions transaction date'

test('highlight is the single best-answering sentence, verbatim inside the passage', () => {
  const r = bestPassageWithHighlight(CHUNK, Q)
  expect(r.highlight).toBe('If the transaction date is in a closed period, the line is rejected.')
  expect(r.passage).toContain(r.highlight)
  expect(r.passage.startsWith('Transaction and reference dates')).toBe(true)
})

test('the passage stays in the highlight paragraph and on sentence boundaries', () => {
  const r = bestPassageWithHighlight(CHUNK, Q)
  expect(r.passage).not.toContain('shows the results')
  expect(r.passage).not.toContain('-stackerr')
  expect(r.passage.endsWith('.')).toBe(true)
})

test('context sentences are added around the highlight within maxChars, whole sentences only', () => {
  const para = 'Alpha one is first. Bravo two is second. The closed period blocks the transaction date here. Delta four follows. Echo five ends it.'
  const r = bestPassageWithHighlight(para, 'closed period transaction', 120)
  expect(r.highlight).toBe('The closed period blocks the transaction date here.')
  expect(r.passage.length).toBeLessThanOrEqual(120)
  expect(r.passage).toContain(r.highlight)
  expect(r.passage).toMatch(/^[A-Z].*\.$/)
  expect(r.passage).toContain('Delta four follows.')
  const tight = bestPassageWithHighlight(para, 'closed period transaction', 55)
  expect(tight.passage).toBe('The closed period blocks the transaction date here.')
})

test('Hebrew: highlight and passage', () => {
  const he = 'הגדרות כלליות של המערכת.\nכאשר תאריך התנועה נמצא בתקופה סגורה, השורה נדחית. יש לפתוח את התקופה ולטעון שוב.'
  const r = bestPassageWithHighlight(he, 'שגיאה בטעינה תאריך התנועה תקופה סגורה')
  expect(r.highlight).toBe('כאשר תאריך התנועה נמצא בתקופה סגורה, השורה נדחית.')
  expect(r.passage).toBe('כאשר תאריך התנועה נמצא בתקופה סגורה, השורה נדחית. יש לפתוח את התקופה ולטעון שוב.')
})

test('an error code counts more than words', () => {
  const t = 'Mail errors are common in setup.\n\nThe reply 535 5.7.3 means basic authentication is disabled. Switch to OAuth.'
  expect(bestPassageWithHighlight(t, 'mail error 535 5.7.3').highlight).toBe('The reply 535 5.7.3 means basic authentication is disabled.')
})

test('no match: passage from the start, empty highlight; bestPassage returns the same passage', () => {
  const r = bestPassageWithHighlight(CHUNK, 'zzz qqq', 60)
  expect(r.highlight).toBe('')
  expect(r.passage.length).toBeLessThanOrEqual(61)
  expect(bestPassage(CHUNK, Q)).toBe(bestPassageWithHighlight(CHUNK, Q).passage)
})

test('an over-long best sentence is cut, and the highlight is still inside the passage', () => {
  const long = `The transaction date ${'is checked against the period and '.repeat(20)}rejected.`
  const r = bestPassageWithHighlight(long, 'transaction date', 100)
  expect(r.passage.length).toBeLessThanOrEqual(101)
  expect(r.passage).toContain(r.highlight)
})

test('a step in a list is shown with its lead-in line and neighbouring steps, line breaks kept', () => {
  const t = `General notes about mail.
To switch the mail method to OAuth:
1. Open Mail Options.
2. Choose OAuth and sign in with the Microsoft account.
3. Run Send Test Message as the same user.
Other unrelated text.`
  const r = bestPassageWithHighlight(t, 'how do I sign in with OAuth for the Microsoft account', 300)
  expect(r.highlight).toBe('2. Choose OAuth and sign in with the Microsoft account.')
  expect(r.passage).toBe(
    'To switch the mail method to OAuth:\n1. Open Mail Options.\n2. Choose OAuth and sign in with the Microsoft account.\n3. Run Send Test Message as the same user.',
  )
})

test('a highlight that leans on the sentence before it ("This means...") is shown with it', () => {
  const t = 'The reply code is 535 5.7.3 from Office 365. This means basic authentication was disabled by Microsoft for the tenant.'
  const r = bestPassageWithHighlight(t, 'basic authentication disabled tenant', 200)
  expect(r.highlight).toBe('This means basic authentication was disabled by Microsoft for the tenant.')
  expect(r.passage.startsWith('The reply code is 535 5.7.3')).toBe(true)
})

test('Hebrew words match with their prefixes, and English synonyms of Hebrew query words count', () => {
  const he = 'כללי.\nבדוחות הכבדים יש להגביל את טווח התאריכים.'
  expect(bestPassageWithHighlight(he, 'הדוח כבד').highlight).toBe('בדוחות הכבדים יש להגביל את טווח התאריכים.')
  const en = 'Intro text here.\n\nUser privileges are set per form in the privileges program.'
  expect(bestPassageWithHighlight(en, 'אין הרשאות לטופס').highlight).toBe('User privileges are set per form in the privileges program.')
})
