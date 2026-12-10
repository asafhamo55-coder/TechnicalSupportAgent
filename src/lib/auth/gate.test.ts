import { expect, test } from 'vitest'
import { loginRedirect } from './gate'

test('unauthenticated users go to the login page of their locale', () => {
  expect(loginRedirect('/he/cases', false)).toBe('/he/login')
  expect(loginRedirect('/en', false)).toBe('/en/login')
})

test('login page and authenticated users pass through', () => {
  expect(loginRedirect('/he/login', false)).toBeNull()
  expect(loginRedirect('/en/cases/1', true)).toBeNull()
})

test('paths without a locale default to Hebrew login', () => {
  expect(loginRedirect('/', false)).toBe('/he/login')
})
