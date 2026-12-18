import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { AssistPanel } from './AssistPanel'

test('"This hint is wrong" sends the reasons, correct area, note and a snapshot of the panel', async () => {
  const onSave = vi.fn(async () => ({ ok: true as const }))
  const text = 'Invoices stopped sending by mail, error 535 5.7.3'
  render(
    <Intl locale="en">
      <AssistPanel text={text} locale="en" related={[]} onHintFeedback={onSave} />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'This hint is wrong' }))
  const send = screen.getByRole('button', { name: 'Send' })
  expect(send).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Wrong area' }))
  fireEvent.change(screen.getByRole('combobox', { name: /Correct area/ }), { target: { value: 'printing' } })
  fireEvent.change(screen.getByRole('textbox', { name: /Note/ }), { target: { value: 'it is a printout' } })
  fireEvent.click(send)
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thanks'))
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      text,
      reasons: ['wrong_area'],
      correctArea: 'printing',
      note: 'it is a printout',
      panel: expect.objectContaining({ area: 'email', confident: true, reproduce: expect.any(Array), questions: expect.any(Array), related: [] }),
    }),
  )
})

test('in Hebrew, and hidden when no save handler is given', () => {
  const { unmount } = render(
    <Intl locale="he">
      <AssistPanel text="המיילים לא יוצאים מהמערכת מאז הבוקר" locale="he" related={[]} onHintFeedback={vi.fn()} />
    </Intl>,
  )
  expect(screen.getByRole('button', { name: 'הרמז לא נכון' })).toBeInTheDocument()
  unmount()
  render(
    <Intl locale="he">
      <AssistPanel text="המיילים לא יוצאים מהמערכת מאז הבוקר" locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.queryByRole('button', { name: 'הרמז לא נכון' })).not.toBeInTheDocument()
})
