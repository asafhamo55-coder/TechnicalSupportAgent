// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const signInWithOtp = vi.fn()
const signInWithPasswordMock = vi.fn()
const createServerClient = vi.fn(async () => ({ auth: { signInWithOtp, signInWithPassword: signInWithPasswordMock } }))
vi.mock('@/lib/supabase/server', () => ({ createServerClient: () => createServerClient() }))
const redirect = vi.fn((to: string) => {
  throw Object.assign(new Error('NEXT_REDIRECT'), { digest: `NEXT_REDIRECT;replace;${to};307;` })
})
vi.mock('next/navigation', () => ({ redirect: (to: string) => redirect(to) }))
const headers = vi.fn()
vi.mock('next/headers', () => ({ headers: () => headers() }))

import { requestMagicLink, signInWithPassword } from './actions'

function form(fields: Record<string, string>): FormData {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.set(k, v)
  return f
}

beforeEach(() => {
  vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
  vi.stubEnv('APP_URL', 'https://app.example.com/')
  signInWithOtp.mockReset().mockResolvedValue({ error: null })
  signInWithPasswordMock.mockReset().mockResolvedValue({ error: null })
  createServerClient.mockClear()
  redirect.mockClear()
  headers.mockReset().mockResolvedValue(new Headers({ host: 'evil.example', 'x-forwarded-proto': 'http' }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('requestMagicLink', () => {
  it('builds the redirect from APP_URL, never the Host header (P-038)', async () => {
    const res = await requestMagicLink({ status: 'idle' }, form({ email: ' me@example.com ', locale: 'en', next: '/en/cases' }))
    expect(res).toEqual({ status: 'sent' })
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      options: { emailRedirectTo: `https://app.example.com/auth/callback?next=${encodeURIComponent('/en/cases')}` },
    })
    expect(headers).not.toHaveBeenCalled()
  })

  it('falls back to the locale home for an unsafe next', async () => {
    await requestMagicLink({ status: 'idle' }, form({ email: 'me@example.com', next: 'https://evil.example' }))
    expect(signInWithOtp.mock.calls[0][0].options.emailRedirectTo).toBe(
      `https://app.example.com/auth/callback?next=${encodeURIComponent('/he')}`,
    )
  })

  it('denies other emails before contacting Supabase', async () => {
    expect(await requestMagicLink({ status: 'idle' }, form({ email: 'x@example.com' }))).toEqual({ status: 'denied' })
    expect(await requestMagicLink({ status: 'idle' }, new FormData())).toEqual({ status: 'denied' })
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('returns error when Supabase reports one or throws, and never rejects', async () => {
    signInWithOtp.mockResolvedValueOnce({ error: { message: 'rate limited' } })
    expect(await requestMagicLink({ status: 'idle' }, form({ email: 'me@example.com' }))).toEqual({ status: 'error' })
    signInWithOtp.mockRejectedValueOnce(new Error('network'))
    expect(await requestMagicLink({ status: 'idle' }, form({ email: 'me@example.com' }))).toEqual({ status: 'error' })
  })
})

describe('signInWithPassword', () => {
  it('redirects to the safe next path on success', async () => {
    await expect(
      signInWithPassword({ status: 'idle' }, form({ email: 'me@example.com', password: 'pw', locale: 'en', next: '/en/x' })),
    ).rejects.toThrow('NEXT_REDIRECT')
    expect(redirect).toHaveBeenCalledWith('/en/x')
  })

  it('denies other emails without contacting Supabase', async () => {
    expect(await signInWithPassword({ status: 'idle' }, form({ email: 'x@example.com', password: 'pw' }))).toEqual({
      status: 'denied',
    })
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('returns invalid on bad credentials, a missing password, or a thrown error', async () => {
    signInWithPasswordMock.mockResolvedValueOnce({ error: { message: 'bad' } })
    expect(await signInWithPassword({ status: 'idle' }, form({ email: 'me@example.com', password: 'pw' }))).toEqual({
      status: 'invalid',
    })
    expect(await signInWithPassword({ status: 'idle' }, form({ email: 'me@example.com' }))).toEqual({ status: 'invalid' })
    signInWithPasswordMock.mockRejectedValueOnce(new Error('network'))
    expect(await signInWithPassword({ status: 'idle' }, form({ email: 'me@example.com', password: 'pw' }))).toEqual({
      status: 'invalid',
    })
    expect(redirect).not.toHaveBeenCalled()
  })
})
