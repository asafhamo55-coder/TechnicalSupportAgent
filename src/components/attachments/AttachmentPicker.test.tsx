import { beforeEach, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Intl } from '@/test/intl'

vi.mock('@/lib/cases/actions', () => ({ createCaseAction: vi.fn(async () => ({})), createCaseForClaudeAction: vi.fn() }))
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }), usePathname: () => '/en/cases/new' }))
vi.mock('@/lib/assist/actions', () => ({ relatedKnowledgeAction: vi.fn(async () => ({ ok: true, items: [] })) }))
vi.mock('@/lib/assist/analyze-action', () => ({ analyzeTicketAction: vi.fn(async () => ({ ok: false, error: 'failed' })) }))
vi.mock('@/lib/attachments/actions', () => ({
  listAttachmentsAction: vi.fn(async () => []),
  removeAttachmentAction: vi.fn(async () => ({ ok: true })),
}))
const upload = vi.fn(async (_caseId: string, img: { file: File }) => ({
  ok: true as const,
  attachment: { id: 'a1', filename: img.file.name, mime: img.file.type, width: null, height: null, url: null },
}))
vi.mock('@/lib/attachments/browser', () => ({
  prepareImage: async (file: File) => ({ file }),
  uploadAttachment: (caseId: string, img: { file: File }) => upload(caseId, img),
}))

const { NewTicketForm } = await import('@/components/case/NewTicketForm')
const { PendingAttachments, usePendingAttachments } = await import('./PendingAttachments')
const { clipboardImages } = await import('./AttachmentPicker')

let n = 0
beforeEach(() => {
  upload.mockClear()
  push.mockClear()
  URL.createObjectURL = vi.fn(() => `blob:test/${++n}`)
  URL.revokeObjectURL = vi.fn()
})

const png = (name = 'image.png', size = 100) => new File([new Uint8Array(size)], name, { type: 'image/png' })

function paste(files: File[], text = '') {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
  Object.defineProperty(event, 'clipboardData', {
    value: {
      items: files.map((f) => ({ kind: 'file', type: f.type, getAsFile: () => f })),
      files,
      getData: (t: string) => (t === 'text/plain' ? text : ''),
    },
  })
  document.dispatchEvent(event)
  return event
}

function Harness() {
  const state = usePendingAttachments()
  return <PendingAttachments state={state} />
}

test('pasting a screenshot anywhere on the page adds a thumbnail with a remove button', async () => {
  render(<Intl locale="en"><Harness /></Intl>)
  let ev!: ClipboardEvent
  await act(async () => {
    ev = paste([png()])
  })
  expect(ev.defaultPrevented).toBe(true)
  const list = await screen.findByRole('list')
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  expect(screen.getByText('1 of 8')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^View screenshot-.*\.png full size$/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /^Remove screenshot-/ }))
  expect(screen.queryByRole('list')).not.toBeInTheDocument()
})

test('a text paste is left alone', async () => {
  render(<Intl locale="en"><Harness /></Intl>)
  let ev!: ClipboardEvent
  await act(async () => {
    ev = paste([], 'some text')
  })
  expect(ev.defaultPrevented).toBe(false)
  expect(screen.queryByRole('list')).not.toBeInTheDocument()
})

test('choosing files rejects wrong types and anything past 8, with a message', async () => {
  render(<Intl locale="en"><Harness /></Intl>)
  const input = screen.getByLabelText('Choose images', { selector: 'input' })
  const files = [new File(['x'], 'notes.pdf', { type: 'application/pdf' }), ...Array.from({ length: 9 }, (_, i) => png(`s${i}.png`))]
  await act(async () => {
    fireEvent.change(input, { target: { files } })
  })
  await waitFor(() => expect(screen.getAllByRole('listitem').filter((li) => li.closest('ul.grid'))).toHaveLength(8))
  expect(screen.getByText('notes.pdf: only PNG, JPEG, WebP or GIF images can be attached.')).toBeInTheDocument()
  expect(screen.getByText('s8.png: a case can have up to 8 screenshots.')).toBeInTheDocument()
  // Full: the drop zone is gone.
  expect(screen.queryByTestId('attachment-dropzone')).not.toBeInTheDocument()
})

test('the privacy hint is shown in both languages', () => {
  const { unmount } = render(<Intl locale="en"><Harness /></Intl>)
  expect(screen.getByText(/Screenshots stay private to you; crop out customer personal details when you can\./)).toBeInTheDocument()
  unmount()
  render(<Intl locale="he"><Harness /></Intl>)
  expect(screen.getByText(/צילומי המסך נשמרים פרטיים/)).toBeInTheDocument()
})

test('clipboardImages names pasted screenshots and ignores non-images', () => {
  const out = clipboardImages({
    items: [
      { kind: 'string', type: 'text/plain', getAsFile: () => null },
      { kind: 'file', type: 'image/png', getAsFile: () => png() },
    ],
    files: [],
  } as unknown as DataTransfer)
  expect(out).toHaveLength(1)
  expect(out[0].name).toMatch(/^screenshot-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.png$/)
})

test('"Create case" with screenshots creates the case, uploads them, then opens the case', async () => {
  const actions = await import('@/lib/cases/actions')
  vi.mocked(actions.createCaseForClaudeAction).mockResolvedValue({ ok: true, caseId: 'c-7', locale: 'en' })
  render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
  fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: 'Invoices stopped sending by mail, error 535 5.7.3' } })
  await act(async () => {
    paste([png('perms.png'), png('error.png')])
  })
  expect(await screen.findByText('2 of 8')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Create case' }))
  await waitFor(() => expect(push).toHaveBeenCalledWith('/en/cases/c-7'))
  expect(actions.createCaseForClaudeAction).toHaveBeenCalledTimes(1)
  expect(actions.createCaseAction).not.toHaveBeenCalled()
  expect(upload.mock.calls.map(([caseId, img]) => [caseId, img.file.name])).toEqual([
    ['c-7', 'perms.png'],
    ['c-7', 'error.png'],
  ])
})

test('the Hebrew counter follows the locale ("2 מתוך 8"), not a forced left-to-right order', async () => {
  render(<Intl locale="he"><Harness /></Intl>)
  await act(async () => {
    paste([png('a.png'), png('b.png')])
  })
  const counter = await screen.findByText('2 מתוך 8')
  expect(counter.closest('[dir="ltr"]')).toBeNull()
})

test('a rejection warning stays after a later successful add, until dismissed', async () => {
  render(<Intl locale="en"><Harness /></Intl>)
  const input = screen.getByLabelText('Choose images', { selector: 'input' })
  await act(async () => {
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.pdf', { type: 'application/pdf' })] } })
  })
  const message = 'notes.pdf: only PNG, JPEG, WebP or GIF images can be attached.'
  expect(await screen.findByText(message)).toBeInTheDocument()
  await act(async () => {
    paste([png('ok.png')])
  })
  expect(await screen.findByText('1 of 8')).toBeInTheDocument()
  expect(screen.getByText(message)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(message)).not.toBeInTheDocument()
})

test('the "Opens in Claude" hint belongs to the Analyze in Claude button only', () => {
  render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
  const analyze = screen.getByRole('button', { name: 'Analyze in Claude' })
  expect(analyze).toHaveAccessibleDescription(/Creates the case and opens it in Claude/)
  expect(screen.getByRole('button', { name: 'Create case' })).not.toHaveAccessibleDescription(/Claude/)
})

test('an expired session while creating the case shows "sign in again" instead of crashing', async () => {
  const actions = await import('@/lib/cases/actions')
  vi.mocked(actions.createCaseForClaudeAction).mockResolvedValue({ ok: false, error: 'auth', signedOut: true })
  render(<Intl locale="en"><NewTicketForm locale="en" /></Intl>)
  fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: 'Invoices stopped sending by mail, error 535 5.7.3' } })
  await act(async () => {
    paste([png('perms.png')])
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create case' }))
  expect(await screen.findByText('Your sign-in expired — sign in again')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sign in again' })).toHaveAttribute('href', '/en/login?next=%2Fen%2Fcases%2Fnew')
  expect(push).not.toHaveBeenCalled()
  expect(upload).not.toHaveBeenCalled()
})
