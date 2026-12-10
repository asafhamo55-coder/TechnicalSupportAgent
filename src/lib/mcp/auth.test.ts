import { expect, test } from 'vitest'
import { isValidMcpKey } from './auth'

const SECRET = 'a'.repeat(20) + 'B'.repeat(20) // 40 chars

test('accepts only the exact secret', () => {
  expect(isValidMcpKey(SECRET, SECRET)).toBe(true)
  expect(isValidMcpKey(SECRET.slice(0, -1) + 'x', SECRET)).toBe(false)
  expect(isValidMcpKey(SECRET + 'x', SECRET)).toBe(false)
  expect(isValidMcpKey('', SECRET)).toBe(false)
})

test('rejects when the secret is unset or too short', () => {
  expect(isValidMcpKey('anything', undefined)).toBe(false)
  expect(isValidMcpKey('short', 'short')).toBe(false)
  expect(isValidMcpKey('x'.repeat(31), 'x'.repeat(31))).toBe(false)
})
