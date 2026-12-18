import { expect, test } from 'vitest'
import { splitBidiRuns } from './bidi'

const ltr = (text: string) => splitBidiRuns(text).filter((r) => r.ltr).map((r) => r.text)

test('text without Hebrew is one plain run', () => {
  expect(splitBidiRuns('Error 535 5.7.3 / 5.7.139')).toEqual([{ text: 'Error 535 5.7.3 / 5.7.139' }])
  expect(splitBidiRuns('')).toEqual([])
})

test('isolates a code sequence inside Hebrew as one run', () => {
  expect(ltr('השרת מחזיר 535 5.7.3 / 5.7.139 בשליחה.')).toEqual(['535 5.7.3 / 5.7.139'])
})

test('a Hebrew parenthesis around Latin text stays outside the run; a Latin one stays inside', () => {
  expect(ltr('Gmail/Office 365 (דרך Priority Connect)')).toEqual(['Gmail/Office 365', 'Priority Connect'])
  expect(ltr('בודקים את ODATA (REST) בשרת')).toEqual(['ODATA (REST)'])
})

test('keeps every character, in order', () => {
  const text = 'לחצו על Mail Options, ואז בחרו Office 365 (OAuth2) ושמרו.'
  expect(splitBidiRuns(text).map((r) => r.text).join('')).toBe(text)
})

test('a quoted Hebrew button name with Latin text becomes one quoted unit', () => {
  const runs = splitBidiRuns('לוחצים ב"נתח ב-Claude". וזהו')
  const quoted = runs.find((r) => r.quoted)
  expect(quoted?.text).toBe('"נתח ב-Claude"')
  expect(quoted?.children?.filter((r) => r.ltr).map((r) => r.text)).toEqual(['Claude'])
  expect(runs.map((r) => r.text).join('')).toBe('לוחצים ב"נתח ב-Claude". וזהו')
})

test('gershayim inside a Hebrew word never open a quote', () => {
  expect(splitBidiRuns('קבצי שב"א ו"Gmail" בלבד').some((r) => r.quoted)).toBe(false)
})
