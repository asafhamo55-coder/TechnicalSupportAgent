import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { CopyButton, formatSteps } from './CopyButton'

test('formatSteps numbers multiple steps and leaves one step bare', () => {
  expect(formatSteps(['Open Mail Options', 'Send Test Message'])).toBe('1. Open Mail Options\n2. Send Test Message')
  expect(formatSteps(['Only step'])).toBe('Only step')
})

test('CopyButton copies its text and confirms', async () => {
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(
    <Intl locale="en">
      <CopyButton text="hello" />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument())
  expect(writeText).toHaveBeenCalledWith('hello')
})
