import { expect, test } from 'vitest'
import { dirFor, swapLocale } from './dir'

test('he is rtl, en is ltr', () => {
  expect(dirFor('he')).toBe('rtl')
  expect(dirFor('en')).toBe('ltr')
})

test('swapLocale replaces only the locale segment and keeps the query', () => {
  expect(swapLocale('/he/cases/42', '?status=open', 'en')).toBe('/en/cases/42?status=open')
  expect(swapLocale('/en', '', 'he')).toBe('/he')
  expect(swapLocale('/', '', 'en')).toBe('/en')
})
