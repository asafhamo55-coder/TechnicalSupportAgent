import { beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { Intl } from '@/test/intl'

let pathname = '/en'
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('./sign-out', () => ({ signOutAction: vi.fn() }))

const { AppHeader, activeNav } = await import('./AppHeader')

beforeEach(() => {
  pathname = '/en'
})

test('activeNav maps the URL to its nav entry', () => {
  expect(activeNav('/he', 'he')).toBe('home')
  expect(activeNav('/he/', 'he')).toBe('home')
  expect(activeNav('/he/cases/new', 'he')).toBe('newTicket')
  expect(activeNav('/he/cases/new/', 'he')).toBe('newTicket')
  expect(activeNav('/he/cases', 'he')).toBe('cases')
  expect(activeNav('/en/knowledge', 'en')).toBe('knowledge')
  expect(activeNav('/he/cases/0b5e3f7a-1111-2222-3333-444455556666', 'he')).toBe('cases')
  expect(activeNav('/en/account', 'en')).toBe('account')
  expect(activeNav('/en/login', 'en')).toBeNull()
})

test('shows the five destinations, marks the current one, and offers sign out', () => {
  pathname = '/en/cases/abc'
  render(
    <Intl locale="en">
      <AppHeader locale="en" />
    </Intl>,
  )
  const navs = screen.getAllByRole('navigation', { name: 'Main navigation' })
  // Desktop top-bar nav + phone bottom tab bar (one is hidden by CSS at each width).
  expect(navs).toHaveLength(2)
  for (const nav of navs) {
    const links = within(nav).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['Home', 'New ticket', 'Cases', 'Knowledge', 'Account'])
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/en', '/en/cases/new', '/en/cases', '/en/knowledge', '/en/account'])
    expect(within(nav).getByRole('link', { name: 'Cases' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'New ticket' })).not.toHaveAttribute('aria-current')
  }
  const signOut = screen.getByRole('button', { name: 'Sign out' })
  expect(signOut).toHaveAttribute('type', 'submit')
  const form = signOut.closest('form')!
  expect(form.querySelector('input[name="locale"]')).toHaveValue('en')
  expect(screen.getByRole('link', { name: 'EN' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'עב' })).toBeInTheDocument()
})

test('Hebrew labels, and the brand links home', () => {
  pathname = '/he'
  render(
    <Intl locale="he">
      <AppHeader locale="he" />
    </Intl>,
  )
  const [nav] = screen.getAllByRole('navigation', { name: 'ניווט ראשי' })
  expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['דף הבית', 'פנייה חדשה', 'פניות', 'ידע', 'חשבון'])
  expect(within(nav).getByRole('link', { name: 'דף הבית' })).toHaveAttribute('aria-current', 'page')
  expect(within(nav).getByRole('link', { name: 'פנייה חדשה' })).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('link', { name: 'סוכן תמיכה Priority' })).toHaveAttribute('href', '/he')
  expect(screen.getByRole('button', { name: 'התנתקות' })).toBeInTheDocument()
})

test('the sign-in page shows no app nav and no sign out', () => {
  pathname = '/he/login'
  render(
    <Intl locale="he">
      <AppHeader locale="he" />
    </Intl>,
  )
  expect(screen.queryByRole('navigation', { name: 'ניווט ראשי' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'התנתקות' })).toBeNull()
  expect(screen.getByRole('link', { name: 'EN' })).toBeInTheDocument()
})

test('the search button opens the command palette; hidden on the sign-in page', async () => {
  const { OPEN_PALETTE_EVENT } = await import('./palette-events')
  const opened = vi.fn()
  window.addEventListener(OPEN_PALETTE_EVENT, opened)
  pathname = '/he/cases'
  const { unmount } = render(
    <Intl locale="he">
      <AppHeader locale="he" />
    </Intl>,
  )
  const button = screen.getByRole('button', { name: 'חיפוש ופקודות' })
  expect(button).toHaveAttribute('aria-keyshortcuts', 'Control+K Meta+K')
  button.click()
  expect(opened).toHaveBeenCalledTimes(1)
  window.removeEventListener(OPEN_PALETTE_EVENT, opened)
  unmount()

  pathname = '/he/login'
  render(
    <Intl locale="he">
      <AppHeader locale="he" />
    </Intl>,
  )
  expect(screen.queryByRole('button', { name: 'חיפוש ופקודות' })).toBeNull()
})

test('signing out clears the palette recent list (P-056)', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  })
  window.localStorage.setItem('palette:recent:v1', JSON.stringify([{ id: 'case:c1', label: 'secret title', href: '/en/cases/c1' }]))
  render(
    <Intl locale="en">
      <AppHeader locale="en" />
    </Intl>,
  )
  fireEvent.submit(screen.getByRole('button', { name: 'Sign out' }).closest('form')!)
  expect(window.localStorage.getItem('palette:recent:v1')).toBeNull()
  vi.unstubAllGlobals()
})
