import { beforeEach, expect, test, vi } from 'vitest'

const signOut = vi.fn(async () => ({ error: null }))
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`)
})
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { signOut } }) }))
vi.mock('next/navigation', () => ({ redirect: (url: string) => redirect(url) }))

const { signOutAction } = await import('./sign-out')

const form = (locale?: string) => {
  const f = new FormData()
  if (locale) f.set('locale', locale)
  return f
}

beforeEach(() => {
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
