import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser } }) }))
const analyzeTicket = vi.fn()
vi.mock('./analyze', () => ({ analyzeTicket: (...a: unknown[]) => analyzeTicket(...a) }))

import { analyzeTicketAction } from './analyze-action'

const TEXT = 'Journal import fails on 40 of 900 lines, error mentions transaction date.'

describe('analyzeTicketAction', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    analyzeTicket.mockReset().mockResolvedValue({ ok: false, reason: 'refusal' })
  })

  it('passes the ticket and locale to analyzeTicket for the allowed user', async () => {
    expect(await analyzeTicketAction(TEXT, 'he')).toEqual({ ok: false, reason: 'refusal' })
    expect(analyzeTicket).toHaveBeenCalledWith({ text: TEXT, locale: 'he' })
  })

  it('denies anyone else without calling Claude', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await analyzeTicketAction(TEXT, 'en')).toEqual({ ok: false, reason: 'error' })
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await analyzeTicketAction(TEXT, 'en')).toEqual({ ok: false, reason: 'error' })
    expect(analyzeTicket).not.toHaveBeenCalled()
  })

  it('rejects tickets under 40 characters', async () => {
    expect(await analyzeTicketAction('   printer broken, help please     ', 'en')).toEqual({ ok: false, reason: 'error' })
    expect(analyzeTicket).not.toHaveBeenCalled()
  })

  it('never throws', async () => {
    analyzeTicket.mockRejectedValue(new Error('boom'))
    expect(await analyzeTicketAction(TEXT, 'en')).toEqual({ ok: false, reason: 'error' })
    getUser.mockRejectedValue(new Error('cookies'))
    expect(await analyzeTicketAction(TEXT, 'en')).toEqual({ ok: false, reason: 'error' })
  })

  it('treats an unknown locale as English', async () => {
    await analyzeTicketAction(TEXT, 'fr' as 'en')
    expect(analyzeTicket).toHaveBeenCalledWith({ text: TEXT, locale: 'en' })
  })
})
