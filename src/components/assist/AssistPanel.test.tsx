import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { AssistPanel } from './AssistPanel'

test('email ticket shows the mail-method question and copies all questions as a message', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} />
    </Intl>,
  )
  expect(screen.getByText(/Looks like: Email/)).toBeInTheDocument()
  expect(screen.getAllByText(/Which mail method/).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: /Copy all as a message/ }))
  await waitFor(() => expect(writeText).toHaveBeenCalled())
  const message = writeText.mock.calls[0][0] as string
  expect(message).toMatch(/^Hi,/)
  expect(message).toContain('1. Which mail method')
})

test('empty text shows the hint only', () => {
  render(
    <Intl locale="he">
      <AssistPanel text="" locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.getByText('התחל לתאר את הבעיה כדי לקבל הצעות.')).toBeInTheDocument()
})

test('guidance is ordered: 1 reproduce, 2 pinpoint, 3 guide the customer', () => {
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} />
    </Intl>,
  )
  const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  expect(headings).toEqual(['1. Reproduce the issue', '2. Pinpoint the problem', '3. Guide the customer'])
  expect(screen.getByRole('button', { name: 'Copy reproduce steps' })).toBeInTheDocument()
})

test('shows what was read from the ticket and uses it in the reproduce steps', () => {
  render(
    <Intl locale="en">
      <AssistPanel text={'All users: invoices are not sent by mail, "535 5.7.3 Authentication unsuccessful". 25.1 cloud.'} locale="en" related={[]} />
    </Intl>,
  )
  expect(screen.getByText(/From the ticket/)).toBeInTheDocument()
  expect(screen.getByText('v25.1')).toBeInTheDocument()
  expect(screen.getByText('Cloud')).toBeInTheDocument()
  expect(screen.getAllByText(/the same invoice/).length).toBeGreaterThan(0)
})

test('related knowledge shows the relevant passage, not just a link', () => {
  render(
    <Intl locale="en">
      <AssistPanel
        text="Invoices stopped sending by mail, error 535 5.7.3"
        locale="en"
        related={[{ itemId: 'k1', title: 'Send Mail', sourceUrl: 'https://x', trustTier: 'official', docType: 'dev_doc', updatedAt: null, priorityVersions: [], snippet: 'Use MAILMSG to send a message to a user or an email address.', caseId: null }]}
      />
    </Intl>,
  )
  expect(screen.getByText('Use MAILMSG to send a message to a user or an email address.')).toBeInTheDocument()
})
