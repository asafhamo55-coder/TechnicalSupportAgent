import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser } }) }))
const analyzeTicket = vi.fn()
vi.mock('./analyze', () => ({ analyzeTicket: (...a: unknown[]) => analyzeTicket(...a) }))

import { analyzeTicketAction } from './analyze-action'

const TEXT = 'Journal import fails on 40 of 900 lines, error mentions transaction date.'
const AUTH = { ok: false, error: 'auth', signedOut: true }
const FAILED = { ok: false, error: 'failed' }

describe('analyzeTicketAction', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    analyzeTicket.mockReset().mockResolvedValue({ ok: false, reason: 'refusal' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('passes the ticket and locale to analyzeTicket for the allowed user', async () => {
    await analyzeTicketAction({ text: TEXT, locale: 'he' })
    expect(analyzeTicket).toHaveBeenCalledWith({ text: TEXT, locale: 'he' })
  })

  it('returns the success payload unchanged', async () => {
    const ok = { ok: true, analysis: { hypotheses: [] }, sources: [] }
    analyzeTicket.mockResolvedValue(ok)
    expect(await analyzeTicketAction({ text: TEXT, locale: 'en' })).toEqual(ok)
  })

  it('returns the plain failed variant for every analysis failure, logging the reason server-side only', async () => {
    for (const reason of ['no_key', 'refusal', 'too_long', 'unparseable', 'error']) {
      analyzeTicket.mockResolvedValue({ ok: false, reason })
      const res = await analyzeTicketAction({ text: TEXT, locale: 'en' })
      expect(res).toStrictEqual(FAILED)
      expect(console.error).toHaveBeenLastCalledWith(expect.any(String), reason)
    }
  })

  it('returns the auth variant for a signed-out or not-allowed user without calling Claude', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await analyzeTicketAction({ text: TEXT, locale: 'en' })).toEqual(AUTH)
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await analyzeTicketAction({ text: TEXT, locale: 'en' })).toEqual(AUTH)
    expect(analyzeTicket).not.toHaveBeenCalled()
  })

  it('checks auth before validating input', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await analyzeTicketAction(42)).toEqual(AUTH)
  })

  it('rejects tickets under 40 characters and malformed input as invalid', async () => {
    const invalid = (fields: string[]) => ({ ok: false, error: 'invalid', fields })
    expect(await analyzeTicketAction({ text: '   printer broken, help please     ', locale: 'en' })).toEqual(invalid(['text']))
    expect(await analyzeTicketAction({ locale: 'en' })).toEqual(invalid(['text']))
    expect(await analyzeTicketAction({ text: { text: TEXT } })).toEqual(invalid(['text']))
    expect(await analyzeTicketAction(TEXT)).toEqual(invalid(['']))
    expect(await analyzeTicketAction(undefined)).toEqual(invalid(['']))
    expect(analyzeTicket).not.toHaveBeenCalled()
  })

  it('never throws', async () => {
    analyzeTicket.mockRejectedValue(new Error('boom'))
    await expect(analyzeTicketAction({ text: TEXT, locale: 'en' })).resolves.toStrictEqual(FAILED)
    getUser.mockRejectedValue(new Error('cookies'))
    await expect(analyzeTicketAction({ text: TEXT, locale: 'en' })).resolves.toStrictEqual(FAILED)
  })

  it('treats an unknown or missing locale as English', async () => {
    await analyzeTicketAction({ text: TEXT, locale: 'fr' })
    expect(analyzeTicket).toHaveBeenLastCalledWith({ text: TEXT, locale: 'en' })
    await analyzeTicketAction({ text: TEXT })
    expect(analyzeTicket).toHaveBeenLastCalledWith({ text: TEXT, locale: 'en' })
  })
})
