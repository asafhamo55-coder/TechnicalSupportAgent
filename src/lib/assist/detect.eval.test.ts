import { expect, test } from 'vitest'
import { assess, classify } from './detect'
import { getGuidance } from './guidance'
import { extractTicketFacts } from './facts'
import { EVAL_TICKETS, type EvalTicket } from './eval-tickets'

/**
 * Accuracy and precision of the instant area detection over realistic tickets (docs/test-tickets.md plus
 * eval-tickets.ts).
 *
 * Dec 2026 tuning: docs+extra went from 24/37 (65%; extra alone 12/25) to 37/37 top-1. Holdout, scored once
 * before it was used: old rules 13/18, new rules 15/18; the three misses (מודפסת, "כל בוקר"/"לא רץ",
 * "מכסה") were then fixed with general root/phrase rules, so the holdout is no longer fully blind.
 *
 * Product rule (Asaf): wrong advice is worse than none. The panel shows area advice only when `assess`
 * is confident, so the number that matters is wrong-while-confident, which must be 0; abstaining is fine.
 */
function correct(ticket: EvalTicket, primary: string | null): boolean {
  return primary === ticket.expected || (ticket.accept ?? []).includes(primary as never)
}

function score(set: EvalTicket['set'][]) {
  const rows = EVAL_TICKETS.filter((x) => set.includes(x.set)).map((x) => {
    const a = assess(x.text)
    return { id: x.id, expected: x.expected, got: a.primary, confidence: a.confidence, confident: a.confident, ok: correct(x, a.primary) }
  })
  return {
    rows,
    hits: rows.filter((r) => r.ok).length,
    wrong: rows.filter((r) => r.confident && !r.ok),
    abstained: rows.filter((r) => !r.confident).length,
    total: rows.length,
  }
}

test('top-1 area accuracy on the tuning set (docs + extra)', () => {
  const { rows, hits, total } = score(['docs', 'extra'])
  console.info(`detect top-1 (docs+extra): ${hits}/${total} = ${Math.round((100 * hits) / total)}%`, rows.filter((r) => !r.ok))
  expect(rows.filter((r) => r.id.startsWith('doc-') && !r.ok)).toEqual([])
  expect(hits / total).toBeGreaterThanOrEqual(0.95)
})

test('top-1 area accuracy on held-out tickets', () => {
  const { hits, total } = score(['holdout'])
  expect(hits / total).toBeGreaterThanOrEqual(0.75)
})

test('precision: the panel never gives confident advice for the wrong area (abstaining is fine)', () => {
  const { wrong, abstained, total } = score(['docs', 'extra', 'holdout'])
  console.info(`wrong-while-confident: ${wrong.length}/${total}; abstained: ${abstained}/${total}`)
  expect(wrong).toEqual([])
  // Abstaining on everything would also be "precise"; keep the panel useful.
  expect(abstained / total).toBeLessThanOrEqual(0.35)
})

test("Asaf's real design-privilege ticket: screen design, never email from the contact line", () => {
  const ticket = EVAL_TICKETS.find((x) => x.id === 'real-design-he')!.text
  const a = assess(ticket)
  expect(a.primary).toBe('form_design')
  expect(a.confident).toBe(true)
  expect(a.secondary).not.toBe('email')
  expect(a.evidence.join(' ')).not.toMatch(/דוא"ל|@/)
  const facts = extractTicketFacts(ticket)
  expect(facts.messages).toEqual([])
  expect(facts.names).toEqual(expect.arrayContaining(['עיצוב מסמכים', 'עיצוב מערכת', 'הרשאות מערכת למשתמש']))
})

test('header contact lines never decide the area', () => {
  for (const x of EVAL_TICKETS.filter((t) => t.text.includes('פונה:') || t.text.includes('Contact:'))) {
    if (x.expected !== 'email') expect(classify(x.text).primary, x.id).not.toBe('email')
  }
})

test("Asaf's real Web Extension ticket: install failure, not a regression; nothing already answered is asked again", async () => {
  const { buildReproduce } = await import('./reproduce')
  const ticket = EVAL_TICKETS.find((x) => x.id === 'real-extension-en')!.text
  expect(assess(ticket)).toMatchObject({ primary: 'browser_extension', confident: true })
  const facts = extractTicketFacts(ticket)
  expect(facts.shape).toBe('install_failure')
  expect(facts.messages).toEqual(['the extension no longer meets Microsoft Edge standards and may be removed soon'])
  expect(facts.alreadyChecked).toHaveLength(3)
  expect(facts.covered).toEqual(expect.arrayContaining(['otherBrowser', 'otherUser', 'otherMachine', 'plugin']))
  expect(facts.adminTasks).toEqual([
    'transfer service call SC100000001 from Other Customer SRL to Example Customer S.R.L.',
    'enable the account support@example.ro to open service calls for Example Customer S.R.L.',
  ])
  const g = getGuidance(['browser_extension'], 'en', facts)
  const all = [...g.questions, ...g.checks, ...g.reproduce].join('\n')
  expect(all).not.toMatch(/another browser|another computer|Plug-in installed|since when|what changed/i)
  const plan = buildReproduce(['browser_extension'], facts, 'en')
  expect(plan.steps.join('\n')).not.toMatch(/last worked|undo/i)
  expect(plan.steps[0]).toMatch(/browser and version/)
})

test("Asaf's real crash-on-export ticket: Office export, client-crash plan, the ticket's own missing details as questions", async () => {
  const { buildReproduce } = await import('./reproduce')
  const ticket = EVAL_TICKETS.find((x) => x.id === 'real-crash-export-he')!.text
  expect(assess(ticket)).toMatchObject({ primary: 'office_export', confident: true })
  const facts = extractTicketFacts(ticket)
  expect(facts.shape).toBe('client_crash')
  expect(facts.scope).toBeNull()
  expect(facts.messages).toEqual(['Priority ERP has stopped working – Windows can check online for a solution to the problem'])
  expect(facts.missingInfo).toHaveLength(4)
  const g = getGuidance(['office_export'], 'he', facts)
  expect(g.questions).toEqual(facts.missingInfo)
  const plan = buildReproduce(['office_export'], facts, 'he')
  expect(plan.steps.slice(0, 2)).toEqual(facts.ticketSteps)
  expect(plan.steps.join('\n')).not.toMatch(/שורה הבודדת|טעינה|הרשאות/)
  expect(plan.steps.join('\n')).toMatch(/עמדה אחרת/)
})

test("Asaf's real macro ticket: Web-vs-Windows parity, the ticket's own steps, escalate (reproduced on a standard install)", async () => {
  const { buildReproduce } = await import('./reproduce')
  const ticket = EVAL_TICKETS.find((x) => x.id === 'real-macro-parity-he')!.text
  expect(assess(ticket)).toMatchObject({ primary: 'web_interface', confident: true })
  const facts = extractTicketFacts(ticket)
  expect(facts).toMatchObject({ shape: 'client_parity', reproducedOnStandard: true, version: '26.1' })
  expect(facts.ticketSteps).toHaveLength(5)
  expect(facts.statusNote).toMatch(/נשלחה לפונה הודעה/)
  const plan = buildReproduce(['web_interface'], facts, 'he')
  expect(plan.steps.slice(0, 5)).toEqual(facts.ticketSteps)
  expect(plan.steps.join('\n')).toMatch(/זה לצד זה/)
  expect(plan.steps.join('\n')).toMatch(/פנייה ל-Priority/)
  expect(plan.steps.join('\n')).not.toMatch(/טעינה|שורה הבודדת/)
  const g = getGuidance(['web_interface'], 'he', facts)
  expect(g.questions).toEqual([])
  expect([g.meaning, ...g.checks].join('\n')).not.toMatch(/מטמון|חלון גלישה פרטית/)
})

test("Asaf's real API licence-type ticket: API (not a seat count), the licence-type playbook, no 401/403/429 or client questions", async () => {
  const { buildReproduce } = await import('./reproduce')
  for (const id of ['real-api-licence-he', 'api-licence-en']) {
    const ticket = EVAL_TICKETS.find((x) => x.id === id)!.text
    const a = assess(ticket)
    expect(a, id).toMatchObject({ primary: 'api', confident: true })
    expect(a.secondary, id).not.toBe('licensing')
    const facts = extractTicketFacts(ticket)
    for (const locale of ['he', 'en'] as const) {
      const g = getGuidance(['api'], locale, facts)
      const all = [g.meaning, ...g.questions, ...g.checks, ...g.reproduce].join('\n')
      expect(all, id).not.toMatch(/401|403|429|Windows|מחוברים|connected/)
      expect(g.checks.join('\n'), id).toMatch(/API User Name/)
      // Licensing alongside (a ticket that also says "licence") must not bring back seat-count advice.
      expect(getGuidance(['api', 'licensing'], locale, facts).checks, id).toEqual(g.checks)
    }
    expect(buildReproduce(['api', 'licensing'], facts, 'en').steps.join('\n'), id).not.toMatch(/same number of users/)
  }
})

test('an API ticket that does not mention a licence keeps the general API playbook', () => {
  const ticket = EVAL_TICKETS.find((x) => x.id === 'api-400-data-en')!.text
  const g = getGuidance(['api'], 'en', extractTicketFacts(ticket))
  expect(g.meaning).toMatch(/400 is Priority refusing the request/)
  expect(g.checks.join('\n')).not.toMatch(/API User Name/)
})

test('"ממשק" alone (the user interface) never makes a confident Interfaces answer', () => {
  for (const text of ['יש בעיה בממשק, הממשק לא עובד כמו שצריך אצלנו', 'בממשק ה-Web המסך נראה אחרת מבממשק החלונאי', 'The interface is weird today for everyone'])
    expect(assess(text).primary === 'interfaces' && assess(text).confident, text).toBe(false)
})

test('evidence made only of generic words never gives high confidence', () => {
  const GENERIC_WORDS = /^(?:[בלהוש]*)?(?:ממשק|מערכת|בעיה|תקלה|interface|system|problem|issue)$/i
  for (const x of EVAL_TICKETS) {
    const a = assess(x.text)
    if (a.evidence.length > 0 && a.evidence.every((e) => GENERIC_WORDS.test(e.trim()))) expect(a.confidence, x.id).not.toBe('high')
  }
})

test('administrative lines never change the detected area', () => {
  const base = EVAL_TICKETS.find((x) => x.id === 'hdr-print-he')!.text
  const withAdmin = `${base}\nAdministrative: transfer service call SC1 to another customer.\nאדמיניסטרטיבי: לאפשר ל-user@example.com לפתוח קריאות בפורטל ולשלוח דואר.`
  expect(assess(withAdmin).primary).toBe(assess(base).primary)
  expect(assess(withAdmin).evidence.join(' ')).not.toMatch(/דואר|transfer/)
})

test('every eval ticket gets complete guidance in both languages', () => {
  for (const x of EVAL_TICKETS) {
    const c = classify(x.text)
    const areas = [c.primary].filter((k) => k !== null)
    const facts = extractTicketFacts(x.text)
    for (const locale of ['he', 'en'] as const) {
      const g = getGuidance(areas, locale, facts)
      // Reproduced on a standard install: the next step is Priority, so nothing is asked of the customer.
      if (!facts.reproducedOnStandard) expect(g.questions.length, x.id).toBeGreaterThan(0)
      expect(g.reproduce.length, x.id).toBeGreaterThan(0)
      if (c.primary) {
        expect(g.meaning, x.id).toBeTruthy()
        expect(g.checks.length, x.id).toBeGreaterThan(0)
      }
    }
  }
})
