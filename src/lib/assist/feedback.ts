import { z } from 'zod'
import { TAXONOMY } from '@/lib/ai/schemas'
import { scrub } from '@/lib/knowledge/scrub'

/**
 * "This hint is wrong" reports from the live panel. The ticket is stored only after scrubbing, and the
 * rows are exported as eval tickets (scripts/export-hint-feedback.ts) so the rules learn from mistakes.
 */
export const FEEDBACK_REASONS = ['wrong_area', 'unrelated_steps', 'wrong_questions', 'unrelated_knowledge', 'other'] as const
export type FeedbackReason = (typeof FEEDBACK_REASONS)[number]

const MAX_TEXT = 20_000
const MAX_NOTE = 2000
const MAX_ITEMS = 12
const item = z.string().max(1000)

/** What the panel showed when the report was made. */
export const PanelSnapshot = z.object({
  area: z.enum(TAXONOMY).nullable(),
  secondary: z.enum(TAXONOMY).nullable(),
  confidence: z.enum(['high', 'medium', 'low']),
  confident: z.boolean(),
  reproduce: z.array(item).max(MAX_ITEMS),
  checks: z.array(item).max(MAX_ITEMS),
  questions: z.array(item).max(MAX_ITEMS),
  related: z.array(item).max(MAX_ITEMS),
})
export type PanelSnapshot = z.infer<typeof PanelSnapshot>

export const HintFeedbackInput = z.object({
  text: z.string().min(1).max(MAX_TEXT),
  reasons: z.array(z.enum(FEEDBACK_REASONS)).min(1).max(FEEDBACK_REASONS.length),
  note: z.string().max(MAX_NOTE).optional(),
  correctArea: z.enum(TAXONOMY).nullable().optional(),
  panel: PanelSnapshot,
})
export type HintFeedbackInput = z.infer<typeof HintFeedbackInput>

export type HintFeedbackResult = { ok: true } | { ok: false; error: 'auth' | 'invalid' | 'failed' }

// Header lines whose value identifies a person, a customer or a call: the value becomes a placeholder.
const HEADER: [string, RegExp][] = [
  ['[customer]', /^([ \t]*(?:לקוח|שם הלקוח|customer|client|company)[ \t]*:[ \t]*)(.+)$/gim],
  ['[call]', /^([ \t]*(?:מספר קריאה|קריאה|מספר פנייה|service call|ticket(?: number| no\.?| #| id)?|case(?: number| no\.?| id)?)[ \t]*:[ \t]*)(.+)$/gim],
  ['[name]', /^([ \t]*(?:שם(?: מלא| המשתמש| משתמש)?|פונה|איש קשר|מטפל|reported by|name|full name|contact|caller|assignee|from|מאת)[ \t]*:[ \t]*)(.+)$/gim],
  ['[phone]', /^([ \t]*(?:טלפון|נייד|פקס|phone|mobile|tel|fax)[ \t]*:[ \t]*)(.+)$/gim],
  ['[email]', /^([ \t]*(?:דוא"?ל|אימייל|מייל|e-?mail)[ \t]*:[ \t]*)(.+)$/gim],
]
// Call and case numbers anywhere ("SCI00000009", "SC100000001").
const CALL_ID = /\b[A-Z]{2,5}\d{5,}\b/g

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * A scrubber for one ticket: names, emails, phones, customers and call numbers become placeholders.
 * Values taken from the header ("שם: Dana Levi", "Customer: Acme Ltd (…)") are also replaced wherever
 * they are repeated, in the ticket or in anything derived from it (the panel's steps, the note).
 * Error codes and versions stay (knowledge scrub rules).
 */
export function ticketScrubber(ticket: string): (text: string) => string {
  const repeated: [string, string][] = []
  for (const [placeholder, re] of HEADER) {
    if (placeholder === '[email]' || placeholder === '[phone]') continue
    for (const m of ticket.matchAll(re)) {
      // "Example Ltd (the call is under Other Ltd …)": the name is before the bracket or the first comma.
      const core = m[2].split(/\s*[(,]/)[0].trim()
      if (core.length >= 3) repeated.push([core, placeholder])
    }
  }
  repeated.sort((a, b) => b[0].length - a[0].length)
  return (text) => {
    let out = text
    for (const [placeholder, re] of HEADER) out = out.replace(re, (_m, label: string) => label + placeholder)
    for (const [value, placeholder] of repeated) out = out.replace(new RegExp(escape(value), 'gi'), placeholder)
    return scrub(out).replace(CALL_ID, '[call]')
  }
}

export function scrubTicket(text: string): string {
  return ticketScrubber(text)(text)
}

export type HintFeedbackRow = {
  id: string
  created_at: string
  ticket_text: string
  panel: Partial<PanelSnapshot> | null
  reasons: string[]
  correct_area: string | null
  note: string | null
}

const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`

/**
 * One row as an eval-ticket line for src/lib/assist/eval-tickets.ts, for review before it is pasted in.
 * The expected area is the corrected one; without a correction it is left as a TODO.
 */
export function toEvalEntry(row: HintFeedbackRow): string {
  const id = `fb-${row.id.slice(0, 8)}`
  const shown = row.panel?.area ?? 'none'
  const expected = row.correct_area ?? 'other'
  const why = [`panel said ${shown}`, `reasons: ${row.reasons.join(', ') || '-'}`, row.note ? `note: ${row.note.replace(/\s+/g, ' ')}` : '']
    .filter(Boolean)
    .join('; ')
  const todo = row.correct_area ? '' : ' // TODO: set the expected area'
  return `  // ${row.created_at.slice(0, 10)} ${why}\n  t(${quote(id)}, 'extra', ${quote(expected)}, ${quote(row.ticket_text)}),${todo}`
}
