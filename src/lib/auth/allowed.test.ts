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

test('requireAllowedUser accepts only the configured user', async () => {
  const { requireAllowedUser } = await import('./allowed')
  expect(requireAllowedUser({ id: 'u1', email: 'asaf@x.com' }, 'asaf@x.com')).toBe('u1')
  expect(() => requireAllowedUser({ id: 'u2', email: 'intruder@x.com' }, 'asaf@x.com')).toThrow(/Not allowed/)
  expect(() => requireAllowedUser(null, 'asaf@x.com')).toThrow(/Not signed in/)
})
