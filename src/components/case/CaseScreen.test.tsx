import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Intl } from '@/test/intl'
import type { CaseDetail } from '@/lib/cases/repo'

const related = vi.fn(async (_text: string) => ({ ok: true as const, items: [] }))
vi.mock('@/lib/assist/actions', () => ({ relatedKnowledgeAction: (t: string) => related(t) }))
const stepFeedback = vi.fn<(input: unknown) => Promise<{ ok: true } | { ok: false; error: 'failed' }>>(async () => ({ ok: true }))
const openedInClaude = vi.fn(async (id: string) => ({ ok: true as const, id }))
vi.mock('@/lib/cases/actions', () => ({
  stepFeedbackAction: (i: unknown) => stepFeedback(i),
  closeCaseAction: vi.fn(),
  openedInClaudeAction: (id: string) => openedInClaude(id),
}))
const connectorUrl = vi.fn(async (): Promise<{ ok: true; url: string } | { ok: false; error: 'notConfigured' }> => ({ ok: true, url: 'https://app.example/mcp/SECRET' }))
vi.mock('@/lib/health/actions', () => ({ connectorUrlAction: () => connectorUrl() }))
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

const diagnosed = (status: CaseDetail['status']): CaseDetail => ({
  ...detail(),
  status,
  diagnosis: {
    id: 'd1',
    created_at: '2026-12-10',
    retrievedIds: [],
    result: {
      category: 'email',
      summary: 'SMTP basic auth was retired.',
      needFromCustomer: [],
      causes: [{ title: 'Basic SMTP auth disabled', likelihood: 'likely', why: '', confirm: [], fix: [] }],
      recommendations: [],
      customerReplyDraft: '',
      reproduce: [],
      customerSteps: [],
    },
  },
})

const headerActions = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-page-actions]')!

test('the header carries the title, status meta and the primary actions (Open in Claude, Close case)', () => {
  const { container } = render(
    <Intl locale="en">
      <CaseScreen detail={diagnosed('open')} header={{ title: 'Invoices stopped sending', meta: <span>Open</span> }} />
    </Intl>,
  )
  expect(screen.getByRole('heading', { level: 1, name: 'Invoices stopped sending' })).toBeInTheDocument()
  const actions = within(headerActions(container))
  expect(actions.getByRole('link', { name: /Open in Claude/ })).toHaveAttribute('target', '_blank')
  expect(actions.getByRole('button', { name: 'Close case' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'All cases' })).toHaveAttribute('href', '/en/cases')
})

test('a closed case offers no Close action; an undiagnosed one makes Open in Claude the header action', () => {
  const { container, unmount } = render(
    <Intl locale="en">
      <CaseScreen detail={diagnosed('resolved')} />
    </Intl>,
  )
  expect(within(headerActions(container)).queryByRole('button', { name: 'Close case' })).toBeNull()
  unmount()
  const second = render(
    <Intl locale="en">
      <CaseScreen detail={detail()} />
    </Intl>,
  )
  expect(within(headerActions(second.container)).getByRole('link', { name: /Open in Claude/ })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 't' })).toBeInTheDocument()
  expect(screen.getByText('No diagnosis yet')).toBeInTheDocument()
})

const step = (text: string) => ({ text, sourceIds: [], agentReasoning: true })

test('a step marked "worked" surfaces a "Save this fix" prompt that opens the pre-filled close form', async () => {
  const d = diagnosed('open')
  d.diagnosis!.result.causes[0].fix = [step('Switch to OAuth'), step('Restart TTS')]
  d.feedback = [{ causeIndex: 0, stepIndex: 1, outcome: 'worked' }]
  render(
    <Intl locale="en">
      <CaseScreen detail={d} />
    </Intl>,
  )
  const prompt = screen.getByRole('region', { name: 'A step worked. Save this fix?' })
  fireEvent.click(within(prompt).getByRole('button', { name: 'Save this fix' }))
  // Only the step that worked goes into "Fix that worked".
  await waitFor(() => expect(screen.getByLabelText('Fix that worked')).toHaveValue('Restart TTS'))
})

test('no save prompt without a worked step; ?save=1 opens the close form directly', () => {
  const { unmount } = render(
    <Intl locale="en">
      <CaseScreen detail={diagnosed('open')} />
    </Intl>,
  )
  expect(screen.queryByRole('region', { name: 'A step worked. Save this fix?' })).toBeNull()
  unmount()
  render(
    <Intl locale="en">
      <CaseScreen detail={diagnosed('open')} autoOpenSave />
    </Intl>,
  )
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('a resolved case confirms the fix was saved', () => {
  render(
    <Intl locale="en">
      <CaseScreen detail={diagnosed('resolved')} />
    </Intl>,
  )
  expect(screen.getByText(/Fix saved/)).toBeInTheDocument()
})

test('a step tick that fails to save is rolled back', async () => {
  stepFeedback.mockResolvedValueOnce({ ok: false, error: 'failed' })
  const d = diagnosed('open')
  d.diagnosis!.result.causes[0].fix = [step('Switch to OAuth')]
  render(
    <Intl locale="en">
      <CaseScreen detail={d} />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Step 1: Not tried. Tap to change.' }))
  await waitFor(() => expect(stepFeedback).toHaveBeenCalledWith({ caseId: 'c1', causeIndex: 0, stepIndex: 0, outcome: 'tried' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Step 1: Not tried. Tap to change.' })).toBeInTheDocument())
})

test('clicking Open in Claude stamps the case as opened (the link still opens in a new tab)', () => {
  render(<Intl locale="en"><CaseScreen detail={detail()} /></Intl>)
  const link = screen.getByRole('link', { name: /Open in Claude/ })
  expect(link).toHaveAttribute('target', '_blank')
  fireEvent.click(link)
  expect(openedInClaude).toHaveBeenCalledWith('c1')
})

const BANNER = "Claude isn't connected to the app"

test('the setup banner shows its reason and steps; none without a reason or once there is a diagnosis', () => {
  const first = render(<Intl locale="en"><CaseScreen detail={detail()} claudeSetup="never" /></Intl>)
  const banner = screen.getByRole('region', { name: BANNER })
  expect(within(banner).getByText(/hasn't reached this app yet/)).toBeInTheDocument()
  expect(within(banner).getByText('Name: Priority Support Agent')).toBeInTheDocument()
  // The secret is fetched on click, never rendered.
  expect(document.body.innerHTML).not.toContain('SECRET')
  first.unmount()

  const second = render(<Intl locale="en"><CaseScreen detail={detail()} claudeSetup="noResponse" /></Intl>)
  expect(screen.getByText(/more than 10 minutes ago/)).toBeInTheDocument()
  second.unmount()

  const third = render(<Intl locale="en"><CaseScreen detail={detail()} /></Intl>)
  expect(screen.queryByRole('region', { name: BANNER })).toBeNull()
  third.unmount()

  render(<Intl locale="en"><CaseScreen detail={diagnosed('open')} claudeSetup="never" /></Intl>)
  expect(screen.queryByRole('region', { name: BANNER })).toBeNull()
})

test('the Hebrew banner is translated', () => {
  render(<Intl locale="he"><CaseScreen detail={{ ...detail(), locale: 'he' }} claudeSetup="never" /></Intl>)
  expect(screen.getByRole('region', { name: 'Claude לא מחובר לאפליקציה' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'העתק את כתובת המחבר' })).toBeInTheDocument()
})

test('Copy connector URL fetches the URL from the server on click and copies it, without showing it', async () => {
  const writeText = vi.fn(async (text: string) => void text)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(<Intl locale="en"><CaseScreen detail={detail()} claudeSetup="never" /></Intl>)
  expect(connectorUrl).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Copy connector URL' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://app.example/mcp/SECRET'))
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  expect(document.body.innerHTML).not.toContain('SECRET')
})

test('Copy connector URL explains when the URL is not set up', async () => {
  connectorUrl.mockResolvedValueOnce({ ok: false, error: 'notConfigured' })
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => {}) }, configurable: true })
  render(<Intl locale="en"><CaseScreen detail={detail()} claudeSetup="never" /></Intl>)
  fireEvent.click(screen.getByRole('button', { name: 'Copy connector URL' }))
  expect(await screen.findByText(/connector URL isn't set up yet/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'See the Account page' })).toHaveAttribute('href', '/en/account')
})
