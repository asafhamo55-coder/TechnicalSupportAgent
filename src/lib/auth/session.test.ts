import { expect, test } from 'vitest'
import { requireAllowedUser } from './allowed'
import { isNotSignedInError, isSignedOut, NotSignedInError, orSignedOut, SIGNED_OUT } from './session'
import { loginHref } from './next-path'

test('a missing user throws NotSignedInError (message unchanged)', () => {
  expect(() => requireAllowedUser(null, 'a@b.c')).toThrow(NotSignedInError)
  expect(() => requireAllowedUser(null, 'a@b.c')).toThrow('Not signed in')
})

test('orSignedOut turns an expired session into a result and rethrows anything else', async () => {
  expect(await orSignedOut(async () => requireAllowedUser(null, 'a@b.c'))).toEqual(SIGNED_OUT)
  expect(await orSignedOut(async () => 42)).toBe(42)
  await expect(orSignedOut(async () => requireAllowedUser({ id: 'u', email: 'x@y.z' }, 'a@b.c'))).rejects.toThrow('Not allowed')
  expect(isNotSignedInError(new Error('Not signed in'))).toBe(true)
  expect(isSignedOut({ signedOut: true })).toBe(true)
  expect(isSignedOut({ caseId: 'c' })).toBe(false)
})

test('loginHref comes back to the current page, never to an outside or login URL', () => {
  expect(loginHref('en', '/en/cases/new')).toBe('/en/login?next=%2Fen%2Fcases%2Fnew')
  expect(loginHref('he', '//evil.com')).toBe('/he/login?next=%2Fhe')
  expect(loginHref('he', '/he/login')).toBe('/he/login?next=%2Fhe')
  expect(loginHref('en', null)).toBe('/en/login?next=%2Fen')
})
