import { extractErrorCodes } from '@/lib/knowledge/codes'
import type { FAILURE_SHAPES } from './analysis-schema'

export type FailureShape = (typeof FAILURE_SHAPES)[number]

export type DocumentKind = 'invoice' | 'purchase_order' | 'sales_order' | 'delivery_note' | 'receipt' | 'quote' | 'journal_entry'

export type TicketFacts = {
  version: string | null
  deployment: 'cloud' | 'onprem' | null
  interface: 'web' | 'windows' | null
  scope: 'all' | 'some' | 'one' | null
  afterUpgrade: boolean
  documents: DocumentKind[]
  /** Quoted error messages, verbatim. */
  messages: string[]
  codes: string[]
  /** "40 of 900 lines": only part of the data fails. */
  partial: { failed: number; total: number } | null
  /** What the error is about when it is described, not quoted ("error mentions transaction date"). */
  errorHint: string | null
  /** How it fails; decides the reproduce plan (research: "Failure shape decides the reproduce plan"). */
  shape: FailureShape
  /** The ticket's own words for since when it fails / when it last worked ("מאז הבוקר", "last month"). */
  since: string | null
}

// Priority versions are two-digit majors (18.x–29.x); SMTP codes like 5.7.3 never match.
const VERSION = /(?<![\d.])((?:1[89]|2\d)\.\d)(?![\d.])/
const CLOUD = /\bcloud\b|בענן|\bענן\b/i
const ONPREM = /on-?prem|התקנה מקומית|שרת מקומי|\bמקומי\b/i
const WEB = /\bweb\b|דפדפן|\bbrowser\b/i
const WINDOWS = /windows (client|interface)|ממשק windows|ממשק חלונות/i
const ALL = /\ball (the )?users\b|every user|everyone|(?:ל)?כל המשתמשים|לכולם/i
const SOME = /\bsome (of the )?users\b|\bsome can'?t\b|חלק מהמשתמשים|רק חלק|רק אצל/i
const ONE = /\b(only )?one user\b|\bonly (her|him|me)\b|משתמש אחד|רק לי|רק אצלי/i
const UPGRADE = /\bupgrad|\bafter the update\b|\bsince the update\b|שדרוג|השדרוג|אחרי העדכון|מאז העדכון/i
const DOCUMENTS: [DocumentKind, RegExp][] = [
  ['invoice', /invoice|חשבוני/i],
  ['purchase_order', /purchase order|הזמנת רכש|הזמנות רכש/i],
  ['sales_order', /sales order|הזמנת לקוח|הזמנות לקוח/i],
  ['delivery_note', /delivery note|shipping document|תעודת משלוח|תעודות משלוח/i],
  ['receipt', /\breceipts?\b|קבלה|קבלות/i],
  ['quote', /\bquotes?\b|\bquotation|הצעת מחיר|הצעות מחיר/i],
  ['journal_entry', /journal entr|פקודות יומן|פקודת יומן/i],
]
const PARTIAL = /(\d+)\s*(?:of|out of|מתוך)\s*(\d+)/i
const ERROR_HINT = [
  /\berror (?:mentions|says|is about|refers to|about)\s+([^.\n]{3,80})/i,
  /השגיאה (?:מדברת על|מזכירה את|מזכירה|מתייחסת ל|היא על)\s*([^.\n]{2,80})/,
]
const PERFORMANCE = /\b(slow(ly|ness)?|takes (very |too )?long|takes forever|hangs?|hanging|freez(es|ing)|time ?outs?|timed out|stuck)\b|איטי|נתקע|תקוע|לוקח הרבה זמן|לוקח המון זמן/i
// Narrower than scope 'one': a named single person compared with a colleague it works for.
const SINGLE = /\bnew (\w+ )?user\b|\bfor (her|him) only\b|\bwhile (her|his) (manager|colleague)s?\b|רק אצלו|רק אצלה|רק (לו|לה)(?![֐-׿])/i
const INTERMITTENT = /\b(intermittent(ly)?|sometimes|from time to time|occasionally|randomly|now and then|not always|some days)\b|לפעמים|מדי פעם|לסירוגין|לא תמיד|לעיתים|לפרקים/i
const STOPPED = /\b(used to work|worked (fine |well )?(last|until|before|yesterday)|stopped|started failing|no longer|suddenly|used to be|since (the )?(upgrade|update))\b|הפסיק|זה עבד|כבר לא|פתאום|מאז/i
const SINCE: RegExp[] = [
  /\bsince ((?:yesterday|this morning|today|last (?:night|week|month|year)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|the (?:upgrade|update)))\b/i,
  /\b(?:started failing|stopped|failing|broke)\s+((?:yesterday|this morning|today|tonight|last (?:night|week|month)))\b/i,
  /\b((?:yesterday|this morning|today|tonight|last (?:night|week|month)))\b/i,
  /(מאז (?:הבוקר|אתמול|הלילה|השדרוג|העדכון|שבוע שעבר|החודש שעבר|יום \S+))/,
  /(בחודש שעבר|בשבוע שעבר|אתמול|הבוקר|הלילה)(?= זה עבד| עבד)/,
]
const QUOTED =/["“”„]([^"“”„\n]{4,160})["“”„]/g

/** What can be read straight from the ticket text, to pre-fill the form and make reproduce steps specific. */
export function extractTicketFacts(text: string): TicketFacts {
  // The narrowest scope wins: "only one user" beats a generic "users".
  const scope = ONE.test(text) ? 'one' : SOME.test(text) ? 'some' : ALL.test(text) ? 'all' : null
  const afterUpgrade = UPGRADE.test(text)
  const partial = partialOf(text)
  const since = SINCE.map((re) => text.match(re)?.[1]?.trim()).find(Boolean) ?? null
  return {
    version: text.match(VERSION)?.[1] ?? null,
    deployment: CLOUD.test(text) ? 'cloud' : ONPREM.test(text) ? 'onprem' : null,
    interface: WINDOWS.test(text) ? 'windows' : WEB.test(text) ? 'web' : null,
    scope,
    afterUpgrade,
    documents: DOCUMENTS.filter(([, re]) => re.test(text)).map(([k]) => k),
    messages: [...new Set([...text.matchAll(QUOTED)].map((m) => m[1].trim()))],
    codes: extractErrorCodes(text),
    partial,
    errorHint: ERROR_HINT.map((re) => text.match(re)?.[1]?.trim()).find(Boolean) ?? null,
    shape: shapeOf(text, { partial, scope, afterUpgrade, since }),
    since,
  }
}

/**
 * The most specific shape wins: a partial failure has its own known-good control (the passing records),
 * so it beats everything; a slow-but-working report is a performance case even if only some users run it.
 */
function shapeOf(
  text: string,
  f: { partial: TicketFacts['partial']; scope: TicketFacts['scope']; afterUpgrade: boolean; since: string | null },
): FailureShape {
  if (f.partial) return 'partial'
  if (PERFORMANCE.test(text)) return 'performance'
  if (f.scope === 'one' || f.scope === 'some' || SINGLE.test(text)) return 'single_user'
  if (INTERMITTENT.test(text)) return 'intermittent'
  if (f.afterUpgrade || f.since || STOPPED.test(text)) return 'total_after_change'
  return 'unknown'
}

function partialOf(text: string): TicketFacts['partial'] {
  const m = text.match(PARTIAL)
  if (!m) return null
  const [failed, total] = [Number(m[1]), Number(m[2])]
  return failed > 0 && failed < total ? { failed, total } : null
}
