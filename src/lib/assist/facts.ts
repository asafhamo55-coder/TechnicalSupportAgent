import { extractErrorCodes } from '@/lib/knowledge/codes'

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
const QUOTED = /["“”„]([^"“”„\n]{4,160})["“”„]/g

/** What can be read straight from the ticket text, to pre-fill the form and make reproduce steps specific. */
export function extractTicketFacts(text: string): TicketFacts {
  return {
    version: text.match(VERSION)?.[1] ?? null,
    deployment: CLOUD.test(text) ? 'cloud' : ONPREM.test(text) ? 'onprem' : null,
    interface: WINDOWS.test(text) ? 'windows' : WEB.test(text) ? 'web' : null,
    // The narrowest scope wins: "only one user" beats a generic "users".
    scope: ONE.test(text) ? 'one' : SOME.test(text) ? 'some' : ALL.test(text) ? 'all' : null,
    afterUpgrade: UPGRADE.test(text),
    documents: DOCUMENTS.filter(([, re]) => re.test(text)).map(([k]) => k),
    messages: [...new Set([...text.matchAll(QUOTED)].map((m) => m[1].trim()))],
    codes: extractErrorCodes(text),
    partial: partialOf(text),
    errorHint: ERROR_HINT.map((re) => text.match(re)?.[1]?.trim()).find(Boolean) ?? null,
  }
}

function partialOf(text: string): TicketFacts['partial'] {
  const m = text.match(PARTIAL)
  if (!m) return null
  const [failed, total] = [Number(m[1]), Number(m[2])]
  return failed > 0 && failed < total ? { failed, total } : null
}
