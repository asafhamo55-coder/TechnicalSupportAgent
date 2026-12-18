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

test('a knowledge item opens its article in the library, in the same tab', () => {
  render(<Intl locale="he"><SourceChip item={item()} /></Intl>)
  const link = screen.getByRole('link')
  expect(link).toHaveAttribute('href', '/he/knowledge/k1')
  expect(link).not.toHaveAttribute('target')
})

test('without an item id, an external source opens in a new tab', () => {
  render(<Intl locale="en"><SourceChip item={item({ itemId: '' })} /></Intl>)
  const link = screen.getByRole('link')
  expect(link).toHaveAttribute('href', 'https://example.com/kb/1')
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
})

test('a source with neither an id nor a URL renders as plain text, not a link', () => {
  render(<Intl locale="en"><SourceChip item={item({ itemId: '', sourceUrl: null })} /></Intl>)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText('SMTP basic auth deprecation')).toBeInTheDocument()
})

test('an item with screenshots shows a small thumbnail with a reserved size', () => {
  const images = [0, 1].map((ord) => ({ itemId: 'k1', ord, url: `https://s.test/${ord}.png`, caption: null, width: 800, height: 500 }))
  const { container } = render(<Intl locale="en"><SourceChip item={item({ images })} /></Intl>)
  const img = container.querySelector('img')!
  expect(img).toHaveAttribute('src', 'https://s.test/0.png')
  expect(img).toHaveAttribute('width', '36')
  expect(img).toHaveAttribute('height', '24')
  expect(img).toHaveAttribute('loading', 'lazy')
  expect(screen.getByText('2 screenshots')).toBeInTheDocument()
})

test('an AI-compiled guide is labelled as such, not "community – unverified"', () => {
  render(<Intl locale="he"><SourceChip item={item({ trustTier: 'community', sourceKey: 'guides' })} /></Intl>)
  expect(screen.getByText('מדריך שנכתב ע״י AI – לאמת')).toBeInTheDocument()
  expect(screen.queryByText('קהילה – לא מאומת')).not.toBeInTheDocument()
})

test('Telegram and Stack Overflow keep the community label; English guide label', () => {
  render(
    <Intl locale="en">
      <SourceChip item={item({ itemId: 'a', trustTier: 'community', sourceKey: 'community-telegram' })} />
      <SourceChip item={item({ itemId: 'b', trustTier: 'community', sourceKey: 'guides' })} />
    </Intl>,
  )
  expect(screen.getByText('Community – unverified')).toBeInTheDocument()
  expect(screen.getByText('AI-compiled guide – verify')).toBeInTheDocument()
})

test('no screenshots, no thumbnail', () => {
  const { container } = render(<Intl locale="en"><SourceChip item={item()} /></Intl>)
  expect(container.querySelector('img')).toBeNull()
})
