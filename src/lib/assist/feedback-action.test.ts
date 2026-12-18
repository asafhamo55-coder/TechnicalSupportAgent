import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
const insert = vi.fn()
const from = vi.fn(() => ({ insert }))
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser }, from }) }))

import { saveHintFeedbackAction } from './feedback-action'

const PANEL = {
  area: 'email' as const,
  secondary: null,
  confidence: 'low' as const,
  confident: false,
  reproduce: ['Log in as Dana Levi'],
  checks: [],
  questions: ['Call 050-1234567?'],
  related: ['Send Mail'],
}
const INPUT = {
  text: 'שם: Dana Levi\nדוא"ל: dana@example.co.il\nהמשתמש Dana Levi לא מצליח לעצב מסך.',
  reasons: ['wrong_area'],
  correctArea: 'form_design',
  note: 'Dana Levi says it is design',
  panel: PANEL,
}

describe('saveHintFeedbackAction', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'me@example.com' } } })
    insert.mockReset().mockResolvedValue({ error: null })
    from.mockClear()
  })

  it('stores the scrubbed ticket, panel snapshot, reasons, area and note', async () => {
    expect(await saveHintFeedbackAction(INPUT)).toEqual({ ok: true })
    expect(from).toHaveBeenCalledWith('hint_feedback')
    const row = insert.mock.calls[0][0]
    expect(JSON.stringify(row)).not.toMatch(/Dana Levi|dana@example|050-1234567/)
    expect(row).toMatchObject({ reasons: ['wrong_area'], correct_area: 'form_design', note: '[name] says it is design' })
    expect(row.ticket_text).toContain('המשתמש [name] לא מצליח')
    expect(row.panel).toMatchObject({ area: 'email', reproduce: ['Log in as [name]'], questions: ['Call [phone]?'], related: ['Send Mail'] })
  })

  it('refuses anyone but the allowed signed-in user', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'other@example.com' } } })
    expect(await saveHintFeedbackAction(INPUT)).toEqual({ ok: false, error: 'auth', signedOut: true })
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await saveHintFeedbackAction(INPUT)).toEqual({ ok: false, error: 'auth', signedOut: true })
    expect(insert).not.toHaveBeenCalled()
  })

  it('rejects invalid input', async () => {
    expect(await saveHintFeedbackAction({ ...INPUT, reasons: [] })).toEqual({ ok: false, error: 'invalid', fields: ['reasons'] })
    expect(await saveHintFeedbackAction({ ...INPUT, reasons: ['nope'] })).toEqual({ ok: false, error: 'invalid', fields: ['reasons.0'] })
    expect(await saveHintFeedbackAction({ ...INPUT, correctArea: 'not_an_area' })).toEqual({
      ok: false,
      error: 'invalid',
      fields: ['correctArea'],
    })
    const bare = await saveHintFeedbackAction('x')
    expect(bare).toMatchObject({ ok: false, error: 'invalid' })
    expect(bare).toHaveProperty('fields')
    expect(insert).not.toHaveBeenCalled()
  })

  it('never throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    insert.mockResolvedValue({ error: { message: 'rls' } })
    expect(await saveHintFeedbackAction(INPUT)).toEqual({ ok: false, error: 'failed' })
    getUser.mockRejectedValue(new Error('cookies'))
    expect(await saveHintFeedbackAction(INPUT)).toEqual({ ok: false, error: 'failed' })
  })
})
