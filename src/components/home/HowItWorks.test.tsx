import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { HowItWorks, ONBOARDING_KEY } from './HowItWorks'

// An in-memory Storage: jsdom's localStorage is not reliable across Node versions.
const store = new Map<string, string>()
const fakeStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
}

beforeEach(() => {
  Object.defineProperty(window, 'localStorage', { value: fakeStorage, configurable: true })
})

afterEach(() => {
  vi.restoreAllMocks()
  store.clear()
})

const show = () =>
  render(
    <Intl locale="en">
      <HowItWorks />
    </Intl>,
  )

test('shows the three steps until dismissed, and remembers the dismissal', async () => {
  const { unmount } = show()
  expect(await screen.findByRole('heading', { name: 'How this works' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  fireEvent.click(screen.getAllByRole('button', { name: 'Got it' })[1])
  expect(window.localStorage.getItem(ONBOARDING_KEY)).toBe('1')
  expect(screen.queryByRole('heading', { name: 'How this works' })).toBeNull()
  unmount()

  show()
  // Dismissed: only the small button that brings the guide back.
  fireEvent.click(await screen.findByRole('button', { name: 'How this works' }))
  expect(screen.getByRole('heading', { name: 'How this works' })).toBeInTheDocument()
  expect(window.localStorage.getItem(ONBOARDING_KEY)).toBeNull()
})

test('works when storage is blocked', async () => {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked')
    },
  })
  show()
  expect(await screen.findByRole('heading', { name: 'How this works' })).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'Got it' })[0])
  expect(screen.queryByRole('heading', { name: 'How this works' })).toBeNull()
})
