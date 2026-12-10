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

test('picks the cause with worked feedback and only its worked fix steps', () => {
  const d = prefillCloseDraft(diagnosis, [{ causeIndex: 1, stepIndex: 1, outcome: 'worked' }], { category: 'email', priorityVersion: '25.1' })
  expect(d.rootCause).toBe('Cause B')
  expect(d.fixThatWorked).toBe('B2')
  expect(d).toMatchObject({ outcome: 'resolved', category: 'email', priorityVersion: '25.1', title: 'Cause B' })
})

test('without feedback falls back to the first cause and all its fix steps', () => {
  const d = prefillCloseDraft(diagnosis, [], { category: null, priorityVersion: null })
  expect(d.rootCause).toBe('Cause A')
  expect(d.fixThatWorked).toBe('1. A1\n2. A2')
  expect(d.category).toBe('email')
})
