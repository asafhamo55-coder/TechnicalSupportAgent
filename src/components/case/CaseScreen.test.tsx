import { expect, test, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import type { CaseDetail } from '@/lib/cases/repo'

const related = vi.fn(async (_text: string) => [])
vi.mock('@/lib/assist/actions', () => ({ relatedKnowledgeAction: (t: string) => related(t) }))
vi.mock('@/lib/cases/actions', () => ({ stepFeedbackAction: vi.fn(), closeCaseAction: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

const { CaseScreen } = await import('./CaseScreen')

const detail = (): CaseDetail => ({
  id: 'c1', created_at: '2026-12-10', title: 't', body: 'Invoices stopped sending by mail, error 535 5.7.3', label: null,
  priority_version: null, deployment: null, interface: null, category: null, status: 'open', locale: 'en', closed_at: null,
  diagnosis: null, feedback: [], sources: [],
})

test('related knowledge is fetched once per case, not on every poll refresh', async () => {
  const { rerender } = render(<Intl locale="en"><CaseScreen detail={detail()} /></Intl>)
  await waitFor(() => expect(related).toHaveBeenCalledTimes(1))
  // A poll refresh hands the component a fresh detail object for the same case.
  rerender(<Intl locale="en"><CaseScreen detail={detail()} /></Intl>)
  rerender(<Intl locale="en"><CaseScreen detail={detail()} /></Intl>)
  await new Promise((r) => setTimeout(r, 20))
  expect(related).toHaveBeenCalledTimes(1)
})
