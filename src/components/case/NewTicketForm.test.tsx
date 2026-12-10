import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'

vi.mock('@/lib/cases/actions', () => ({ createCaseAction: vi.fn(async () => ({})) }))
vi.mock('@/lib/assist/actions', () => ({ relatedKnowledgeAction: vi.fn(async () => []) }))
const { NewTicketForm } = await import('./NewTicketForm')

test('pasting a ticket fills the optional details, and a manual change is kept', () => {
  render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
  const body = screen.getByLabelText('Describe the problem')
  fireEvent.change(body, { target: { value: 'Some users cannot send mail. Priority 24.1 on-prem, Windows client.' } })
  expect((screen.getByLabelText('Priority version') as HTMLInputElement).value).toBe('24.1')
  expect((screen.getByLabelText('Deployment') as HTMLSelectElement).value).toBe('onprem')
  expect((screen.getByLabelText('Interface') as HTMLSelectElement).value).toBe('windows')
  // The technician corrects the version; later typing must not overwrite it.
  fireEvent.change(screen.getByLabelText('Priority version'), { target: { value: '24.0' } })
  fireEvent.change(body, { target: { value: 'Some users cannot send mail. Priority 24.1 on-prem, Windows client. Still failing.' } })
  expect((screen.getByLabelText('Priority version') as HTMLInputElement).value).toBe('24.0')
})
