import { expect, test } from 'vitest'
import en from '../../messages/en.json'
import he from '../../messages/he.json'

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? keys(v, `${p}${k}.`) : [`${p}${k}`]))

test('he and en have identical keys', () => {
  expect(keys(he).sort()).toEqual(keys(en).sort())
})
