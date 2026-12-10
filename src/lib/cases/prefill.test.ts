import { expect, test } from 'vitest'
import { prefillCloseDraft } from './prefill'
import type { Diagnosis } from '@/lib/ai/schemas'

const step = (text: string) => ({ text, sourceIds: [], agentReasoning: true })
const diagnosis: Diagnosis = {
  category: 'email',
  summary: 's',
  needFromCustomer: [],
  causes: [
    { title: 'Cause A', likelihood: 'likely', why: '', confirm: [step('ca')], fix: [step('A1'), step('A2')] },
    { title: 'Cause B', likelihood: 'possible', why: '', confirm: [step('cb')], fix: [step('B1'), step('B2')] },
  ],
  recommendations: [],
  customerReplyDraft: '',
  reproduce: [],
  customerSteps: [],
}

const ctx = { category: 'email', priorityVersion: '25.1', body: 'Mail stopped.', deployment: null, interface: null, locale: 'en' as const }

test('KCS prefill: cause test is the chosen cause confirm steps, internal resolution is all its fix steps', () => {
  const d = prefillCloseDraft(diagnosis, [{ causeIndex: 1, stepIndex: 1, outcome: 'worked' }], ctx)
  expect(d.causeTest).toBe('cb')
  expect(d.internalResolution).toBe('1. B1\n2. B2')
})

test('KCS prefill: issue is the case body, short bodies kept whole', () => {
  expect(prefillCloseDraft(diagnosis, [], { ...ctx, body: '  Invoices stopped sending, error 535.  ' }).issue).toBe('Invoices stopped sending, error 535.')
})

test('KCS prefill: long bodies are cut to 300 chars at a sentence boundary', () => {
  const s1 = 'Invoices stopped sending by mail since Monday morning. '
  const body = s1.repeat(5) + 'x'.repeat(400)
  const issue = prefillCloseDraft(diagnosis, [], { ...ctx, body }).issue
  expect(issue.length).toBeLessThanOrEqual(300)
  expect(issue).toBe(s1.repeat(5).trim())
})

test('KCS prefill: no sentence end in reach falls back to a word boundary with an ellipsis', () => {
  const issue = prefillCloseDraft(diagnosis, [], { ...ctx, body: 'word '.repeat(100) }).issue
  expect(issue.length).toBeLessThanOrEqual(301)
  expect(issue.endsWith('word…')).toBe(true)
})

test('KCS prefill: environment comes from the case version, deployment and interface', () => {
  expect(prefillCloseDraft(diagnosis, [], { ...ctx, deployment: 'cloud', interface: 'web' }).environment).toBe('Priority 25.1 · Cloud · Web interface')
  expect(prefillCloseDraft(diagnosis, [], { ...ctx, priorityVersion: null, deployment: 'onprem', interface: 'windows', locale: 'he' }).environment).toBe(
    'התקנה מקומית · ממשק Windows',
  )
  expect(prefillCloseDraft(diagnosis, [], { ...ctx, priorityVersion: null, deployment: 'unknown', interface: null }).environment).toBe('')
})

test('picks the cause with worked feedback and only its worked fix steps', () => {
  const d = prefillCloseDraft(diagnosis, [{ causeIndex: 1, stepIndex: 1, outcome: 'worked' }], ctx)
  expect(d.rootCause).toBe('Cause B')
  expect(d.fixThatWorked).toBe('B2')
  expect(d).toMatchObject({ outcome: 'resolved', category: 'email', priorityVersion: '25.1', title: 'Cause B' })
})

test('without feedback falls back to the first cause and all its fix steps', () => {
  const d = prefillCloseDraft(diagnosis, [], { ...ctx, category: null, priorityVersion: null })
  expect(d.rootCause).toBe('Cause A')
  expect(d.fixThatWorked).toBe('1. A1\n2. A2')
  expect(d.category).toBe('email')
})
