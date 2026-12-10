import { describe, expect, test } from 'vitest'
import { enforceCitations, parseDiagnosisSubmission } from './diagnose'
import type { Diagnosis } from './schemas'

function sampleDiagnosis(
  opts: { sourceIds?: string[]; likelihood?: Diagnosis['causes'][number]['likelihood']; category?: string } = {},
): Diagnosis {
  const step = (text: string) => ({ text, sourceIds: [...(opts.sourceIds ?? [])], agentReasoning: false })
  return {
    category: opts.category ?? 'email',
    summary: 'Mail stopped',
    needFromCustomer: [{ question: 'Which mail method?', why: 'Each method fails differently' }],
    causes: [
      {
        title: 'Basic SMTP auth disabled',
        likelihood: opts.likelihood ?? 'likely',
        why: '535 5.7.3',
        confirm: [step('Check Mail Servers form')],
        fix: [step('Switch to OAuth'), step('Send Test Message')],
      },
    ],
    recommendations: [{ kind: 'preventive', text: 'Audit SMTP customers' }],
    customerReplyDraft: 'Hi',
  }
}

describe('enforceCitations', () => {
  test('enforceCitations strips unknown ids and caps uncited causes', () => {
    const d = enforceCitations(sampleDiagnosis({ sourceIds: ['ghost'], likelihood: 'very_likely' }), new Set(['real']))
    expect(d.causes[0].fix.every((s) => s.agentReasoning && s.sourceIds.length === 0)).toBe(true)
    expect(d.causes[0].likelihood).toBe('possible')
  })

  test('keeps known ids and leaves cited causes uncapped', () => {
    const d = enforceCitations(sampleDiagnosis({ sourceIds: ['real', 'ghost'], likelihood: 'very_likely' }), new Set(['real']))
    expect(d.causes[0].fix.every((s) => !s.agentReasoning && s.sourceIds.join() === 'real')).toBe(true)
    expect(d.causes[0].likelihood).toBe('very_likely')
  })

  test('does not raise an uncited unlikely cause', () => {
    const d = enforceCitations(sampleDiagnosis({ sourceIds: [], likelihood: 'unlikely' }), new Set())
    expect(d.causes[0].likelihood).toBe('unlikely')
  })

  test('empty knowledge base: every step is agent reasoning, likelihood capped', () => {
    const d = enforceCitations(sampleDiagnosis({ sourceIds: ['a', 'b'], likelihood: 'likely' }), new Set())
    const steps = d.causes.flatMap((c) => [...c.confirm, ...c.fix])
    expect(steps.every((s) => s.agentReasoning && s.sourceIds.length === 0)).toBe(true)
    expect(d.causes[0].likelihood).toBe('possible')
  })
})

describe('parseDiagnosisSubmission', () => {
  test('valid payload is accepted with unknown sourceIds stripped', () => {
    const r = parseDiagnosisSubmission(sampleDiagnosis({ sourceIds: ['real', 'ghost'] }), new Set(['real']))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.diagnosis.causes[0].fix[0].sourceIds).toEqual(['real'])
    expect(r.diagnosis.causes[0].confirm[0].sourceIds).toEqual(['real'])
  })

  test('invalid payload is rejected with a readable error naming the field', () => {
    const bad = { ...sampleDiagnosis(), causes: [] }
    const r = parseDiagnosisSubmission(bad, new Set())
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error).toContain('causes')
  })

  test('non-object payload is rejected', () => {
    const r = parseDiagnosisSubmission('nope', new Set())
    expect(r.ok).toBe(false)
  })

  test('more than 5 causes is rejected', () => {
    const d = sampleDiagnosis()
    const r = parseDiagnosisSubmission({ ...d, causes: Array(6).fill(d.causes[0]) }, new Set())
    expect(r.ok).toBe(false)
  })

  test('unknown category is rejected and the error lists the valid keys', () => {
    const r = parseDiagnosisSubmission(sampleDiagnosis({ category: 'Email stuff' }), new Set())
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error).toContain('category')
    expect(r.error).toContain('tax_authority')
  })
})
