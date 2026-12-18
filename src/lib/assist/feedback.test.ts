import { expect, test } from 'vitest'
import { scrubTicket, ticketScrubber, toEvalEntry } from './feedback'

const TICKET = [
  'נושא: משתמש לא מצליח לעצב מסך (כרטיס לקוח)',
  'לקוח: אבן לדוגמה בע"מ',
  'מספר קריאה: SCI00000009',
  'פונה: משה כהן',
  'שם: Dana Levi',
  'דוא"ל: dana@acme-example.co.il',
  'טלפון: 050-1234567',
  '',
  'מתחברים עם המשתמש Dana Levi ופותחים את כרטיס הלקוח של אבן לדוגמה בע"מ. שגיאה 80040e14, גרסה 25.1.',
  'Customer: Example Customer S.R.L. (the call is currently under Other SRL)',
  'Administrative: transfer service call SC100000001 to Example Customer S.R.L.; contact support@example.ro or +972 52 123 4567.',
].join('\n')

test('scrubTicket replaces names, emails, phones, customers and call numbers, and keeps codes and versions', () => {
  const out = scrubTicket(TICKET)
  for (const secret of ['Dana Levi', 'משה כהן', 'אבן לדוגמה', 'dana@acme-example.co.il', '050-1234567', 'SCI00000009', 'SC100000001', 'Example Customer', 'support@example.ro', '123 4567'])
    expect(out, secret).not.toContain(secret)
  expect(out).toContain('לקוח: [customer]')
  expect(out).toContain('מתחברים עם המשתמש [name]')
  expect(out).toContain('80040e14')
  expect(out).toContain('25.1')
  expect(out).toContain('נושא: משתמש לא מצליח לעצב מסך')
})

test('the same scrubber cleans text derived from the ticket (panel steps, notes)', () => {
  const clean = ticketScrubber(TICKET)
  expect(clean('Log in as Dana Levi and call 050-1234567')).toBe('Log in as [name] and call [phone]')
})

test('toEvalEntry prints a reviewable eval-ticket line', () => {
  const line = toEvalEntry({
    id: '1234567890abcdef',
    created_at: '2026-12-17T10:00:00Z',
    ticket_text: "Can't design the screen\nline two",
    panel: { area: 'email' },
    reasons: ['wrong_area'],
    correct_area: 'form_design',
    note: 'it is about design',
  })
  expect(line).toContain("t('fb-12345678', 'extra', 'form_design', 'Can\\'t design the screen\\nline two'),")
  expect(line).toContain('panel said email; reasons: wrong_area; note: it is about design')
  expect(toEvalEntry({ id: 'abcdef0123', created_at: '2026-12-17', ticket_text: 'x', panel: null, reasons: [], correct_area: null, note: null })).toContain('TODO')
})
