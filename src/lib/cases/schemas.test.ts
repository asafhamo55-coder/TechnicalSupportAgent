import { expect, test } from 'vitest'
import { NewCaseInput, CloseDraft } from './schemas'

test('NewCaseInput', () => {
  expect(NewCaseInput.safeParse({ body: 'short', locale: 'he' }).success).toBe(false)
  expect(NewCaseInput.safeParse({ body: 'x'.repeat(50), priorityVersion: '25.1', locale: 'en' }).success).toBe(true)
  expect(NewCaseInput.safeParse({ body: 'x'.repeat(50), priorityVersion: 'v25', locale: 'en' }).success).toBe(false)
  expect(NewCaseInput.parse({ body: 'x'.repeat(50), locale: 'en' }).deployment).toBe('unknown')
})

test('CloseDraft requires an outcome and a fix', () => {
  expect(CloseDraft.safeParse({ outcome: 'resolved', rootCause: 'r', fixThatWorked: 'f', category: 'email', priorityVersion: null, interface: 'any', title: 't' }).success).toBe(true)
  expect(CloseDraft.safeParse({ outcome: 'maybe', rootCause: 'r', fixThatWorked: 'f', category: 'email', priorityVersion: null, interface: 'any', title: 't' }).success).toBe(false)
})

test('CloseDraft KCS fields are optional and default to empty strings', () => {
  const old = CloseDraft.parse({ outcome: 'resolved', rootCause: 'r', fixThatWorked: 'f', category: 'email', priorityVersion: null, interface: 'any', title: 't' })
  expect(old).toMatchObject({ issue: '', environment: '', causeTest: '', internalResolution: '' })
  const kcs = CloseDraft.parse({ ...old, issue: 'Mail stopped', environment: 'Priority 25.1, cloud', causeTest: 'Send test', internalResolution: 'Rotate secret' })
  expect(kcs).toMatchObject({ issue: 'Mail stopped', environment: 'Priority 25.1, cloud', causeTest: 'Send test', internalResolution: 'Rotate secret' })
})

test('no upper limit on ticket length (long email threads are fine)', () => {
  expect(NewCaseInput.safeParse({ body: 'x'.repeat(500_000), locale: 'he' }).success).toBe(true)
})
