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

  test('tells Claude to read every attached screenshot and not to guess', () => {
    const s = buildDiagnosisInstructions({ locale: 'he', playbook: '' })
    expect(s).toContain('get_case_attachments')
    expect(s).toContain('look at every image before diagnosing')
    expect(s).toContain('Read the exact screen name, field values, checkboxes and error text')
    expect(s).toContain('quote what you read in the diagnosis')
    expect(s).toContain('say what you could not read instead of guessing')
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

describe('plain-language layer for a non-technical reader', () => {
  const text = buildDiagnosisInstructions({ locale: 'en', playbook: '' })

  test('always requires every explain field', () => {
    expect(text).toMatch(/always fill every part of `explain`/i)
    for (const f of ['plainWords', 'whyItHappens', 'fixWalkthrough', 'howToKnowItWorked', 'terms', 'confidence', 'ifItDidntWork', 'customerReply', 'webSources'])
      expect(text).toContain(`\`${f}\``)
    for (const c of ['high', 'medium', 'low']) expect(text).toContain(c)
  })

  test('writes for a non-technical reader, with exact Priority screens and what to expect', () => {
    expect(text).toMatch(/NOT technical/)
    expect(text).toMatch(/2 to 4 sentences, no jargon/)
    expect(text).toMatch(/exact Priority screen, menu, field/)
    expect(text).toMatch(/what he should see right after the step/)
    for (const term of ['BPM', 'form', 'procedure', 'ODATA', 'private development', 'interface']) expect(text).toContain(term)
  })

  test('knowledge base first, then web search over public Priority docs with cited URLs', () => {
    const kb = text.search(/Use the knowledge base first/)
    const web = text.search(/use your own web search over public Priority documentation/)
    expect(kb).toBeGreaterThan(-1)
    expect(web).toBeGreaterThan(kb)
    expect(text).toContain('prioritysoftware.github.io')
    expect(text).toMatch(/cite each URL in `explain.webSources`/)
    expect(text).toMatch(/Never cite a URL you did not open/)
    expect(text).toMatch(/never put customer names.*into a web search/i)
  })

  test('the customer reply follows the ticket language; everything else the UI language (both locales)', () => {
    for (const locale of ['he', 'en'] as const) {
      const s = buildDiagnosisInstructions({ locale, playbook: '' })
      expect(s).toMatch(/`explain.customerReply` is written in the language the ticket itself is written in/)
      expect(s).toMatch(/in the ticket's language/)
    }
  })

  test('the reply comes in both Hebrew and English, ticket language first, and follows the style guide', () => {
    for (const locale of ['he', 'en'] as const) {
      const s = buildDiagnosisInstructions({ locale, playbook: '' })
      expect(s).toContain('`customerReplyAlt`')
      expect(s).toMatch(/The ticket's language always goes in `customerReply` first/)
      expect(s).toMatch(/# How to write to the customer/)
      expect(s).toMatch(/one clear question per numbered line, at most 4/)
      expect(s).toMatch(/never present a hypothesis as fact/)
      expect(s).toContain('אשמח לעזור בכל שאלה נוספת')
      expect(s.indexOf('# How to write to the customer')).toBeLessThan(s.indexOf('<playbooks>'))
    }
  })

  test('every fix step cites a source when one exists, official first, exact page in webSources', () => {
    expect(text).toMatch(/Every `explain.fixWalkthrough` step must cite at least one source/)
    expect(text).toMatch(/Prefer official Priority sources/)
    expect(text).toMatch(/give the exact page you used/)
  })

  test('explaining comes after the technical work', () => {
    expect(text.indexOf('3. Guide the customer')).toBeLessThan(text.indexOf('4. Explain it plainly'))
    expect(text.indexOf('# The plain-language layer')).toBeLessThan(text.indexOf('<playbooks>'))
  })
})

test('knowledge screenshots: open the item, look, describe the screen in where/expect, cite the id', () => {
  const s = buildDiagnosisInstructions({ locale: 'en', playbook: '' })
  expect(s).toContain(
    "When a knowledge item has screenshots relevant to a fix step, open it with get_knowledge_item, look at them, and in the step's `where`/`expect` describe what the screen looks like; cite the item id so the app shows the screenshot.",
  )
})

test("answers every explicit customer question, flagging best guesses, and offers safe tests with placeholders only", () => {
  const s = buildDiagnosisInstructions({ locale: 'en', playbook: '' })
  expect(s).toContain('`customerQuestions` (whenever the ticket contains explicit questions from the customer)')
  expect(s).toContain('Answer every question the customer asked. When an answer is a best guess, say so in the answer itself.')
  expect(s).toContain('`tryIt` (when a safe test exists)')
  expect(s).toContain('Prefer read-only tests')
  expect(s).toMatch(/writes or deletes anything, say so clearly/)
  expect(s).toContain('Use placeholders only (TOKEN, SERVER, COMPANY, USER, APP_ID, APP_KEY): never put a real token')
})
