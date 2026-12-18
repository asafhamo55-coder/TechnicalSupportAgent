import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import type { LiveAnalysis } from '@/lib/assist/analysis-schema'

vi.mock('@/lib/cases/actions', () => ({ createCaseAction: vi.fn(async () => ({})), createCaseForClaudeAction: vi.fn() }))
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/en/cases/new' }))
vi.mock('@/lib/assist/actions', () => ({ relatedKnowledgeAction: vi.fn(async () => ({ ok: true, items: [] })) }))
vi.mock('@/lib/assist/analyze-action', () => ({ analyzeTicketAction: vi.fn(async () => ({ ok: false, error: 'failed' })) }))
const { NewTicketForm } = await import('./NewTicketForm')
const { analyzeTicketAction } = await import('@/lib/assist/analyze-action')
const analyze = vi.mocked(analyzeTicketAction)

test('pasting a ticket fills the optional details, and a manual change is kept', () => {
  render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
  const body = screen.getByLabelText('Describe the problem')
  fireEvent.change(body, { target: { value: 'Some users cannot send mail. Priority 24.1 on-prem, Windows client.' } })
  expect((screen.getByLabelText('Priority version') as HTMLInputElement).value).toBe('24.1')
  expect((screen.getByLabelText('Deployment') as HTMLSelectElement).value).toBe('onprem')
  expect((screen.getByLabelText('Interface') as HTMLSelectElement).value).toBe('windows')
  // The technician corrects the version; later typing must not overwrite it.
  fireEvent.change(screen.getByLabelText('Priority version'), { target: { value: '24.0' } })
  fireEvent.change(body, { target: { value: 'Some users cannot send mail. Priority 24.1 on-prem, Windows client. Still failing.' } })
  expect((screen.getByLabelText('Priority version') as HTMLInputElement).value).toBe('24.0')
})

function analysisWithReply(reply: string): LiveAnalysis {
  const empty = { is: [], isNot: [], unknown: [] }
  return {
    grid: { what: empty, where: empty, when: empty, extent: empty },
    area: { primary: 'interfaces', secondary: null, confidence: 'medium', evidence: [] },
    failureShape: 'partial',
    hypotheses: [],
    reproduce: { setup: 'Test company', steps: [{ text: 'Load the file', expected: 'It fails' }] },
    questions: [],
    customerSteps: [],
    customerReply: reply,
  }
}

const TEXT_A = 'Journal entries import: 40 of 900 lines fail with a transaction date error.'
const TEXT_B = 'Journal entries import: 40 of 900 lines fail with a transaction date error. Started today.'

describe('live AI analysis', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    analyze.mockReset()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  test('calls the action once, only after typing pauses for 1500 ms with at least 40 characters', async () => {
    analyze.mockResolvedValue({ ok: true, analysis: analysisWithReply('Reply A'), sources: [] })
    render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
    const body = screen.getByLabelText('Describe the problem')

    fireEvent.change(body, { target: { value: 'Too short to analyze, under forty.' } })
    await act(async () => vi.advanceTimersByTime(3000))
    expect(analyze).not.toHaveBeenCalled()

    fireEvent.change(body, { target: { value: TEXT_A } })
    await act(async () => vi.advanceTimersByTime(1499))
    expect(analyze).not.toHaveBeenCalled()
    await act(async () => vi.advanceTimersByTime(1))
    expect(analyze).toHaveBeenCalledTimes(1)
    expect(analyze).toHaveBeenCalledWith({ text: TEXT_A, locale: 'en' })
    expect(screen.getByText('Reply A')).toBeInTheDocument()

    // Same text again (only trailing whitespace differs): no second call.
    fireEvent.change(body, { target: { value: `${TEXT_A}  ` } })
    await act(async () => vi.advanceTimersByTime(3000))
    expect(analyze).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Reply A')).toBeInTheDocument()
  })

  test('shows the analyzing indicator while the call is in flight', async () => {
    analyze.mockReturnValue(new Promise(() => {}))
    render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
    fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: TEXT_A } })
    await act(async () => vi.advanceTimersByTime(1500))
    expect(screen.getByRole('status')).toHaveTextContent('Analyzing the ticket…')
  })

  test('ignores a stale response that arrives after a newer one', async () => {
    type Result = Awaited<ReturnType<typeof analyzeTicketAction>>
    const pending: Record<string, (r: Result) => void> = {}
    analyze.mockImplementation(
      (input: unknown) => new Promise<Result>((resolve) => (pending[(input as { text: string }).text] = resolve)),
    )
    render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
    const body = screen.getByLabelText('Describe the problem')

    fireEvent.change(body, { target: { value: TEXT_A } })
    await act(async () => vi.advanceTimersByTime(1500))
    fireEvent.change(body, { target: { value: TEXT_B } })
    await act(async () => vi.advanceTimersByTime(1500))
    expect(analyze).toHaveBeenCalledTimes(2)

    await act(async () => pending[TEXT_B]({ ok: true, analysis: analysisWithReply('Reply B'), sources: [] }))
    expect(screen.getByText('Reply B')).toBeInTheDocument()
    await act(async () => pending[TEXT_A]({ ok: true, analysis: analysisWithReply('Reply A'), sources: [] }))
    expect(screen.getByText('Reply B')).toBeInTheDocument()
    expect(screen.queryByText('Reply A')).not.toBeInTheDocument()
  })

  test('a failed analysis keeps the rules guidance and shows a subtle note', async () => {
    analyze.mockResolvedValue({ ok: false, error: 'failed' })
    render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
    fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: TEXT_A } })
    await act(async () => vi.advanceTimersByTime(1500))
    expect(screen.getByText(/Automatic analysis isn.t available right now/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: '1. Reproduce the issue' })).toBeInTheDocument()
  })

  test('an expired session shows the sign-in-again prompt, not "unavailable"', async () => {
    analyze.mockResolvedValue({ ok: false, error: 'auth', signedOut: true })
    render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
    fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: TEXT_A } })
    await act(async () => vi.advanceTimersByTime(1500))
    expect(screen.getByText('Your sign-in expired — sign in again')).toBeInTheDocument()
    expect(screen.queryByText(/isn.t available/)).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  test('AI switched off (aiEnabled=false): no analysis call, quick hints straight away', async () => {
    analyze.mockClear()
    render(<Intl locale="en"><NewTicketForm locale="en" aiEnabled={false} /></Intl>)
    fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: TEXT_A } })
    await act(async () => vi.advanceTimersByTime(1500))
    expect(analyze).not.toHaveBeenCalled()
    expect(screen.getByText('Quick hints — for a full diagnosis, analyze in Claude')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

test('"Analyze in Claude" saves the case, opens Claude on it in a new tab, and goes to the case page', async () => {
  const tab = { location: { href: '' }, close: vi.fn() }
  const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  const actions = await import('@/lib/cases/actions')
  vi.mocked(actions.createCaseForClaudeAction).mockResolvedValue({ ok: true, caseId: 'c-42', locale: 'en' })
  render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
  fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: 'Invoices stopped sending by mail, error 535 5.7.3' } })
  fireEvent.click(screen.getByRole('button', { name: /Analyze in Claude/ }))
  expect(open).toHaveBeenCalledTimes(1) // opened synchronously inside the click, so it is not popup-blocked
  await vi.waitFor(() => expect(tab.location.href).toContain('https://claude.ai/new?q='))
  expect(decodeURIComponent(tab.location.href)).toContain('c-42')
  expect(push).toHaveBeenCalledWith('/en/cases/c-42')
  open.mockRestore()
})
