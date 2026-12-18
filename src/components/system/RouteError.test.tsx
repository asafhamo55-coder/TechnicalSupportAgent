import { beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import en from '../../../messages/en.json'
import he from '../../../messages/he.json'

const report = vi.fn<(i: { message?: string; route?: string; ref?: string }) => Promise<void>>(async () => {})
vi.mock('@/lib/errors/actions', () => ({ reportClientErrorAction: (i: { message?: string; route?: string; ref?: string }) => report(i) }))
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }), usePathname: () => '/en/cases' }))

const { RouteError } = await import('./RouteError')
const { default: GlobalError } = await import('@/app/global-error')

beforeEach(() => {
  report.mockClear()
  refresh.mockClear()
})

test('a server error shows the friendly message, its digest as reference, and never the message or stack', () => {
  const error = Object.assign(new Error('relation "cases" violates row: ticket text'), { digest: '2468013579' })
  error.stack = 'Error: secret\n    at Page (/var/task/page.js:1:1)'
  const reset = vi.fn()
  render(
    <Intl locale="en">
      <RouteError error={error} reset={reset} />
    </Intl>,
  )
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: en.system.errorTitle })).toBeInTheDocument()
  expect(screen.getByText('2468013579')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: en.system.home })).toHaveAttribute('href', '/en')
  expect(document.body.textContent).not.toMatch(/relation|ticket text|page\.js|at Page/)
  // Already recorded on the server under the digest: no second report.
  expect(report).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: en.system.tryAgain }))
  expect(reset).toHaveBeenCalled()
  expect(refresh).toHaveBeenCalled()
})

test('a browser error gets its own reference, shown and reported (in Hebrew too)', async () => {
  render(
    <Intl locale="he">
      <RouteError error={new Error('boom')} reset={vi.fn()} />
    </Intl>,
  )
  expect(screen.getByRole('heading', { name: he.system.errorTitle })).toBeInTheDocument()
  await waitFor(() => expect(report).toHaveBeenCalledTimes(1))
  const { ref } = report.mock.calls[0][0]
  expect(ref).toMatch(/^E[A-Z2-9]{8}$/)
  expect(screen.getByText(ref!)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: he.system.home })).toHaveAttribute('href', '/he')
})

test('the global boundary renders the same screen without a translation provider', () => {
  const error = Object.assign(new Error('layout exploded'), { digest: '99887766' })
  // global-error renders its own <html>; React warns about nesting it in a test container.
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<GlobalError error={error} reset={vi.fn()} />)
  spy.mockRestore()
  expect(screen.getByRole('heading', { name: en.system.errorTitle })).toBeInTheDocument()
  expect(screen.getByText('99887766')).toBeInTheDocument()
  expect(document.body.textContent).not.toContain('layout exploded')
})
