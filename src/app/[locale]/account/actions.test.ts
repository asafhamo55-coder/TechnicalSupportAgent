import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
const updateUser = vi.fn()
const db = { auth: { getUser, updateUser } }
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => db }))

import { setPassword } from './actions'

const GOOD = 'correct-horse-battery'

function form(password: string | null, confirm: string | null = password) {
  const f = new FormData()
  if (password !== null) f.set('password', password)
  if (confirm !== null) f.set('confirm', confirm)
  return f
}

describe('setPassword', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    updateUser.mockReset().mockResolvedValue({ error: null })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('saves the password for the allowed user', async () => {
    expect(await setPassword({}, form(GOOD))).toEqual({ ok: true })
    expect(updateUser).toHaveBeenCalledWith({ password: GOOD })
  })

  it('returns auth for a signed-out caller, before validating or writing', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await setPassword({}, form('x'))).toEqual({ ok: false, error: 'auth', signedOut: true })
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('returns auth (does not throw) for a signed-in user who is not allowed', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await setPassword({}, form(GOOD))).toEqual({ ok: false, error: 'auth', signedOut: true })
    expect(updateUser).not.toHaveBeenCalled()
  })

  it.each([
    ['too short', form('ab'), ['password']],
    ['missing password', form(null, GOOD), ['password']],
    ['mismatch', form(GOOD, GOOD + 'x'), ['confirm']],
  ])('returns invalid with field paths: %s', async (_name, f, fields) => {
    expect(await setPassword({}, f)).toEqual({ ok: false, error: 'invalid', fields })
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('returns failed without leaking the provider message when the update errors', async () => {
    updateUser.mockResolvedValue({ error: { message: 'weak password: secret detail' } })
    const r = await setPassword({}, form(GOOD))
    expect(r).toEqual({ ok: false, error: 'failed' })
  })

  it.each([
    ['getUser rejects', () => getUser.mockRejectedValue(new Error('network'))],
    ['updateUser rejects', () => updateUser.mockRejectedValue(new Error('network'))],
  ])('never rejects: %s', async (_name, arrange) => {
    arrange()
    await expect(setPassword({}, form(GOOD))).resolves.toEqual({ ok: false, error: 'failed' })
  })
})
