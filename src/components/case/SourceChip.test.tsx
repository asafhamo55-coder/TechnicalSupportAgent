import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { SourceChip } from './SourceChip'
import type { SourceRef } from './types'

const item = (o: Partial<SourceRef> = {}): SourceRef => ({
  itemId: 'k1',
  title: 'SMTP basic auth deprecation',
  sourceUrl: 'https://example.com/kb/1',
  trustTier: 'official',
  docType: 'dev_doc',
  updatedAt: '2026-11-20',
  priorityVersions: ['25.1'],
  snippet: '…',
  caseId: null,
  ...o,
})

test('verified chip shows solved date in Hebrew', () => {
  render(<Intl locale="he"><SourceChip item={item({ trustTier: 'verified', updatedAt: '2026-12-01' })} /></Intl>)
  expect(screen.getByText(/פתרת את זה ב/)).toBeInTheDocument()
})

test('verified chip links to the solved case in the current locale', () => {
  render(
    <Intl locale="he">
      <SourceChip item={item({ trustTier: 'verified', caseId: 'c-42', sourceUrl: null, updatedAt: '2026-12-01' })} />
    </Intl>,
  )
  const link = screen.getByRole('link')
  expect(link).toHaveAttribute('href', '/he/cases/c-42')
  expect(link).not.toHaveAttribute('target')
})

test('verified chip shows solved date in English', () => {
  render(<Intl locale="en"><SourceChip item={item({ trustTier: 'verified', caseId: 'c1', updatedAt: '2026-12-01' })} /></Intl>)
  expect(screen.getByText(/You solved this on .*2026/)).toBeInTheDocument()
})

test('community chip is labelled unverified', () => {
  render(<Intl locale="en"><SourceChip item={item({ trustTier: 'community' })} /></Intl>)
  expect(screen.getByText('Community – unverified')).toBeInTheDocument()
})

test('external sources open in a new tab', () => {
  render(<Intl locale="en"><SourceChip item={item()} /></Intl>)
  const link = screen.getByRole('link')
  expect(link).toHaveAttribute('href', 'https://example.com/kb/1')
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
})

test('a source without a URL renders as plain text, not a link', () => {
  render(<Intl locale="en"><SourceChip item={item({ sourceUrl: null })} /></Intl>)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText('SMTP basic auth deprecation')).toBeInTheDocument()
})
