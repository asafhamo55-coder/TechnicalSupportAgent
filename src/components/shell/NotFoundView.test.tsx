import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import he from '../../../messages/he.json'
import { NotFoundView } from './NotFoundView'

test('a localised 404 with one heading and the way back to Home and Cases', () => {
  const e = he.errors
  render(<NotFoundView locale="he" labels={{ title: e.notFoundTitle, body: e.notFoundBody, home: e.backHome, cases: e.goToCases }} />)
  expect(screen.getByRole('heading', { level: 1, name: e.notFoundTitle })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: e.backHome })).toHaveAttribute('href', '/he')
  expect(screen.getByRole('link', { name: e.goToCases })).toHaveAttribute('href', '/he/cases')
})
