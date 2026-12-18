import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
const search = vi.fn()
vi.mock('@/lib/palette/actions', () => ({ paletteSearchAction: (q: string) => search(q) }))

const { SupportPalette } = await import('./SupportPalette')

beforeAll(() => {
  // cmdk measures and scrolls its list; jsdom has neither.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= () => {}
})

beforeEach(() => {
  push.mockReset()
  search.mockReset()
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  })
})

function open(locale: 'he' | 'en' = 'he') {
  return render(
    <Intl locale={locale}>
      <SupportPalette open onOpenChange={() => {}} locale={locale} onShowHelp={() => {}} />
    </Intl>,
  )
}
const options = () => screen.getAllByRole('option').map((o) => o.textContent)

test('lists actions, destinations and preferences in Hebrew', () => {
  open('he')
  expect(screen.getByRole('dialog', { name: 'חיפוש ופקודות' })).toBeInTheDocument()
  const labels = options()
  for (const l of ['פנייה חדשה', 'דף הבית', 'פניות', 'ידע', 'חשבון', 'קיצורי מקלדת']) expect(labels.some((x) => x?.startsWith(l))).toBe(true)
})

test('filters commands as you type, and searches cases and knowledge on the server', async () => {
  search.mockResolvedValue({
    ok: true,
    cases: [{ id: 'c1', title: 'מדפסת לא מדפיסה', status: 'open', createdAt: '2026-12-01T10:00:00Z' }],
    knowledge: [{ id: 'k1', title: 'הגדרת מדפסת', sourceUrl: 'https://example.com/printer', caseId: null }],
  })
  open('he')
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'מדפסת' } })
  await waitFor(() => expect(search).toHaveBeenCalledWith('מדפסת'))
  await waitFor(() => expect(screen.getByRole('option', { name: /מדפסת לא מדפיסה/ })).toBeInTheDocument())
  expect(screen.getByRole('option', { name: /הגדרת מדפסת/ })).toBeInTheDocument()
  // No command matches "מדפסת".
  expect(screen.queryByRole('option', { name: /^דף הבית/ })).toBeNull()

  fireEvent.click(screen.getByRole('option', { name: /מדפסת לא מדפיסה/ }))
  expect(push).toHaveBeenCalledWith('/he/cases/c1')
  // Chosen records are remembered as recent.
  expect(JSON.parse(window.localStorage.getItem('palette:recent:v1')!)).toEqual([{ id: 'case:c1', label: 'מדפסת לא מדפיסה', href: '/he/cases/c1' }])
})

test('English synonyms find Hebrew commands', () => {
  search.mockResolvedValue({ ok: true, cases: [], knowledge: [] })
  open('he')
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'knowledge' } })
  expect(options()).toEqual([expect.stringMatching(/^ידע/)])
})

test('a signed-out search says so instead of "no results"', async () => {
  search.mockResolvedValue({ ok: false, error: 'auth', signedOut: true })
  open('en')
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'printer' } })
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Your sign-in expired'))
})

test.each([
  ['a failed search', { ok: false, error: 'failed' }],
  ['a failed case search', { ok: true, cases: [], knowledge: [], casesFailed: true }],
])('%s says the search failed instead of "no results"', async (_name, result) => {
  search.mockResolvedValue(result)
  open('en')
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'printer' } })
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent("Couldn't search right now"))
})
