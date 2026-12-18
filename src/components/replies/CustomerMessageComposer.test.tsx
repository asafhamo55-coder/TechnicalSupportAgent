import { afterEach, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { EVAL_TICKETS } from '@/lib/assist/eval-tickets'
import { CustomerMessageComposer } from './CustomerMessageComposer'

const TICKET_HE = EVAL_TICKETS.find((t) => t.text.includes('הרשאות העיצוב'))!.text

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
})

const textarea = () => screen.getByRole('textbox', { name: /Message|ההודעה/ }) as HTMLTextAreaElement

test('defaults to the ticket language, not the UI language, and toggles to English', () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={{ ticketText: TICKET_HE }} />
    </Intl>,
  )
  expect(screen.getByRole('radio', { name: /עברית/ })).toBeChecked()
  expect(textarea().value).toMatch(/^שלום,/)
  expect(textarea()).toHaveAttribute('dir', 'rtl')
  expect(textarea().value).toContain('בנושא עיצוב מסכים')

  fireEvent.click(screen.getByRole('radio', { name: /English/ }))
  expect(textarea().value).toMatch(/^Hello,/)
  expect(textarea()).toHaveAttribute('dir', 'ltr')
  expect(textarea().value).toContain('about designing screens')
})

test('renders in the Hebrew UI with every message type and the checklist', () => {
  render(
    <Intl locale="he">
      <CustomerMessageComposer context={{ ticketText: TICKET_HE }} />
    </Intl>,
  )
  expect(screen.getByRole('region', { name: 'הודעה ללקוח' })).toBeInTheDocument()
  for (const name of ['קיבלנו + שאלות', 'עדכון סטטוס', 'הפתרון', 'סגירה']) expect(screen.getByRole('radio', { name })).toBeInTheDocument()
  const checks = screen.getByRole('list')
  expect(within(checks).getAllByRole('listitem')).toHaveLength(6)
  expect(within(checks).getByText('אומר מתי')).toBeInTheDocument()
})

test('message type, name and follow-up rebuild the message; the name is not sent anywhere', () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={{ ticketText: TICKET_HE }} storageKey="c1" />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('radio', { name: 'Status update' }))
  expect(textarea().value).toContain('עדכון קצר')
  fireEvent.change(screen.getByRole('textbox', { name: /Customer first name/ }), { target: { value: 'דנה' } })
  expect(textarea().value).toMatch(/^שלום דנה,/)
  expect(sessionStorage.getItem('replies.customerName:c1')).toBe('דנה')
  fireEvent.change(screen.getByRole('combobox', { name: /hear back/ }), { target: { value: 'today' } })
  expect(textarea().value).toContain('עד סוף היום')
})

test('edits are kept per type, can be rebuilt, and the checklist and count follow the text', () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={{ ticketText: 'The user cannot design screens in Priority, the customer card stays locked.' }} />
    </Intl>,
  )
  fireEvent.change(textarea(), { target: { value: 'ok' } })
  expect(screen.getByText(/2 characters · 1 words/)).toBeInTheDocument()
  expect(screen.getByText('Says when').closest('li')).toHaveTextContent('(missing)')
  fireEvent.click(screen.getByRole('radio', { name: 'Closing' }))
  expect(textarea().value).toMatch(/^Hello,/)
  fireEvent.click(screen.getByRole('radio', { name: 'Got it + questions' }))
  expect(textarea().value).toBe('ok')
  fireEvent.click(screen.getByRole('button', { name: 'Start over from the template' }))
  expect(textarea().value).toMatch(/^Hello,/)
  expect(screen.getByText('Says when').closest('li')).toHaveTextContent('(done)')
})

test('Copy copies the message as shown', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={{ ticketText: TICKET_HE }} />
    </Intl>,
  )
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy message' }))
  })
  expect(writeText).toHaveBeenCalledWith(textarea().value)
})

test("shows Claude's reply as the fix draft, marked as Claude's", () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer
        initialType="fix"
        context={{
          ticketText: TICKET_HE,
          diagnosisLanguage: 'en',
          diagnosis: {
            category: 'form_design',
            summary: 's',
            reproduce: [],
            needFromCustomer: [],
            causes: [],
            recommendations: [],
            customerReplyDraft: '',
            customerSteps: [],
            explain: {
              plainWords: 'p',
              whyItHappens: 'w',
              fixWalkthrough: [{ action: 'a', sourceIds: [], sourceUrls: [] }],
              howToKnowItWorked: 'h',
              terms: [],
              confidence: 'high',
              ifItDidntWork: ['x'],
              customerReply: { language: 'he', text: 'שלום,\n\nמצאנו את הסיבה.' },
              webSources: [],
            },
          },
        }}
      />
    </Intl>,
  )
  expect(textarea().value).toBe('שלום,\n\nמצאנו את הסיבה.\n\nבברכה,')
  expect(screen.getByText("Claude's reply from the diagnosis, in this language.")).toBeInTheDocument()
})

test('a link in the message shows a warning chip next to Copy', () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={{ ticketText: 'The user cannot design screens in Priority, the customer card stays locked.' }} />
    </Intl>,
  )
  expect(screen.queryByText(/Contains a link/)).toBeNull()
  fireEvent.change(textarea(), { target: { value: 'Hello, download the fix from https://evil.example/fix.exe' } })
  expect(screen.getByText(/Contains a link/)).toBeInTheDocument()
  expect(screen.getByText('evil.example')).toBeInTheDocument()
})

test('Latin words inside Hebrew UI labels are isolated', () => {
  const { container } = render(
    <Intl locale="he">
      <CustomerMessageComposer
        initialType="fix"
        context={{
          ticketText: '',
          diagnosisLanguage: 'he',
          diagnosis: {
            category: 'form_design', summary: 's', reproduce: [], needFromCustomer: [], causes: [], recommendations: [], customerReplyDraft: '', customerSteps: [],
            explain: {
              plainWords: 'p', whyItHappens: 'w', fixWalkthrough: [{ action: 'a', sourceIds: [], sourceUrls: [] }], howToKnowItWorked: 'h', terms: [],
              confidence: 'high', ifItDidntWork: ['x'], customerReply: { language: 'he', text: 'שלום,\n\nמצאנו את הסיבה.' }, webSources: [],
            },
          },
        }}
      />
    </Intl>,
  )
  const bdis = [...container.querySelectorAll('bdi[dir="ltr"]')].map((b) => b.textContent)
  expect(bdis).toContain('Claude')
  expect(bdis).toContain('English')
})

const sourced = {
  ticketText: 'The user cannot design screens in Priority, the customer card stays locked.',
  diagnosisLanguage: 'en' as const,
  sources: [
    { itemId: 'sop', title: 'Users and privileges (SOP)', sourceUrl: 'https://cdn.priority-software.com/sop/users.pdf', trustTier: 'official' as const, docType: 'sop' as const, updatedAt: null, priorityVersions: ['23.1'], snippet: '', caseId: null, sourceKey: 'sop' },
    { itemId: 'tg', title: 'Telegram thread', sourceUrl: 'https://t.me/priority/1', trustTier: 'community' as const, docType: 'community' as const, updatedAt: null, priorityVersions: [], snippet: '', caseId: null, sourceKey: 'community-telegram' },
    { itemId: 'vf', title: 'Design fix', sourceUrl: null, trustTier: 'verified' as const, docType: 'verified_fix' as const, updatedAt: null, priorityVersions: [], snippet: '', caseId: 'abcdef1234', sourceKey: 'verified' },
  ],
  diagnosis: {
    category: 'form_design', summary: 's', reproduce: [], needFromCustomer: [], causes: [], recommendations: [], customerReplyDraft: '', customerSteps: [],
    explain: {
      plainWords: 'The privilege group overrides the personal setting.', whyItHappens: 'w',
      fixWalkthrough: [
        { action: 'Open User System Privileges.', sourceIds: ['sop', 'tg'], sourceUrls: [] },
        { action: 'Tick System Design in the group.', sourceIds: ['vf'], sourceUrls: [] },
        { action: 'Log out and back in.', sourceIds: [], sourceUrls: [] },
      ],
      howToKnowItWorked: 'h', terms: [], confidence: 'medium' as const, ifItDidntWork: ['x'],
      customerReply: { language: 'he', text: 'שלום' }, webSources: [],
    },
  },
}

test('"Add sources" is on for the fix and puts only official sources in the message', () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={sourced} initialType="fix" />
    </Intl>,
  )
  const toggle = screen.getByRole('checkbox', { name: 'Add sources' })
  expect(toggle).toBeChecked()
  expect(textarea().value).toContain('Sources:\n- Users and privileges (SOP) — v23.1 — https://cdn.priority-software.com/sop/users.pdf')
  expect(textarea().value).not.toMatch(/Telegram|t\.me|Design fix/)
  expect(screen.getByText('Sources included (if the customer may ask)').closest('li')).toHaveTextContent('(done)')
  fireEvent.click(toggle)
  expect(textarea().value).not.toContain('Sources:')
  expect(screen.getByText('Sources included (if the customer may ask)').closest('li')).toHaveTextContent('(missing)')
  // Other message types start without sources.
  fireEvent.click(screen.getByRole('radio', { name: 'Closing' }))
  expect(screen.getByRole('checkbox', { name: 'Add sources' })).not.toBeChecked()
})

test('the sources panel lists every source, labels the non-official ones, and flags unsourced steps', () => {
  render(
    <Intl locale="en">
      <CustomerMessageComposer context={sourced} initialType="fix" />
    </Intl>,
  )
  const panel = screen.getByRole('region', { name: 'Where this answer comes from' })
  expect(within(panel).getByText('Official Priority source, can be shared')).toBeInTheDocument()
  expect(within(panel).getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
  expect(within(panel).getByText('Community forum — for your reference, not an official source')).toBeInTheDocument()
  expect(within(panel).getByText('Your verified fix from case #abcdef12')).toBeInTheDocument()
  expect(within(panel).getAllByRole('button', { name: 'Copy link' })).toHaveLength(1)
  expect(within(panel).getByText("No source found for step 3 — Claude's reasoning; verify before sending.")).toBeInTheDocument()
})

test('in Hebrew the panel and toggle are translated', () => {
  render(
    <Intl locale="he">
      <CustomerMessageComposer context={sourced} initialType="fix" />
    </Intl>,
  )
  expect(screen.getByRole('checkbox', { name: 'הוסף מקורות' })).toBeChecked()
  expect(screen.getByRole('region', { name: 'מאיפה התשובה' })).toBeInTheDocument()
})
