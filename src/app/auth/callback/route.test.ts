// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { NextRequest } from 'next/server'

const auth = {
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
}
const createServerClient = vi.fn(async () => ({ auth }))
vi.mock('@/lib/supabase/server', () => ({ createServerClient: () => createServerClient() }))
vi.mock('@/lib/auth/allowed', () => ({ isAllowedEmail: (e: string | undefined) => e === 'me@example.com' }))

import { GET } from './route'

const call = (qs: string) => GET(new NextRequest(`https://app.test/auth/callback?${qs}`))
const target = (res: Response) => {
  const u = new URL(res.headers.get('location')!)
  return u.pathname + u.search
}

beforeEach(() => {
  auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: null })
  auth.verifyOtp.mockResolvedValue({ data: {}, error: null })
  auth.getUser.mockResolvedValue({ data: { user: { email: 'me@example.com' } }, error: null })
  auth.signOut.mockResolvedValue({ error: null })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.clearAllMocks())

test('a valid magic-link code signs in and goes to next, uncached', async () => {
  const res = await call('code=abc&next=/en/cases')
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc')
  expect(res.status).toBe(307)
  expect(target(res)).toBe('/en/cases')
  expect(res.headers.get('cache-control')).toBe('no-store')
})

test('a valid token_hash link verifies the OTP with its type', async () => {
  const res = await call('token_hash=th&type=magiclink')
  expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'th', type: 'magiclink' })
  expect(target(res)).toBe('/he')
})

test('an expired or reused code redirects with error=expired and logs the detail', async () => {
  auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: new Error('code expired') })
  const res = await call('code=old&next=/en')
  expect(target(res)).toBe('/en/login?error=expired')
  expect(res.headers.get('cache-control')).toBe('no-store')
  expect(auth.getUser).not.toHaveBeenCalled()
  expect(console.error).toHaveBeenCalled()
})

test('a rejected token_hash redirects with error=expired', async () => {
  auth.verifyOtp.mockResolvedValue({ data: {}, error: new Error('Token has expired or is invalid') })
  expect(target(await call('token_hash=th&type=email'))).toBe('/he/login?error=expired')
})

test('an unknown type is an invalid link and never reaches Supabase', async () => {
  const res = await call('token_hash=th&type=bogus')
  expect(target(res)).toBe('/he/login?error=invalid')
  expect(createServerClient).not.toHaveBeenCalled()
})

test('a link with no credentials is invalid', async () => {
  expect(target(await call('token_hash=th'))).toBe('/he/login?error=invalid')
  expect(target(await call('next=/en'))).toBe('/en/login?error=invalid')
})

test('a user who is not allowed is signed out and denied', async () => {
  auth.getUser.mockResolvedValue({ data: { user: { email: 'other@example.com' } }, error: null })
  const res = await call('code=abc')
  expect(auth.signOut).toHaveBeenCalled()
  expect(target(res)).toBe('/he/login?error=denied')
})

test('an unexpected failure is logged and redirects instead of throwing', async () => {
  auth.exchangeCodeForSession.mockRejectedValue(new Error('network down'))
  const res = await call('code=abc')
  expect(target(res)).toBe('/he/login?error=expired')
  expect(console.error).toHaveBeenCalled()
})

test('an unsafe next falls back to the default locale', async () => {
  expect(target(await call('code=abc&next=https://evil.test'))).toBe('/he')
})
