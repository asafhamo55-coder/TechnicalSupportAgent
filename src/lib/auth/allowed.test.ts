import { expect, test } from 'vitest'
import { isAllowedEmail } from './allowed'

test('only the configured email', () => {
  expect(isAllowedEmail(' Asaf@X.com ', 'asaf@x.com')).toBe(true)
  expect(isAllowedEmail('other@x.com', 'asaf@x.com')).toBe(false)
  expect(isAllowedEmail(undefined, 'asaf@x.com')).toBe(false)
  expect(isAllowedEmail('asaf@x.com', '')).toBe(false)
})

test('missing allowed email denies everyone', () => {
  expect(isAllowedEmail('asaf@x.com', undefined)).toBe(false)
  expect(isAllowedEmail('', '')).toBe(false)
  expect(isAllowedEmail('   ', '   ')).toBe(false)
})
