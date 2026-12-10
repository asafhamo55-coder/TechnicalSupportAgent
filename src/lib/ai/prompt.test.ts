import { describe, expect, test } from 'vitest'
import { buildDiagnosisInstructions } from './prompt'
import { TAXONOMY } from './schemas'

describe('buildDiagnosisInstructions', () => {
  test('answers in UI locale and includes the playbook', () => {
    const s = buildDiagnosisInstructions({ locale: 'en', playbook: 'PB' })
    expect(s).toContain('Respond entirely in English')
    expect(s).toContain('PB')
  })

  test('Hebrew UI gets a Hebrew instruction', () => {
    const s = buildDiagnosisInstructions({ locale: 'he', playbook: 'PB' })
    expect(s).toContain('Respond entirely in Hebrew')
    expect(s).not.toContain('Respond entirely in English')
  })

  test('carries the hypothesis and citation rules and the category keys', () => {
    const s = buildDiagnosisInstructions({ locale: 'en', playbook: '' })
    expect(s).toContain("You cannot see the customer's system: phrase causes as hypotheses with a confirm step")
    expect(s).toContain('sourceIds')
    expect(s).toContain('agentReasoning: true')
    for (const key of TAXONOMY) expect(s).toContain(key)
  })

  test('playbook text comes after the rules', () => {
    const s = buildDiagnosisInstructions({ locale: 'en', playbook: 'EMAIL PLAYBOOK BODY' })
    expect(s.indexOf('EMAIL PLAYBOOK BODY')).toBeGreaterThan(s.indexOf('sourceIds'))
  })
})

test('instructions put reproduce first, then pinpoint, then guide the customer', () => {
  const text = buildDiagnosisInstructions({ locale: 'en', playbook: '' })
  const at = (s: string) => text.indexOf(s)
  expect(at('`reproduce`')).toBeGreaterThan(-1)
  expect(at('`customerSteps`')).toBeGreaterThan(-1)
  expect(at('1. Reproduce')).toBeLessThan(at('2. Pinpoint'))
  expect(at('2. Pinpoint')).toBeLessThan(at('3. Guide the customer'))
})

describe('deep-dive checklist (research 2026-12-10)', () => {
  const text = buildDiagnosisInstructions({ locale: 'en', playbook: '' })

  test('IS / IS-NOT grid: state what the ticket rules out, never ask known facts', () => {
    expect(text).toContain('IS / IS-NOT')
    for (const dim of ['WHAT', 'WHERE', 'WHEN', 'EXTENT']) expect(text).toContain(dim)
    expect(text).toMatch(/rules out/i)
    expect(text).toMatch(/never ask .*known/i)
  })

  test('failure shape picks the reproduce skeleton', () => {
    expect(text).toMatch(/failure shape/i)
    expect(text).toMatch(/partial[\s\S]*minimal failing[\s\S]*passing control/i)
    expect(text).toMatch(/total[\s\S]*what changed/i)
    expect(text).toMatch(/single user[\s\S]*known-good user/i)
    expect(text).toMatch(/intermittent/i)
    expect(text).toMatch(/performance/i)
  })

  test('hypotheses must explain the extent', () => {
    expect(text).toMatch(/explain the extent/i)
    expect(text).toMatch(/why the failing part fails AND why the passing part passes/)
  })

  test('check the plug first', () => {
    expect(text).toMatch(/check the plug/i)
    for (const s of ['closed period', 'lock date', 'date format', 'expired password']) expect(text).toContain(s)
    const plug = text.search(/check the plug/i)
    expect(plug).toBeGreaterThan(-1)
    expect(plug).toBeLessThan(text.indexOf('3. Guide the customer'))
  })

  test('prefers artifact requests and a verify-the-fix step', () => {
    expect(text).toMatch(/artifact/i)
    expect(text).toMatch(/file.*log.*screenshot/i)
    expect(text).toMatch(/verify the fix/i)
    expect(text).toMatch(/re-run the minimal repro/i)
  })
})

test('sets a top-tier standard: embed source content, quote it, exact paths, few sharp questions', () => {
  const text = buildDiagnosisInstructions({ locale: 'en', playbook: '' })
  expect(text).toMatch(/`quote`/)
  expect(text).toMatch(/never just "see the document"/i)
  expect(text).toMatch(/exact menu path/i)
  expect(text).toMatch(/at most 3/i)
  expect(text).toMatch(/version/i)
})
