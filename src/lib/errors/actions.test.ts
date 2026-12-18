import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
const db = { auth: { getUser } }
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => db }))
const recordError = vi.fn()
vi.mock('./report', () => ({ recordError: (...a: unknown[]) => recordError(...a) }))

import { reportClientErrorAction } from './actions'

const INPUT = { message: 'boom', route: '/en/cases', ref: 'abc123' }

describe('reportClientErrorAction', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    recordError.mockReset().mockResolvedValue({})
  })

  it('records the error for the allowed user with their client', async () => {
    expect(await reportClientErrorAction(INPUT)).toEqual({ ok: true })
    expect(recordError).toHaveBeenCalledWith({ ...INPUT, source: 'client' }, { db })
  })

  it('drops the call for a signed-out caller without logging anything', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await reportClientErrorAction(INPUT)).toEqual({ ok: false, error: 'auth', signedOut: true })
    expect(recordError).not.toHaveBeenCalled()
  })

  it('drops the call for a user who is not the allowed one', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await reportClientErrorAction(INPUT)).toEqual({ ok: false, error: 'auth', signedOut: true })
    expect(recordError).not.toHaveBeenCalled()
  })

  it('checks the user before validating input', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await reportClientErrorAction(null)).toEqual({ ok: false, error: 'auth', signedOut: true })
  })

  it('rejects malformed input with the offending field paths', async () => {
    expect(await reportClientErrorAction({ message: 42, ref: [] })).toEqual({
      ok: false,
      error: 'invalid',
      fields: ['message', 'ref'],
    })
    expect(await reportClientErrorAction('nope')).toEqual({ ok: false, error: 'invalid', fields: ['input'] })
    expect(recordError).not.toHaveBeenCalled()
  })

  it('ignores fields other than message, route and ref', async () => {
    await reportClientErrorAction({ ...INPUT, stack: 'secret', source: 'server' })
    expect(recordError).toHaveBeenCalledWith({ ...INPUT, source: 'client' }, { db })
  })

  it('never throws', async () => {
    getUser.mockRejectedValue(new Error('cookies'))
    expect(await reportClientErrorAction(INPUT)).toEqual({ ok: false, error: 'failed' })
    getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    recordError.mockRejectedValue(new Error('boom'))
    expect(await reportClientErrorAction(INPUT)).toEqual({ ok: false, error: 'failed' })
  })
})
