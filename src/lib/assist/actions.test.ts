import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
const createServerClient = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: () => createServerClient() }))
const searchKnowledge = vi.fn()
vi.mock('@/lib/knowledge/search', () => ({
  RELATED_PANEL_K: 3,
  searchKnowledge: (...a: unknown[]) => searchKnowledge(...a),
}))

import { relatedKnowledgeAction } from './actions'

const TEXT = 'Journal import fails on 40 of 900 lines.'
const ITEM = { id: 'i1' }

describe('relatedKnowledgeAction', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    createServerClient.mockReset().mockResolvedValue({ auth: { getUser } })
    searchKnowledge.mockReset().mockResolvedValue([ITEM])
  })

  it('searches for the allowed user with the panel k', async () => {
    expect(await relatedKnowledgeAction(TEXT)).toEqual({ ok: true, items: [ITEM] })
    expect(searchKnowledge).toHaveBeenCalledWith(TEXT, { k: 3 })
  })

  it('caps the query at 2000 characters', async () => {
    await relatedKnowledgeAction('x'.repeat(5000))
    expect((searchKnowledge.mock.calls[0][0] as string).length).toBe(2000)
  })

  it('returns the auth variant for a signed-out or not-allowed user without searching', async () => {
    const AUTH = { ok: false, error: 'auth', signedOut: true }
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await relatedKnowledgeAction(TEXT)).toEqual(AUTH)
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await relatedKnowledgeAction(TEXT)).toEqual(AUTH)
    expect(searchKnowledge).not.toHaveBeenCalled()
  })

  it('checks auth before validating input', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await relatedKnowledgeAction(42)).toEqual({ ok: false, error: 'auth', signedOut: true })
  })

  it('returns the invalid variant for non-string input without searching', async () => {
    expect(await relatedKnowledgeAction(undefined)).toEqual({ ok: false, error: 'invalid', fields: [''] })
    expect(await relatedKnowledgeAction(42)).toEqual({ ok: false, error: 'invalid', fields: [''] })
    expect(searchKnowledge).not.toHaveBeenCalled()
  })

  it('returns no items for short text without searching', async () => {
    expect(await relatedKnowledgeAction('  too short    ')).toEqual({ ok: true, items: [] })
    expect(searchKnowledge).not.toHaveBeenCalled()
  })

  it('never rejects: any thrown step becomes the failed variant', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const FAILED = { ok: false, error: 'failed' }
    searchKnowledge.mockRejectedValue(new Error('rpc'))
    await expect(relatedKnowledgeAction(TEXT)).resolves.toEqual(FAILED)
    getUser.mockRejectedValue(new Error('cookies'))
    await expect(relatedKnowledgeAction(TEXT)).resolves.toEqual(FAILED)
    createServerClient.mockRejectedValue(new Error('env'))
    await expect(relatedKnowledgeAction(TEXT)).resolves.toEqual(FAILED)
    expect(error).toHaveBeenCalledTimes(3)
    error.mockRestore()
  })
})
