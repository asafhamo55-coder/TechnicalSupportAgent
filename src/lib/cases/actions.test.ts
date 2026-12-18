import { beforeEach, expect, test, vi } from 'vitest'

// An expired session: Supabase returns no user.
vi.mock('@/lib/supabase/server', () => ({
  createServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}))
const insertCase = vi.fn()
const setStepFeedback = vi.fn()
vi.mock('./repo', () => ({ insertCase: (...a: unknown[]) => insertCase(...a), setStepFeedback: (...a: unknown[]) => setStepFeedback(...a) }))
const confirmClose = vi.fn()
vi.mock('./service', () => ({ confirmClose: (...a: unknown[]) => confirmClose(...a) }))
const redirect = vi.fn()
vi.mock('next/navigation', () => ({ redirect: (...a: unknown[]) => redirect(...a) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const actions = await import('./actions')

const form = () => {
  const f = new FormData()
  f.set('body', 'Invoices stopped sending by mail since Monday')
  f.set('locale', 'he')
  return f
}

beforeEach(() => vi.clearAllMocks())

test('creating a case with an expired session returns signedOut instead of throwing', async () => {
  expect(await actions.createCaseAction({}, form())).toEqual({ signedOut: true })
  expect(await actions.createCaseForClaudeAction(form())).toEqual({ signedOut: true })
  expect(insertCase).not.toHaveBeenCalled()
  expect(redirect).not.toHaveBeenCalled()
})

test('step feedback and closing report signedOut too', async () => {
  expect(await actions.stepFeedbackAction({ caseId: 'c', causeIndex: 0, stepIndex: 0, outcome: 'worked' })).toEqual({ signedOut: true })
  const draft = { outcome: 'resolved', title: 'T', rootCause: 'R', fixThatWorked: 'F', category: 'email', priorityVersion: null, interface: 'any' }
  expect(await actions.closeCaseAction('c', draft)).toEqual({ signedOut: true })
  expect(setStepFeedback).not.toHaveBeenCalled()
  expect(confirmClose).not.toHaveBeenCalled()
})

test('a validation error still wins over the session check', async () => {
  const f = form()
  f.set('body', 'short')
  expect(await actions.createCaseAction({}, f)).toEqual({ error: 'body' })
})
