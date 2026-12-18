import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { ReplyLinksChip } from './ReplyLinksChip'

test('a reply with links shows their hosts as a warning chip', () => {
  render(
    <Intl locale="en">
      <ReplyLinksChip text="Download it from https://www.evil.example/x and read https://priority-software.com/help." />
    </Intl>,
  )
  expect(screen.getByText(/Contains links:/)).toBeInTheDocument()
  expect(screen.getByText('evil.example, priority-software.com')).toBeInTheDocument()
})

test('a reply without links shows nothing', () => {
  const { container } = render(
    <Intl locale="he">
      <ReplyLinksChip text="שלום, השגיאה 535 5.7.3 תוקנה." />
    </Intl>,
  )
  expect(container).toBeEmptyDOMElement()
})
