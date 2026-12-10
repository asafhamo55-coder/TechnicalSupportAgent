import { expect, test } from 'vitest'
import { safeNextPath } from './next-path'

test('keeps in-app locale paths', () => {
  expect(safeNextPath('/en/cases/1')).toBe('/en/cases/1')
  expect(safeNextPath('/he')).toBe('/he')
})

test('rejects external and protocol-relative targets', () => {
  expect(safeNextPath('//evil.com')).toBe('/he')
  expect(safeNextPath('https://evil.com')).toBe('/he')
  expect(safeNextPath('/\\evil.com')).toBe('/he')
  expect(safeNextPath(null)).toBe('/he')
  expect(safeNextPath('/fr/x')).toBe('/he')
})
