import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Intl } from '@/test/intl'
import type { LiveAnalysis } from '@/lib/assist/analysis-schema'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { EVAL_TICKETS } from '@/lib/assist/eval-tickets'
import { AssistPanel } from './AssistPanel'

test('email ticket shows the mail-method question and copies all questions as a message', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} />
    </Intl>,
  )
  expect(screen.getByText(/Looks like: Email/)).toBeInTheDocument()
  expect(screen.getAllByText(/Which mail method/).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: /Copy all as a message/ }))
  await waitFor(() => expect(writeText).toHaveBeenCalled())
  const message = writeText.mock.calls[0][0] as string
  expect(message).toMatch(/^Hi,/)
  expect(message).toContain('1. Which mail method')
})

test('explains the detected area in plain language, and says when it is not sure yet', () => {
  const { unmount } = render(
    <Intl locale="he">
      <AssistPanel text="כשמדפיסים תעודת משלוח, המסמך יוצא חתוך בצד ימין והלוגו לא מופיע." locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.getByText('מה זה בדרך כלל אומר:')).toBeInTheDocument()
  // Latin runs are bidi-isolated, so the sentence spans several elements: match the whole line.
  const meaning = screen.getByText((_, el) => el?.tagName === 'SPAN' && /^כל מסמך מודפס דרך פורמט הדפסה: עיצוב HTML או תבנית Word/.test(el.textContent ?? ''))
  expect(meaning.querySelector('bdi[dir="ltr"]')?.textContent).toBe('HTML')
  expect(screen.queryByText(/עדיין לא ברור/)).not.toBeInTheDocument()
  unmount()
})

test('not sure: no guessed area or area steps, asks for what is missing and offers Claude as the main action', () => {
  const onAnalyze = vi.fn()
  render(
    <Intl locale="en">
      <AssistPanel text="Users say the reports look strange today" locale="en" related={[]} onAnalyzeInClaude={onAnalyze} />
    </Intl>,
  )
  expect(screen.getByText('I’m not sure yet what this is.')).toBeInTheDocument()
  expect(screen.queryByText(/Looks like:/)).not.toBeInTheDocument()
  expect(screen.queryByText('What this usually means:')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument()
  expect(screen.getByText('Ask the customer for')).toBeInTheDocument()
  expect(screen.getByText(/Which Priority version/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Analyze in Claude' }))
  expect(onAnalyze).toHaveBeenCalled()
})

test('a ticket with a header block: contact lines do not turn it into an email ticket, and names are not messages', () => {
  const ticket =
    'נושא: משתמש עם הרשאת "עיצוב מסמכים" ו"עיצוב מערכת" לא מצליח לעצב מסך (כרטיס לקוח)\nלקוח: לקוח לדוגמה בע"מ\nקוד תקלה: 075, מנהל מערכת – עיצוב מתקדם\nשם: User Example\nדוא"ל: user@example.co.il\n\nתיאור התקלה\nהלקוח סימן למשתמש את הרשאות העיצוב במסך "הרשאות מערכת למשתמש". המשתמש לא מצליח לעצב מסכים, למשל את כרטיס הלקוח.'
  render(
    <Intl locale="he">
      <AssistPanel text={ticket} locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.getByText(/נראה כמו: עיצוב מסכים והתאמה אישית/)).toBeInTheDocument()
  expect(screen.queryByText(/דואר אלקטרוני/)).not.toBeInTheDocument()
  expect(screen.queryByText(/ודא שמתקבלת בדיוק ההודעה/)).not.toBeInTheDocument()
  expect(screen.getAllByText(/התחבר כמשתמש שנתקל בבעיה/).length).toBeGreaterThan(0)
})

test('shows what was already checked and the administrative to-dos apart from the diagnosis', () => {
  const ticket = EVAL_TICKETS.find((x) => x.id === 'real-extension-en')!.text
  render(
    <Intl locale="en">
      <AssistPanel text={ticket} locale="en" related={[]} />
    </Intl>,
  )
  expect(screen.getByText(/Looks like: Priority Web Extension/)).toBeInTheDocument()
  expect(screen.getByText('Already checked by the customer or partner')).toBeInTheDocument()
  expect(screen.getByText('The Priority Plug-in installs successfully on the customer side.')).toBeInTheDocument()
  expect(screen.getByText('Administrative to-dos')).toBeInTheDocument()
  expect(screen.getAllByRole('checkbox')).toHaveLength(2)
  expect(screen.queryByText(/another browser/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/last worked/i)).not.toBeInTheDocument()
})

test('reproduced on a standard install: escalate to Priority, show what was already sent, nothing to ask', () => {
  const ticket = EVAL_TICKETS.find((x) => x.id === 'real-macro-parity-he')!.text
  render(
    <Intl locale="he">
      <AssistPanel text={ticket} locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.getByText('הצעד הבא: פנייה ל-Priority')).toBeInTheDocument()
  expect(screen.getByText('כבר בוצע')).toBeInTheDocument()
  expect(screen.getByText('אין כרגע מה לשאול את הלקוח.')).toBeInTheDocument()
  expect(screen.getAllByText('מתחילים במסך פק"עות.').length).toBeGreaterThan(0)
  expect(screen.queryByText(/טעינה/)).not.toBeInTheDocument()
})

test('empty text shows the hint only', () => {
  render(
    <Intl locale="he">
      <AssistPanel text="" locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.getByText('מתחילים לתאר את הבעיה כדי לקבל הצעות.')).toBeInTheDocument()
})

test('guidance is ordered: 1 reproduce, 2 pinpoint, 3 guide the customer', () => {
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} />
    </Intl>,
  )
  const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  expect(headings).toEqual(['1. Reproduce the issue', '2. Pinpoint the problem', '3. Guide the customer'])
  expect(screen.getByRole('button', { name: 'Copy reproduce steps' })).toBeInTheDocument()
})

test('shows what was read from the ticket and uses it in the reproduce steps', () => {
  render(
    <Intl locale="en">
      <AssistPanel text={'All users: invoices are not sent by mail, "535 5.7.3 Authentication unsuccessful". 25.1 cloud.'} locale="en" related={[]} />
    </Intl>,
  )
  expect(screen.getByText(/From the ticket/)).toBeInTheDocument()
  expect(screen.getByText('v25.1')).toBeInTheDocument()
  expect(screen.getByText('Cloud')).toBeInTheDocument()
  expect(screen.getAllByText(/the same invoice/).length).toBeGreaterThan(0)
})

test('related knowledge shows the relevant passage, not just a link', () => {
  render(
    <Intl locale="en">
      <AssistPanel
        text="Invoices stopped sending by mail, error 535 5.7.3"
        locale="en"
        related={[{ itemId: 'k1', title: 'Send Mail', sourceUrl: 'https://x', trustTier: 'official', docType: 'dev_doc', updatedAt: null, priorityVersions: [], snippet: 'Use MAILMSG to send a message to a user or an email address.', caseId: null }]}
      />
    </Intl>,
  )
  expect(screen.getByText('Use MAILMSG to send a message to a user or an email address.')).toBeInTheDocument()
})

// --- AI-upgraded panel (spec §14) ---

const JOURNAL_TEXT = 'Journal entries import: 40 of 900 lines fail with an error about the transaction date. The other lines load.'

const JOURNAL: LiveAnalysis = {
  grid: {
    what: { is: ['Journal entries import fails'], isNot: ['Other imports'], unknown: [] },
    where: { is: ['Interface for journal entries'], isNot: [], unknown: ['Which company'] },
    when: { is: [], isNot: [], unknown: ['Whether this template worked before'] },
    extent: { is: ['40 of 900 lines fail'], isNot: ['The other 860 lines load'], unknown: [] },
  },
  area: { primary: 'interfaces', secondary: 'database', confidence: 'high', evidence: ['import', 'transaction date'] },
  failureShape: 'partial',
  hypotheses: [
    {
      title: 'The 40 dates fall in a closed period',
      explainsExtent: 'Only lines dated in the closed period fail; the 860 others are in open periods.',
      check: 'Compare the failing dates with the period lock date',
      expected: 'All 40 failing dates are before the lock date',
      sourceIds: ['k1'],
    },
    {
      title: 'Day/month format ambiguity',
      explainsExtent: 'Lines with day > 12 fail; the others parse.',
      check: 'Look at the day value on the failing lines',
      expected: 'Every failing line has day > 12',
      sourceIds: [],
    },
  ],
  reproduce: {
    setup: 'Test company, same interface definition',
    steps: [
      { text: 'Build a 2-line file: line A fails, line B passes', expected: 'A fails with the same message, B loads' },
      { text: "Copy B's date onto A and reload", expected: 'A loads if the cause is the date' },
    ],
  },
  questions: [
    { question: 'Please send the load file and the error list', discriminates: 'Answers H1–H4 at once' },
    { question: 'Has this template worked before?', discriminates: 'Separates a change from a long-standing issue' },
  ],
  customerSteps: ['Open the error list for the load', 'Check the period lock date'],
  customerReply: 'Thanks, we are checking the 40 failing lines.',
}

const SOURCE: RetrievedItem = {
  itemId: 'k1',
  title: 'Closing periods',
  sourceUrl: 'https://x/periods',
  trustTier: 'official',
  docType: 'dev_doc',
  updatedAt: null,
  priorityVersions: [],
  snippet: 'Periods can be locked. Lines dated before the lock date are rejected on import. Unlock the period to load them.',
  highlight: 'Lines dated before the lock date are rejected on import.',
  caseId: null,
}

function renderReady() {
  return render(
    <Intl locale="en">
      <AssistPanel text={JOURNAL_TEXT} locale="en" related={[]} analysis={{ status: 'ready', data: JOURNAL, sources: [SOURCE] }} />
    </Intl>,
  )
}

const before = (a: HTMLElement, b: HTMLElement) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

test('ready analysis renders AI sections in order: facts grid, area, reproduce, pinpoint, guide', () => {
  renderReady()
  expect(screen.getByText('AI analysis')).toBeInTheDocument()
  const grid = screen.getByText('40 of 900 lines fail')
  const isNot = screen.getByText('The other 860 lines load')
  const area = screen.getByText(/Area: Interfaces/)
  const [h1, h2, h3] = screen.getAllByRole('heading', { level: 3 })
  expect(h1.textContent).toBe('1. Reproduce the issue')
  expect(h2.textContent).toBe('2. Pinpoint the problem')
  expect(h3.textContent).toBe('3. Guide the customer')
  expect(before(grid, area)).toBe(true)
  expect(before(isNot, area)).toBe(true)
  expect(before(area, h1)).toBe(true)
  const setup = screen.getByText('Test company, same interface definition')
  expect(before(h1, setup) && before(setup, h2)).toBe(true)
  expect(screen.getByText('A fails with the same message, B loads')).toBeInTheDocument()
  const hyp = screen.getByText('The 40 dates fall in a closed period')
  expect(before(h2, hyp) && before(hyp, h3)).toBe(true)
  expect(screen.getByText('Only lines dated in the closed period fail; the 860 others are in open periods.')).toBeInTheDocument()
  expect(screen.getByText('Compare the failing dates with the period lock date')).toBeInTheDocument()
  expect(screen.getByText('All 40 failing dates are before the lock date')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /Closing periods/ }).length).toBeGreaterThan(0)
  const q = screen.getByText('Please send the load file and the error list')
  expect(before(h3, q)).toBe(true)
  expect(screen.getByText('Open the error list for the load')).toBeInTheDocument()
  expect(screen.getByText('Thanks, we are checking the 40 failing lines.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy reply' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy all steps' })).toBeInTheDocument()
})

test('ready analysis: area shows secondary, confidence and evidence', () => {
  renderReady()
  expect(screen.getByText(/also possibly Database/)).toBeInTheDocument()
  expect(screen.getByText('High confidence')).toBeInTheDocument()
  expect(screen.getByText('transaction date')).toBeInTheDocument()
})

test('ready analysis: each question shows a muted "Why:" line and copy-all uses the AI questions', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  renderReady()
  expect(screen.getAllByText('Why:')).toHaveLength(2)
  expect(screen.getByText('Answers H1–H4 at once')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Copy all as a message/ }))
  await waitFor(() => expect(writeText).toHaveBeenCalled())
  const message = writeText.mock.calls[0][0] as string
  expect(message).toMatch(/^Hi,/)
  expect(message).toContain('1. Please send the load file and the error list')
  expect(message).not.toContain('Answers H1')
})

test('ready analysis: copy reproduce steps includes setup and expected results', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  renderReady()
  fireEvent.click(screen.getByRole('button', { name: 'Copy reproduce steps' }))
  await waitFor(() => expect(writeText).toHaveBeenCalled())
  const copied = writeText.mock.calls[0][0] as string
  expect(copied).toContain('Test company, same interface definition')
  expect(copied).toContain('1. Build a 2-line file: line A fails, line B passes')
  expect(copied).toContain('Expected: A fails with the same message, B loads')
})

test('related knowledge renders the highlight sentence as <mark> inside its snippet', () => {
  const { container } = render(
    <Intl locale="en">
      <AssistPanel text={JOURNAL_TEXT} locale="en" related={[SOURCE]} />
    </Intl>,
  )
  const mark = container.querySelector('mark')
  expect(mark).not.toBeNull()
  expect(mark!.textContent).toBe('Lines dated before the lock date are rejected on import.')
  expect(mark!.parentElement!.textContent).toBe(SOURCE.snippet)
})

test('loading: shows the analyzing indicator while the rules guidance stays visible', () => {
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} analysis={{ status: 'loading' }} />
    </Intl>,
  )
  expect(screen.getByRole('status')).toHaveTextContent('Analyzing the ticket…')
  expect(screen.getByText(/Looks like: Email/)).toBeInTheDocument()
  expect(screen.getAllByText(/Which mail method/).length).toBeGreaterThan(0)
  expect(screen.queryByText('AI analysis')).not.toBeInTheDocument()
})

test('failed: falls back to rules guidance with a subtle note', () => {
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} analysis={{ status: 'failed' }} />
    </Intl>,
  )
  expect(screen.getByText(/Automatic analysis isn.t available right now/)).toBeInTheDocument()
  expect(screen.getByText(/Looks like: Email/)).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByText('AI analysis')).not.toBeInTheDocument()
})

test('off (no API key): a calm quick-hints line, never the "unavailable" note', () => {
  render(
    <Intl locale="en">
      <AssistPanel text="Invoices stopped sending by mail, error 535 5.7.3" locale="en" related={[]} analysis={{ status: 'off' }} />
    </Intl>,
  )
  expect(screen.getByText('Quick hints — for a full diagnosis, analyze in Claude')).toBeInTheDocument()
  expect(screen.queryByText(/isn.t available/)).not.toBeInTheDocument()
  expect(screen.getByText(/Looks like: Email/)).toBeInTheDocument()
})

test('off in Hebrew: רמזים מהירים, without the "לא זמין" note', () => {
  render(
    <Intl locale="he">
      <AssistPanel text="המיילים לא יוצאים מהמערכת מאז הבוקר, שגיאה 535 5.7.3" locale="he" related={[]} analysis={{ status: 'off' }} />
    </Intl>,
  )
  expect(screen.getByText(/רמזים מהירים/)).toBeInTheDocument()
  expect(screen.queryByText(/לא זמין כרגע/)).not.toBeInTheDocument()
})

const MACRO_TICKET = [
  'נושא: בממשק ה-Web אי אפשר להקליט מחדש מקרו שעבד בממשק החלונאי',
  'גרסה: 26.1',
  'ללקוח יש מקרו שעבד תקין בממשק החלונאי. אחרי המעבר לממשק ה-Web אי אפשר להקליט אותו מחדש.',
  '',
  'שלבי המקרו',
  '',
  'מתחילים במסך פק"עות.',
  'חוזרים למסך פק"עות.',
  'מדביקים את הנספחים במסך הבן "נספחים".',
  '',
  'תוצאה צפויה: אפשר לעצור את ההקלטה, המקרו נשמר ועובד בממשק ה-Web.',
  'תוצאה בפועל: אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.',
].join('\n')

test("ticket's own steps: the actual result is labelled actual (from the ticket), the expected result expected", () => {
  render(
    <Intl locale="he">
      <AssistPanel text={MACRO_TICKET} locale="he" related={[]} />
    </Intl>,
  )
  const actual = screen.getByText('בפועל (לפי הפנייה):', { exact: false })
  expect(actual).toHaveTextContent('אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.')
  const expectedLines = screen.getAllByText('צפוי:', { exact: false }).map((e) => e.textContent ?? '')
  expect(expectedLines.some((l) => l.includes('אפשר לעצור את ההקלטה, המקרו נשמר ועובד בממשק ה-Web.'))).toBe(true)
  // The actual result is never shown under "expected".
  expect(expectedLines.some((l) => l.includes('אי אפשר לעצור'))).toBe(false)
  // The actual line sits in the same step as the ticket's last step.
  expect(actual.closest('li')).toHaveTextContent('מדביקים את הנספחים במסך הבן "נספחים".')
})

test('Hebrew: the AI panel renders with Hebrew labels', () => {
  render(
    <Intl locale="he">
      <AssistPanel text={JOURNAL_TEXT} locale="he" related={[]} analysis={{ status: 'ready', data: JOURNAL, sources: [SOURCE] }} />
    </Intl>,
  )
  expect(screen.getByText('ניתוח AI')).toBeInTheDocument()
  expect(screen.getAllByText('למה:')).toHaveLength(2)
})

test('rules mode shows the expected result under reproduce steps that have one', () => {
  render(
    <Intl locale="en">
      <AssistPanel
        text="Our monthly journal entry import fails on about 40 of 900 lines. Error mentions transaction date. 25.1 cloud."
        locale="en"
        related={[]}
      />
    </Intl>,
  )
  expect(screen.getAllByText(/^Expected:/).length).toBeGreaterThan(0)
})

test('rules mode: why under the meaning, where / you-should-see under checks, and a terms list', () => {
  const { unmount } = render(
    <Intl locale="en">
      <AssistPanel text={EVAL_TICKETS.find((x) => x.id === 'api-licence-en')!.text} locale="en" related={[]} />
    </Intl>,
  )
  expect(screen.getByText('Why it usually happens:')).toBeInTheDocument()
  expect(screen.getAllByText(/^Where:/)).toHaveLength(1)
  expect(screen.getAllByText(/^You should see:/)).toHaveLength(3)
  expect(screen.getByRole('heading', { name: 'Terms' })).toBeInTheDocument()
  expect(screen.getByText(/^API User Name\b/, { selector: 'dt' })).toBeInTheDocument()
  unmount()
  // An area whose playbook has none of them shows none of the new labels.
  render(
    <Intl locale="he">
      <AssistPanel text="כשמדפיסים תעודת משלוח, המסמך יוצא חתוך בצד ימין והלוגו לא מופיע." locale="he" related={[]} />
    </Intl>,
  )
  expect(screen.queryByText('מונחים')).not.toBeInTheDocument()
})
