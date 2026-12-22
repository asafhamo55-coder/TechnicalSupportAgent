import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { TAXONOMY, type Diagnosis } from '@/lib/ai/schemas'
import en from '../../../messages/en.json'
import he from '../../../messages/he.json'
import { Intl } from '@/test/intl'
import { DiagnosisView } from './DiagnosisView'

// jsdom has no ResizeObserver; the Radix popover behind glossary terms measures with it.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const diagnosis: Diagnosis = {
  category: 'email',
  summary: 'Invoices stopped sending by mail since Monday.',
  needFromCustomer: [{ question: 'Which mail method?', why: 'differs' }],
  causes: [
    {
      title: 'Basic SMTP auth disabled',
      likelihood: 'very_likely',
      why: 'MS retired it',
      confirm: [{ text: 'Check log', sourceIds: [], agentReasoning: true }],
      fix: [{ text: 'Switch to O365', sourceIds: [], agentReasoning: true }],
    },
    {
      title: 'Mail method was redefined',
      likelihood: 'possible',
      why: 'Upgrade wiped it',
      confirm: [{ text: 'Check method', sourceIds: [], agentReasoning: true }],
      fix: [{ text: 'Re-enter it', sourceIds: [], agentReasoning: true }],
    },
  ],
  recommendations: [{ kind: 'preventive', text: 'Audit all customers on basic SMTP before Dec 31' }],
  customerReplyDraft: 'Hi, we found the cause…',
  reproduce: [],
  customerSteps: [],
}

test('every taxonomy key has a label in both locales', () => {
  for (const key of TAXONOMY) {
    expect(en.taxonomy[key], `en ${key}`).toBeTruthy()
    expect(he.taxonomy[key], `he ${key}`).toBeTruthy()
  }
})

test('composes summary, need-from-customer, causes and recommendations', () => {
  render(
    <Intl locale="he">
      <DiagnosisView diagnosis={diagnosis} sources={[]} feedback={[]} onFeedback={() => {}} locale="he" />
    </Intl>,
  )
  expect(screen.getByText('דואר אלקטרוני')).toBeInTheDocument()
  expect(screen.getByText('Invoices stopped sending by mail since Monday.')).toBeInTheDocument()
  expect(screen.getByText('צריך מהלקוח (1)')).toBeInTheDocument()
  expect(screen.getByText('Basic SMTP auth disabled')).toBeInTheDocument()
  expect(screen.getByText('Mail method was redefined')).toBeInTheDocument()
  expect(screen.getByText('Audit all customers on basic SMTP before Dec 31')).toBeInTheDocument()
  // The old reply draft now opens in the single customer message composer.
  const composer = screen.getByRole('region', { name: 'הודעה ללקוח' })
  expect(within(composer).getByRole('textbox', { name: 'ההודעה' })).toHaveValue('Hello,\n\nWe found the cause…\n\nBest regards,')
})

test('an unknown category falls back to "Other"', () => {
  render(
    <Intl locale="en">
      <DiagnosisView diagnosis={{ ...diagnosis, category: 'nonsense' }} sources={[]} feedback={[]} onFeedback={() => {}} locale="en" />
    </Intl>,
  )
  expect(screen.getByText('Other')).toBeInTheDocument()
})

test('shows 1 reproduce, 2 pinpoint, 3 guide the customer, in that order, each copyable', () => {
  const d: Diagnosis = {
    ...diagnosis,
    reproduce: [{ text: 'Run Send Test Message as the same user', sourceIds: [], agentReasoning: true }],
    customerSteps: ['Open Mail Options', 'Click Send Test Message and send us the result'],
  }
  render(
    <Intl locale="en">
      <DiagnosisView diagnosis={d} sources={[]} feedback={[]} onFeedback={() => {}} locale="en" />
    </Intl>,
  )
  const steps = screen
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent ?? '')
    .filter((t) => /^\d\./.test(t))
  expect(steps).toEqual(['1. Reproduce the issue', '2. Pinpoint the problem', '3. Guide the customer'])
  expect(screen.getByText('Run Send Test Message as the same user')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy reproduce steps' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy steps for the customer' })).toBeInTheDocument()
})

describe('plain-language layer', () => {
  const explained: Diagnosis = {
    ...diagnosis,
    reproduce: [{ text: 'Run Send Test Message as the same user', sourceIds: [], agentReasoning: true }],
    explain: {
      plainWords: 'Priority can no longer sign in to the SMTP server, so invoices stay in the outbox.',
      whyItHappens: 'Microsoft switched off the old sign-in method.',
      fixWalkthrough: [
        {
          action: 'Open the Mail Options form and set Mail Method to Office 365',
          where: 'System Management > Mail > Mail Options',
          expect: 'The field shows Office 365',
          sourceIds: [],
          sourceUrls: ['https://prioritysoftware.github.io/mail'],
        },
        { action: 'Click Send Test Message', sourceIds: [], sourceUrls: [] },
      ],
      howToKnowItWorked: 'The test message arrives within a minute.',
      terms: [
        { term: 'SMTP', meaning: 'The way programs send email.' },
        { term: 'form', meaning: 'A screen in Priority.' },
      ],
      confidence: 'medium',
      confidenceWhy: 'Matches the error code, not yet confirmed.',
      ifItDidntWork: ['Check that the mail user password has not expired'],
      customerReply: { language: 'he', text: 'שלום, מצאנו את הסיבה.' },
      webSources: [{ title: 'Mail setup', url: 'https://prioritysoftware.github.io/mail' }],
    },
  }

  const renderExplained = (locale: 'he' | 'en' = 'en') =>
    render(
      <Intl locale={locale}>
        <DiagnosisView diagnosis={explained} sources={[]} feedback={[]} onFeedback={() => {}} locale={locale} />
      </Intl>,
    )

  test('the explanation comes first; technical details collapse below it', () => {
    const { container } = renderExplained()
    const explainHeading = screen.getByRole('heading', { level: 2, name: "What's going on" })
    const details = container.querySelector('details')!
    expect(details).not.toHaveAttribute('open')
    expect(details.querySelector('summary')).toHaveTextContent('Technical details')
    expect(explainHeading.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // The technical order is still there, inside the collapsed section.
    expect(details).toHaveTextContent('Run Send Test Message as the same user')
    expect(details).toHaveTextContent('Basic SMTP auth disabled')
  })

  test('shows plain words, why, the walkthrough with where/expect, worked check, next checks and the reply', () => {
    renderExplained()
    expect(screen.getByText(/so invoices stay in the outbox/)).toBeInTheDocument()
    expect(screen.getByText('Microsoft switched off the old sign-in method.')).toBeInTheDocument()
    expect(screen.getByText('System Management > Mail > Mail Options')).toBeInTheDocument()
    expect(screen.getByText('The field shows Office 365')).toBeInTheDocument()
    expect(screen.getByText('The test message arrives within a minute.')).toBeInTheDocument()
    expect(screen.getByText('Check that the mail user password has not expired')).toBeInTheDocument()
    // The fix carries the official sources by default ("Add sources").
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('שלום,\n\nמצאנו את הסיבה.\n\nמקורות:\n- Mail setup — https://prioritysoftware.github.io/mail\n\nבברכה,')
    expect(screen.getByText('How sure: Fairly sure')).toBeInTheDocument()
    expect(screen.getAllByText('Email').length).toBeGreaterThanOrEqual(1)
  })

  test('every step and the reply are copyable', () => {
    renderExplained()
    expect(screen.getByRole('button', { name: 'Copy all steps' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Message to the customer' })).getByRole('button', { name: 'Copy message' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy next checks' })).toBeInTheDocument()
    const fix = screen.getByRole('region', { name: 'How to fix it' })
    expect(within(fix).getAllByRole('button', { name: 'Copy' })).toHaveLength(2)
  })

  test('one reply box only: the composer, before the technical details, none inside them', () => {
    const { container } = renderExplained()
    expect(screen.getAllByRole('region', { name: 'Message to the customer' })).toHaveLength(1)
    const details = container.querySelector('details')!
    expect(within(details).queryByRole('region', { name: 'Message to the customer' })).toBeNull()
    expect(details).not.toHaveTextContent('Hi, we found the cause…')
  })

  test('terms are tappable in the text and listed in the glossary', () => {
    renderExplained()
    const smtp = screen.getAllByRole('button', { name: 'SMTP' })[0]
    expect(smtp).toHaveAttribute('title', 'The way programs send email.')
    fireEvent.click(smtp)
    expect(screen.getAllByText('The way programs send email.').length).toBeGreaterThanOrEqual(2)
    const glossary = screen.getByRole('region', { name: 'Words used here' })
    expect(within(glossary).getByText('A screen in Priority.')).toBeInTheDocument()
  })

  test('web sources link out', () => {
    renderExplained()
    const links = screen.getAllByRole('link', { name: /Mail setup/ })
    expect(links.length).toBeGreaterThanOrEqual(1)
    for (const a of links) {
      expect(a).toHaveAttribute('href', 'https://prioritysoftware.github.io/mail')
      expect(a).toHaveAttribute('target', '_blank')
    }
  })

  test('renders in Hebrew', () => {
    renderExplained('he')
    expect(screen.getByRole('heading', { level: 2, name: 'מה קורה כאן' })).toBeInTheDocument()
    expect(screen.getByText('פרטים טכניים')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'הודעה ללקוח' })).getByRole('button', { name: 'העתק הודעה' })).toBeInTheDocument()
  })

  describe("customer's questions and tests to try", () => {
    const withExtras: Diagnosis = {
      ...explained,
      explain: {
        ...explained.explain!,
        customerQuestions: [
          {
            question: 'Do we need X-App-Id and X-App-Key?',
            answer: 'Only with a dedicated application licence (best guess).',
            sourceIds: [],
            sourceUrls: ['https://prioritysoftware.github.io/mail'],
          },
        ],
        tryIt: [
          {
            label: 'Read one customer',
            code: 'curl -H "Authorization: Basic TOKEN" "https://SERVER/odata/Priority/tabula.ini/COMPANY/CUSTOMERS?$top=1"',
            success: 'HTTP 200 with one customer',
            failure: '401: wrong user or token',
          },
        ],
      },
    }
    const renderExtras = (locale: 'he' | 'en' = 'en', d: Diagnosis = withExtras) =>
      render(
        <Intl locale={locale}>
          <DiagnosisView diagnosis={d} sources={[]} feedback={[]} onFeedback={() => {}} locale={locale} />
        </Intl>,
      )

    test('answers each question with its source, after the fix walkthrough', () => {
      renderExtras()
      const region = screen.getByRole('region', { name: "Answers to the customer's questions" })
      expect(within(region).getByText('Do we need X-App-Id and X-App-Key?')).toBeInTheDocument()
      expect(within(region).getByText(/dedicated application licence/)).toBeInTheDocument()
      expect(within(region).getByRole('link', { name: /Mail setup/ })).toHaveAttribute('href', 'https://prioritysoftware.github.io/mail')
      const fix = screen.getByRole('region', { name: 'How to fix it' })
      expect(fix.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    test('shows tests as copyable left-to-right code with the security note, after the answers', () => {
      renderExtras('he')
      const region = screen.getByRole('region', { name: 'לנסות בעצמך' })
      const code = within(region).getByText(/curl -H/)
      expect(code.closest('pre')).toHaveAttribute('dir', 'ltr')
      expect(within(region).getByRole('button', { name: 'העתק קוד' })).toBeInTheDocument()
      expect(within(region).getByText('HTTP 200 with one customer')).toBeInTheDocument()
      expect(within(region).getByText('401: wrong user or token')).toBeInTheDocument()
      expect(region).toHaveTextContent(he.explainExtras.securityNote)
      const questions = screen.getByRole('region', { name: 'תשובות לשאלות של הלקוח' })
      expect(questions.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    test('neither section shows when the diagnosis has none', () => {
      renderExtras('en', explained)
      expect(screen.queryByRole('region', { name: "Answers to the customer's questions" })).toBeNull()
      expect(screen.queryByRole('region', { name: 'Try it' })).toBeNull()
    })
  })

  test('a diagnosis without explain shows the technical view directly, nothing collapsed', () => {
    const { container } = render(
      <Intl locale="en">
        <DiagnosisView diagnosis={diagnosis} sources={[]} feedback={[]} onFeedback={() => {}} locale="en" />
      </Intl>,
    )
    expect(screen.queryByText("What's going on")).not.toBeInTheDocument()
    expect(screen.queryByText('Technical details')).not.toBeInTheDocument()
    expect(container.querySelector('details:not([open]) > summary')?.textContent ?? '').not.toContain('Technical details')
  })
})
