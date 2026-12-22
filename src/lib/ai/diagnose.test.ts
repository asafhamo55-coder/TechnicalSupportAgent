import { describe, expect, test } from 'vitest'
import { enforceCitations, enforceExplainCitations, parseDiagnosisSubmission } from './diagnose'
import { Diagnosis as DiagnosisSchema, type Diagnosis, type Explanation } from './schemas'

function sampleDiagnosis(
  opts: { sourceIds?: string[]; likelihood?: Diagnosis['causes'][number]['likelihood']; category?: string } = {},
): Diagnosis {
  const step = (text: string) => ({ text, sourceIds: [...(opts.sourceIds ?? [])], agentReasoning: false })
  return {
    category: opts.category ?? 'email',
    summary: 'Mail stopped',
    reproduce: [step('Send Test Message as the same user')],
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
    customerSteps: ['Open Mail Options', 'Click Send Test Message'],
    explain: sampleExplain({ sourceIds: opts.sourceIds }),
  }
}

function sampleExplain(opts: { sourceIds?: string[]; sourceUrls?: string[]; confidence?: Explanation['confidence']; webSources?: Explanation['webSources'] } = {}): Explanation {
  return {
    plainWords: 'Priority can no longer log in to the mail server, so invoices are not sent.',
    whyItHappens: 'Microsoft turned off the old way of logging in that Priority was set up to use.',
    fixWalkthrough: [
      {
        action: 'In Mail Options, set Mail Method to Office 365',
        where: 'System Management > Mail > Mail Options',
        expect: 'The field shows Office 365',
        sourceIds: [...(opts.sourceIds ?? [])],
        sourceUrls: [...(opts.sourceUrls ?? [])],
      },
    ],
    howToKnowItWorked: 'Send Test Message arrives in your inbox.',
    terms: [{ term: 'SMTP', meaning: 'The way programs send email.' }],
    confidence: opts.confidence ?? 'medium',
    ifItDidntWork: ['Check the mail user password has not expired'],
    customerReply: { language: 'en', text: 'Hi, we found why invoices stopped sending.' },
    webSources: opts.webSources ?? [],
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

describe('reproduce-first structure', () => {
  test('a submission without reproduce steps is rejected with a fixable error', () => {
    const { reproduce: _omit, ...rest } = sampleDiagnosis()
    const r = parseDiagnosisSubmission(rest, new Set())
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.error).toMatch(/reproduce/)
  })

  test('reproduce steps get the same citation enforcement', () => {
    const d = enforceCitations(sampleDiagnosis({ sourceIds: ['ghost'] }), new Set())
    expect(d.reproduce[0]).toMatchObject({ agentReasoning: true, sourceIds: [] })
  })

  test('a diagnosis saved before this change still reads, with empty new sections', async () => {
    const { Diagnosis } = await import('./schemas')
    const { reproduce: _a, customerSteps: _b, ...legacy } = sampleDiagnosis()
    const parsed = Diagnosis.parse(legacy)
    expect(parsed.reproduce).toEqual([])
    expect(parsed.customerSteps).toEqual([])
  })
})

describe('plain-language layer (explain)', () => {
  test('a submission without explain is rejected with a fixable error naming the fields', () => {
    const { explain: _omit, ...rest } = sampleDiagnosis()
    const r = parseDiagnosisSubmission(rest, new Set())
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error).toMatch(/explain/)
    for (const f of ['plainWords', 'fixWalkthrough', 'terms', 'customerReply', 'ifItDidntWork']) expect(r.error).toContain(f)
  })

  test('an invalid explain is rejected with the full field path', () => {
    const d = sampleDiagnosis()
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, fixWalkthrough: [] } }, new Set())
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.error).toContain('explain.fixWalkthrough')
  })

  test('requires a customer reply and at least one next check', () => {
    const d = sampleDiagnosis()
    const { customerReply: _c, ...noReply } = d.explain!
    expect(parseDiagnosisSubmission({ ...d, explain: noReply }, new Set()).ok).toBe(false)
    expect(parseDiagnosisSubmission({ ...d, explain: { ...d.explain, ifItDidntWork: [] } }, new Set()).ok).toBe(false)
  })

  test('customerReplyAlt is optional (older payloads stay valid) and kept when given', () => {
    const d = sampleDiagnosis()
    expect(d.explain && 'customerReplyAlt' in d.explain).toBe(false)
    expect(parseDiagnosisSubmission(d, new Set()).ok).toBe(true)
    const alt = { language: 'he', text: 'שלום, מצאנו למה החשבוניות לא נשלחות.' }
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, customerReplyAlt: alt } }, new Set())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.diagnosis.explain?.customerReplyAlt).toEqual(alt)
  })

  test('a malformed customerReplyAlt is rejected with its field path', () => {
    const d = sampleDiagnosis()
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, customerReplyAlt: { language: 'he', text: '' } } }, new Set())
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.error).toContain('explain.customerReplyAlt.text')
  })

  test('the alternate-language reply follows the same link rule', () => {
    const d = sampleDiagnosis()
    const alt = { language: 'he', text: 'שלום, הורידו את התיקון מ-https://evil.example/fix' }
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, customerReplyAlt: alt } }, new Set())
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.error).toContain('explain.customerReplyAlt.text')
  })

  test('fix steps without any source are accepted with a warning Claude can act on', () => {
    const d = sampleDiagnosis()
    const walk = [{ action: 'a', sourceIds: [], sourceUrls: [] }, { action: 'b', sourceIds: [], sourceUrls: ['https://prioritysoftware.github.io/x'] }, { action: 'c', sourceIds: ['ghost'], sourceUrls: [] }]
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, fixWalkthrough: walk } }, new Set())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0]).toMatch(/explain\.fixWalkthrough steps 1, 3 cite no source/)
    expect(r.warnings[0]).toMatch(/prefer official sources/)
  })

  test('fully cited fix steps give no warning', () => {
    const d = sampleDiagnosis()
    const walk = [{ action: 'a', sourceIds: [], sourceUrls: ['https://prioritysoftware.github.io/x'] }]
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, fixWalkthrough: walk } }, new Set())
    expect(r.ok && r.warnings).toEqual([])
  })

  test('web sources must be http(s) URLs', () => {
    const d = sampleDiagnosis()
    const bad = { ...d, explain: { ...d.explain, webSources: [{ title: 'x', url: 'javascript:alert(1)' }] } }
    const r = parseDiagnosisSubmission(bad, new Set())
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.error).toContain('explain.webSources')
  })

  test('a valid explain is kept and its knowledge ids are enforced', () => {
    const r = parseDiagnosisSubmission(sampleDiagnosis({ sourceIds: ['real', 'ghost'] }), new Set(['real']))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.diagnosis.explain?.plainWords).toContain('mail server')
    expect(r.diagnosis.explain?.fixWalkthrough[0].sourceIds).toEqual(['real'])
  })

  test('old saved diagnoses (no explain) still parse; a malformed stored explain is dropped, not fatal', () => {
    const { explain: _omit, ...legacy } = sampleDiagnosis()
    expect(DiagnosisSchema.parse(legacy).explain).toBeUndefined()
    const broken = DiagnosisSchema.safeParse({ ...legacy, explain: { plainWords: 42 } })
    expect(broken.success).toBe(true)
    expect(broken.data?.explain).toBeUndefined()
    expect(broken.data?.causes).toHaveLength(1)
  })

  test('omitted optional lists default to empty', () => {
    const { terms: _t, webSources: _w, ...e } = sampleExplain()
    const steps = e.fixWalkthrough.map(({ sourceIds: _s, sourceUrls: _u, ...rest }) => rest)
    const r = parseDiagnosisSubmission({ ...sampleDiagnosis(), explain: { ...e, fixWalkthrough: steps } }, new Set())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.diagnosis.explain?.terms).toEqual([])
    expect(r.diagnosis.explain?.fixWalkthrough[0]).toMatchObject({ sourceIds: [], sourceUrls: [] })
  })
})

describe('enforceExplainCitations', () => {
  test('a step URL missing from webSources is added under its host name', () => {
    const e = enforceExplainCitations(sampleExplain({ sourceUrls: ['https://www.prioritysoftware.com/help/mail'] }), new Set())
    expect(e.webSources).toEqual([{ title: 'prioritysoftware.com', url: 'https://www.prioritysoftware.com/help/mail' }])
  })

  test('a URL already listed is not duplicated', () => {
    const url = 'https://prioritysoftware.github.io/restapi/'
    const e = enforceExplainCitations(sampleExplain({ sourceUrls: [url], webSources: [{ title: 'REST API', url }] }), new Set())
    expect(e.webSources).toEqual([{ title: 'REST API', url }])
  })

  test('high confidence with no citation at all is capped at medium', () => {
    expect(enforceExplainCitations(sampleExplain({ confidence: 'high', sourceIds: ['ghost'] }), new Set()).confidence).toBe('medium')
    expect(enforceExplainCitations(sampleExplain({ confidence: 'high', sourceIds: ['real'] }), new Set(['real'])).confidence).toBe('high')
    const web = sampleExplain({ confidence: 'high', sourceUrls: ['https://prioritysoftware.github.io/x'] })
    expect(enforceExplainCitations(web, new Set()).confidence).toBe('high')
  })

  test('low confidence is never raised', () => {
    expect(enforceExplainCitations(sampleExplain({ confidence: 'low' }), new Set()).confidence).toBe('low')
  })
})

describe('customer reply links', () => {
  const withReply = (text: string) => {
    const d = sampleDiagnosis({ sourceIds: ['real'] })
    return { ...d, explain: { ...d.explain!, customerReply: { language: 'he', text } } }
  }

  test('a link to a non-Priority site is rejected with an error Claude can fix', () => {
    const r = parseDiagnosisSubmission(withReply('שלום, להורדת התיקון: https://evil.example/fix.exe ותודה.'), new Set(['real']))
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error).toMatch(/explain\.customerReply\.text: remove this link \(https:\/\/evil\.example\/fix\.exe\)/)
    expect(r.error).toMatch(/priority-software\.com, prioritysoftware\.github\.io, cdn\.priority-software\.com/)
    expect(r.error).toMatch(/explain\.webSources/)
  })

  test('bare domains count as links too', () => {
    expect(parseDiagnosisSubmission(withReply('Please log in at partner-portal.co.il today.'), new Set()).ok).toBe(false)
  })

  test('official Priority links and link-free replies are accepted', () => {
    expect(parseDiagnosisSubmission(withReply('See https://prioritysoftware.github.io/restapi/ for details.'), new Set()).ok).toBe(true)
    expect(parseDiagnosisSubmission(withReply('Error 535 5.7.3 is fixed. Thanks!'), new Set()).ok).toBe(true)
  })
})

describe("customer's questions and tests to try", () => {
  const questions = [
    {
      question: 'Do we need X-App-Id and X-App-Key?',
      answer: 'Only if the integration works under a dedicated application licence; Priority Software issues them.',
      sourceIds: ['real', 'ghost'],
      sourceUrls: ['https://prioritysoftware.github.io/restapi/'],
    },
  ]
  const tryIt = [
    {
      label: 'Read one customer (read-only)',
      code: 'curl -u "USER:TOKEN" "https://SERVER/odata/Priority/tabula.ini/COMPANY/CUSTOMERS?$top=1"',
      success: 'HTTP 200 with one customer',
      failure: '401: wrong user or token',
    },
  ]

  test('older diagnoses without the fields still parse and are accepted', () => {
    const d = sampleDiagnosis()
    const parsed = DiagnosisSchema.parse(d)
    expect(parsed.explain?.customerQuestions).toBeUndefined()
    expect(parsed.explain?.tryIt).toBeUndefined()
    expect(parseDiagnosisSubmission(d, new Set()).ok).toBe(true)
  })

  test('new diagnoses keep both; question ids are enforced and their URLs listed in webSources', () => {
    const d = sampleDiagnosis()
    const r = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, customerQuestions: questions, tryIt } }, new Set(['real']))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.diagnosis.explain?.customerQuestions?.[0]).toMatchObject({ question: questions[0].question, sourceIds: ['real'] })
    expect(r.diagnosis.explain?.webSources.map((w) => w.url)).toContain('https://prioritysoftware.github.io/restapi/')
    expect(r.diagnosis.explain?.tryIt).toEqual(tryIt)
  })

  test('a malformed submission is sent back to Claude with the field path', () => {
    const d = sampleDiagnosis()
    const bad = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, tryIt: [{ label: 'x', code: '', success: 'ok' }] } }, new Set())
    expect(bad.ok ? '' : bad.error).toContain('explain.tryIt.0.code')
    const many = parseDiagnosisSubmission({ ...d, explain: { ...d.explain, customerQuestions: Array(9).fill(questions[0]) } }, new Set())
    expect(many.ok ? '' : many.error).toContain('explain.customerQuestions')
    const badUrl = parseDiagnosisSubmission(
      { ...d, explain: { ...d.explain, customerQuestions: [{ ...questions[0], sourceUrls: ['javascript:alert(1)'] }] } },
      new Set(),
    )
    expect(badUrl.ok).toBe(false)
  })

  test('a malformed stored value is dropped without hiding the explanation', () => {
    const d = sampleDiagnosis()
    const parsed = DiagnosisSchema.parse({ ...d, explain: { ...d.explain, customerQuestions: [{ question: 1 }], tryIt: 'curl' } })
    expect(parsed.explain?.plainWords).toContain('mail server')
    expect(parsed.explain?.customerQuestions).toBeUndefined()
    expect(parsed.explain?.tryIt).toBeUndefined()
  })
})
