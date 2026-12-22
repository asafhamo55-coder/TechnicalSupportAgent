import { beforeEach, expect, test, vi } from 'vitest'

const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser } }) }))
const insertCase = vi.fn()
const setStepFeedback = vi.fn()
const getCaseDetail = vi.fn()
const markOpenedInClaude = vi.fn()
vi.mock('./repo', () => ({
  markOpenedInClaude: (...a: unknown[]) => markOpenedInClaude(...a),
  insertCase: (...a: unknown[]) => insertCase(...a),
  setStepFeedback: (...a: unknown[]) => setStepFeedback(...a),
  getCaseDetail: (...a: unknown[]) => getCaseDetail(...a),
}))
const confirmClose = vi.fn()
vi.mock('./service', () => ({ confirmClose: (...a: unknown[]) => confirmClose(...a) }))
const redirect = vi.fn()
vi.mock('next/navigation', () => ({ redirect: (...a: unknown[]) => redirect(...a) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const actions = await import('./actions')

const ALLOWED = 'me@example.com'
const CASE = '11111111-1111-4111-8111-111111111111'
const DIAG = '22222222-2222-4222-8222-222222222222'
const AUTH = { ok: false, error: 'auth', signedOut: true }

const form = () => {
  const f = new FormData()
  f.set('body', 'Invoices stopped sending by mail since Monday')
  f.set('locale', 'he')
  return f
}
const draft = { outcome: 'resolved', title: 'T', rootCause: 'R', fixThatWorked: 'F', category: 'email', priorityVersion: null, interface: 'any' }
const step = { fix: [{}, {}] }
const detail = (status = 'open') => ({ id: CASE, status, diagnosis: { id: DIAG, result: { causes: [step, step] } } })

const signedOut = () => getUser.mockResolvedValue({ data: { user: null } })
const signedIn = (email = ALLOWED) => getUser.mockResolvedValue({ data: { user: { id: 'u1', email } } })

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('ALLOWED_EMAIL', ALLOWED)
  signedIn()
  getCaseDetail.mockResolvedValue(detail())
  insertCase.mockResolvedValue({ caseId: CASE })
})

test('an expired session returns the auth result from every action, with no side effects', async () => {
  signedOut()
  expect(await actions.createCaseAction({}, form())).toEqual(AUTH)
  expect(await actions.createCaseForClaudeAction(form())).toEqual(AUTH)
  expect(await actions.stepFeedbackAction({ caseId: CASE, causeIndex: 0, stepIndex: 0, outcome: 'worked' })).toEqual(AUTH)
  expect(await actions.closeCaseAction(CASE, draft)).toEqual(AUTH)
  expect(insertCase).not.toHaveBeenCalled()
  expect(setStepFeedback).not.toHaveBeenCalled()
  expect(confirmClose).not.toHaveBeenCalled()
  expect(redirect).not.toHaveBeenCalled()
})

test('a signed-in user who is not the allowed one gets the auth result, not a thrown error', async () => {
  signedIn('someone@else.com')
  expect(await actions.createCaseForClaudeAction(form())).toEqual(AUTH)
  expect(await actions.closeCaseAction(CASE, draft)).toEqual(AUTH)
})

test('creating a case: invalid input names the fields; success redirects or returns the id', async () => {
  const f = form()
  f.set('body', 'short')
  expect(await actions.createCaseAction({}, f)).toEqual({ ok: false, error: 'invalid', fields: ['body'] })
  await actions.createCaseAction({}, form())
  expect(redirect).toHaveBeenCalledWith(`/he/cases/${CASE}`)
  expect(await actions.createCaseForClaudeAction(form())).toEqual({ ok: true, caseId: CASE, locale: 'he' })
})

test('creating a case: a DB failure is reported, not thrown', async () => {
  insertCase.mockRejectedValue(new Error('db down'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await actions.createCaseForClaudeAction(form())).toEqual({ ok: false, error: 'failed' })
  expect(await actions.createCaseAction({}, form())).toEqual({ ok: false, error: 'failed' })
  expect(redirect).not.toHaveBeenCalled()
})

test('step feedback validates every field before writing', async () => {
  const res = await actions.stepFeedbackAction({ caseId: 'c', causeIndex: -1, stepIndex: 0.5, outcome: 'nope' })
  expect(res).toEqual({ ok: false, error: 'invalid', fields: ['caseId', 'causeIndex', 'stepIndex', 'outcome'] })
  expect(await actions.stepFeedbackAction(null)).toMatchObject({ ok: false, error: 'invalid' })
  expect(getCaseDetail).not.toHaveBeenCalled()
  expect(setStepFeedback).not.toHaveBeenCalled()
})

test('step feedback rejects out-of-range steps, a stale diagnosis and a case with no diagnosis', async () => {
  expect(await actions.stepFeedbackAction({ caseId: CASE, causeIndex: 2, stepIndex: 0, outcome: 'worked' })).toEqual({ ok: false, error: 'invalid', fields: ['causeIndex'] })
  expect(await actions.stepFeedbackAction({ caseId: CASE, causeIndex: 0, stepIndex: 2, outcome: 'worked' })).toEqual({ ok: false, error: 'invalid', fields: ['stepIndex'] })
  const stale = '33333333-3333-4333-8333-333333333333'
  expect(await actions.stepFeedbackAction({ caseId: CASE, diagnosisId: stale, causeIndex: 0, stepIndex: 0, outcome: 'worked' })).toEqual({ ok: false, error: 'invalid', fields: ['diagnosisId'] })
  getCaseDetail.mockResolvedValue({ ...detail(), diagnosis: null })
  expect(await actions.stepFeedbackAction({ caseId: CASE, causeIndex: 0, stepIndex: 0, outcome: 'worked' })).toEqual({ ok: false, error: 'notFound' })
  expect(setStepFeedback).not.toHaveBeenCalled()
})

test('step feedback saves a valid tick (or clear) and reports a failed save instead of throwing', async () => {
  expect(await actions.stepFeedbackAction({ caseId: CASE, diagnosisId: DIAG, causeIndex: 1, stepIndex: 1, outcome: null })).toEqual({ ok: true })
  expect(setStepFeedback.mock.calls[0][1]).toEqual({ caseId: CASE, causeIndex: 1, stepIndex: 1, outcome: null })
  setStepFeedback.mockRejectedValue(new Error('db down'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await actions.stepFeedbackAction({ caseId: CASE, causeIndex: 0, stepIndex: 0, outcome: 'worked' })).toEqual({ ok: false, error: 'failed' })
})

test('closing validates the case id and the draft vocabulary', async () => {
  expect(await actions.closeCaseAction('c', { ...draft, category: 'Email' })).toEqual({ ok: false, error: 'invalid', fields: ['caseId', 'category'] })
  expect(confirmClose).not.toHaveBeenCalled()
  // The case's own "unknown" interface is accepted and stored as "any".
  expect(await actions.closeCaseAction(CASE, { ...draft, interface: 'unknown' })).toEqual({ ok: true })
  expect(confirmClose.mock.calls[0][2]).toMatchObject({ interface: 'any', category: 'email' })
})

test('closing an unknown case is notFound; closing an already closed case writes nothing', async () => {
  getCaseDetail.mockResolvedValue(null)
  expect(await actions.closeCaseAction(CASE, draft)).toEqual({ ok: false, error: 'notFound' })
  getCaseDetail.mockResolvedValue(detail('resolved'))
  expect(await actions.closeCaseAction(CASE, draft)).toEqual({ ok: true })
  expect(confirmClose).not.toHaveBeenCalled()
})

test('a failed close is reported, not thrown', async () => {
  confirmClose.mockRejectedValue(new Error('upsert failed'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await actions.closeCaseAction(CASE, draft)).toEqual({ ok: false, error: 'failed' })
})

test('"Open in Claude" stamps the case; a bad id, a signed-out user or a failed write never throw', async () => {
  expect(await actions.openedInClaudeAction(CASE)).toEqual({ ok: true })
  expect(markOpenedInClaude.mock.calls[0][1]).toBe(CASE)
  expect(await actions.openedInClaudeAction('nope')).toEqual({ ok: false, error: 'invalid', fields: ['caseId'] })
  signedOut()
  expect(await actions.openedInClaudeAction(CASE)).toEqual(AUTH)
  signedIn()
  markOpenedInClaude.mockRejectedValue(new Error('column "opened_in_claude_at" does not exist'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await actions.openedInClaudeAction(CASE)).toEqual({ ok: false, error: 'failed' })
  expect(markOpenedInClaude).toHaveBeenCalledTimes(2)
})

test('"Analyze in Claude" stamps the new case, and still returns it when the stamp fails', async () => {
  expect(await actions.createCaseForClaudeAction(form())).toEqual({ ok: true, caseId: CASE, locale: 'he' })
  expect(markOpenedInClaude.mock.calls[0][1]).toBe(CASE)
  markOpenedInClaude.mockRejectedValue(new Error('migration 0010 not applied'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await actions.createCaseForClaudeAction(form())).toEqual({ ok: true, caseId: CASE, locale: 'he' })
  // The plain "Save" button does not count as opening in Claude.
  markOpenedInClaude.mockClear()
  await actions.createCaseAction({}, form())
  expect(markOpenedInClaude).not.toHaveBeenCalled()
})
