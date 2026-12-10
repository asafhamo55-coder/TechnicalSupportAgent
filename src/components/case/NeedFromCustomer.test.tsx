import { afterEach, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { NeedFromCustomer, formatCustomerMessage } from './NeedFromCustomer'

const items = [
  { question: 'Which mail method do you use: O365, Outlook or SMTP?', why: 'Fix differs per method' },
  { question: 'What is the exact error text in the mail log?', why: 'Error code pins the cause' },
]

afterEach(() => vi.restoreAllMocks())

test('formatCustomerMessage builds a polite English message with numbered questions', () => {
  const msg = formatCustomerMessage(items, 'en')
  expect(msg).toMatch(/^Hi,/)
  expect(msg).toContain('1. Which mail method do you use: O365, Outlook or SMTP?')
  expect(msg).toContain('2. What is the exact error text in the mail log?')
  expect(msg).toMatch(/Thank you/)
  expect(msg).not.toContain('Fix differs per method') // internal reasoning stays internal
})

test('formatCustomerMessage frames the message in Hebrew for the he locale', () => {
  const msg = formatCustomerMessage([{ question: 'באיזו שיטת דואר אתם משתמשים?', why: '' }], 'he')
  expect(msg).toMatch(/^שלום,/)
  expect(msg).toContain('1. באיזו שיטת דואר אתם משתמשים?')
  expect(msg).toMatch(/תודה/)
})

test('"Copy as message" copies the localized message', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(<Intl locale="he"><NeedFromCustomer items={items} locale="he" /></Intl>)
  expect(screen.getByText('צריך מהלקוח (2)')).toBeInTheDocument()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'העתק כהודעה' }))
  })
  expect(writeText).toHaveBeenCalledWith(formatCustomerMessage(items, 'he'))
  expect(screen.getByText('הועתק')).toBeInTheDocument()
})

test('renders nothing when nothing is needed', () => {
  const { container } = render(<Intl locale="en"><NeedFromCustomer items={[]} locale="en" /></Intl>)
  expect(container).toBeEmptyDOMElement()
})
