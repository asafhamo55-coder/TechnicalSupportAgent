import { beforeEach, expect, test, vi } from 'vitest'

const signOut = vi.fn(async () => ({ error: null }))
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`)
})
let user: { id: string; email: string } | null = { id: 'u1', email: 'me@example.com' }
const getUser = vi.fn(async () => ({ data: { user } }))
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser, signOut } }) }))
vi.mock('next/navigation', () => ({ redirect: (url: string) => redirect(url) }))

const { signOutAction } = await import('./sign-out')

const form = (locale?: string) => {
  const f = new FormData()
  if (locale) f.set('locale', locale)
  return f
}

beforeEach(() => {
  vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
  user = { id: 'u1', email: 'me@example.com' }
  getUser.mockClear()
  signOut.mockClear()
  redirect.mockClear()
})

test('signs out, then redirects to the login page in the same language', async () => {
  await expect(signOutAction(form('en'))).rejects.toThrow('NEXT_REDIRECT /en/login')
  expect(signOut).toHaveBeenCalledTimes(1)
  expect(redirect).toHaveBeenCalledWith('/en/login')
})

test('signs out before redirecting, and falls back to Hebrew for an unknown locale', async () => {
  const order: string[] = []
  signOut.mockImplementationOnce(async () => (order.push('signOut'), { error: null }))
  redirect.mockImplementationOnce((url: string) => {
    order.push('redirect')
    throw new Error(`NEXT_REDIRECT ${url}`)
  })
  await expect(signOutAction(form('fr'))).rejects.toThrow('NEXT_REDIRECT /he/login')
  expect(order).toEqual(['signOut', 'redirect'])
})

test('a missing locale falls back to Hebrew', async () => {
  await expect(signOutAction(form())).rejects.toThrow('NEXT_REDIRECT /he/login')
})

test('a sign-out error is logged and the user still lands on the login page', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  signOut.mockImplementationOnce(async () => ({ error: { message: 'network down' } }) as never)
  await expect(signOutAction(form('en'))).rejects.toThrow('NEXT_REDIRECT /en/login')
  expect(log).toHaveBeenCalledWith('sign out failed', 'network down')
  log.mockRestore()
})

test('a thrown sign-out is caught and logged; only the redirect escapes', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  signOut.mockImplementationOnce(async () => {
    throw new Error('boom')
  })
  await expect(signOutAction(form('en'))).rejects.toThrow('NEXT_REDIRECT /en/login')
  expect(redirect).toHaveBeenCalledWith('/en/login')
  expect(log).toHaveBeenCalledTimes(1)
  log.mockRestore()
})

test('no session: sign-out is still called (harmless), then the login page', async () => {
  user = null
  await expect(signOutAction(form('en'))).rejects.toThrow('NEXT_REDIRECT /en/login')
  expect(signOut).toHaveBeenCalledTimes(1)
})

test('a session that is not the allowed user is still ended', async () => {
  user = { id: 'u2', email: 'stranger@example.com' }
  await expect(signOutAction(form('he'))).rejects.toThrow('NEXT_REDIRECT /he/login')
  expect(signOut).toHaveBeenCalledTimes(1)
})

test('signs out without first reading the session, so an unreadable session (expired token, network) never leaves cookies', async () => {
  await expect(signOutAction(form('he'))).rejects.toThrow('NEXT_REDIRECT /he/login')
  expect(signOut).toHaveBeenCalledTimes(1)
})
