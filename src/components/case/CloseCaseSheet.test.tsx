import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import type { CloseDraft } from '@/lib/cases/schemas'

import type { ActionResult } from '@/lib/cases/actions'

const closeCaseAction = vi.fn<(id: string, d: CloseDraft) => Promise<ActionResult>>(async () => ({ ok: true }))
vi.mock('@/lib/cases/actions', () => ({ closeCaseAction: (id: string, d: CloseDraft) => closeCaseAction(id, d) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => '/en/cases/c1' }))

const { CloseCaseSheet } = await import('./CloseCaseSheet')

const initial: CloseDraft = {
  outcome: 'resolved',
  rootCause: 'Basic auth disabled',
  fixThatWorked: 'Switch to OAuth',
  category: 'email',
  priorityVersion: '25.1',
  interface: 'any',
  title: 'Mail stopped',
  issue: 'Invoices stopped sending, error 535',
  environment: 'Priority 25.1 · Cloud',
  causeTest: 'Send Test Message',
  internalResolution: '1. Register app\n2. Set constants',
}

const open = () => {
  render(
    <Intl locale="en">
      <CloseCaseSheet caseId="c1" initial={initial} />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close case' }))
}

test('cause test and internal resolution are visible; issue and environment sit under a closed "More"', () => {
  open()
  expect(screen.getByLabelText('Cause test (how to confirm it)')).toHaveValue('Send Test Message')
  expect(screen.getByLabelText('Internal resolution (engineer-only)')).toHaveValue('1. Register app\n2. Set constants')
  const more = screen.getByText('More: issue and environment').closest('details')!
  expect(more).not.toHaveAttribute('open')
  expect(screen.getByLabelText("Issue (customer's words)")).toHaveValue('Invoices stopped sending, error 535')
  expect(more).toContainElement(screen.getByLabelText("Issue (customer's words)"))
  expect(more).toContainElement(screen.getByLabelText('Environment'))
})

test('the KCS fields are submitted with the draft', async () => {
  open()
  fireEvent.change(screen.getByLabelText('Cause test (how to confirm it)'), { target: { value: 'Run the 2-line file' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save and close' }))
  await waitFor(() => expect(closeCaseAction).toHaveBeenCalled())
  expect(closeCaseAction.mock.calls[0][1]).toMatchObject({ causeTest: 'Run the 2-line file', issue: initial.issue, environment: initial.environment })
})

test('opening refills the form from the latest pre-fill (steps ticked after the page loaded)', () => {
  const { rerender } = render(
    <Intl locale="en">
      <CloseCaseSheet caseId="c1" initial={initial} />
    </Intl>,
  )
  rerender(
    <Intl locale="en">
      <CloseCaseSheet caseId="c1" initial={{ ...initial, fixThatWorked: 'Restart TTS' }} />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close case' }))
  expect(screen.getByLabelText('Fix that worked')).toHaveValue('Restart TTS')
})

test('a failed close keeps the form open with its draft and shows an error; an expired session asks to sign in', async () => {
  closeCaseAction.mockResolvedValueOnce({ ok: false, error: 'failed' })
  open()
  fireEvent.change(screen.getByLabelText('Cause test (how to confirm it)'), { target: { value: 'Typed draft' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save and close' }))
  await waitFor(() => expect(screen.getByText('Could not close: failed')).toBeInTheDocument())
  expect(screen.getByLabelText('Cause test (how to confirm it)')).toHaveValue('Typed draft')

  closeCaseAction.mockResolvedValueOnce({ ok: false, error: 'invalid', fields: ['category'] })
  fireEvent.click(await screen.findByRole('button', { name: 'Save and close' }))
  await waitFor(() => expect(screen.getByText('Could not close: category')).toBeInTheDocument())

  closeCaseAction.mockResolvedValueOnce({ ok: false, error: 'auth', signedOut: true })
  fireEvent.click(await screen.findByRole('button', { name: 'Save and close' }))
  await waitFor(() => expect(screen.getByRole('link', { name: 'Sign in again' })).toBeInTheDocument())
})
