import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TAXONOMY, type Diagnosis } from '@/lib/ai/schemas'
import en from '../../../messages/en.json'
import he from '../../../messages/he.json'
import { Intl } from '@/test/intl'
import { DiagnosisView } from './DiagnosisView'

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
  expect(screen.getByText('Hi, we found the cause…')).toBeInTheDocument()
})

test('an unknown category falls back to "Other"', () => {
  render(
    <Intl locale="en">
      <DiagnosisView diagnosis={{ ...diagnosis, category: 'nonsense' }} sources={[]} feedback={[]} onFeedback={() => {}} locale="en" />
    </Intl>,
  )
  expect(screen.getByText('Other')).toBeInTheDocument()
})
