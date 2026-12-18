import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
const createServerClient = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: () => createServerClient() }))
const listCases = vi.fn()
vi.mock('@/lib/cases/repo', () => ({ listCases: (...a: unknown[]) => listCases(...a) }))
const searchKnowledge = vi.fn()
vi.mock('@/lib/knowledge/search', () => ({ searchKnowledge: (...a: unknown[]) => searchKnowledge(...a) }))

import { paletteSearchAction } from './actions'

const CASE = { id: 'c1', title: 'Import fails', body: 'x', status: 'open', created_at: '2026-01-01T00:00:00Z' }
const ITEM = { itemId: 'k1', title: 'Journal import', sourceUrl: null, caseId: undefined }

describe('paletteSearchAction', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    createServerClient.mockReset().mockResolvedValue({ auth: { getUser } })
    listCases.mockReset().mockResolvedValue([CASE])
    searchKnowledge.mockReset().mockResolvedValue([ITEM])
  })

  it('returns ok with cases and knowledge titles', async () => {
    expect(await paletteSearchAction('import')).toEqual({
      ok: true,
      cases: [{ id: 'c1', title: 'Import fails', status: 'open', createdAt: CASE.created_at }],
      knowledge: [{ id: 'k1', title: 'Journal import', sourceUrl: null, caseId: null }],
    })
  })

  it('returns the auth variant for a signed-out or not-allowed user without searching', async () => {
    const auth = { ok: false, error: 'auth', signedOut: true }
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await paletteSearchAction('import')).toEqual(auth)
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await paletteSearchAction('import')).toEqual(auth)
    expect(listCases).not.toHaveBeenCalled()
    expect(searchKnowledge).not.toHaveBeenCalled()
  })

  it('returns invalid for non-string input without searching', async () => {
    expect(await paletteSearchAction(42)).toEqual({ ok: false, error: 'invalid', fields: ['query'] })
    expect(listCases).not.toHaveBeenCalled()
  })

  it('reports a failed case search as casesFailed instead of throwing', async () => {
    listCases.mockRejectedValue(new Error('relation "cases" does not exist'))
    expect(await paletteSearchAction('import')).toEqual({
      ok: true,
      cases: [],
      knowledge: [{ id: 'k1', title: 'Journal import', sourceUrl: null, caseId: null }],
      casesFailed: true,
    })
  })

  it('reports a failed knowledge search as knowledgeFailed', async () => {
    searchKnowledge.mockRejectedValue(new Error('voyage down'))
    const res = await paletteSearchAction('import')
    expect(res).toMatchObject({ ok: true, knowledge: [], knowledgeFailed: true })
  })

  it('never rejects, whichever step throws', async () => {
    createServerClient.mockRejectedValue(new Error('boom'))
    expect(await paletteSearchAction('import')).toEqual({ ok: false, error: 'failed' })
    createServerClient.mockResolvedValue({ auth: { getUser } })
    getUser.mockRejectedValue(new Error('network'))
    expect(await paletteSearchAction('import')).toEqual({ ok: false, error: 'failed' })
  })
})
