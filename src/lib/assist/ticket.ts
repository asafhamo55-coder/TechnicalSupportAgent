/**
 * Real Priority support tickets often start with a header block: subject, customer, ticket number, service
 * type, fault code, action code, the person who called, contact details. The contact and bookkeeping lines
 * say nothing about the problem (an email address is not an Email ticket), while the subject and the
 * fault-code description are the best summary of it.
 *
 * Both views keep the ticket's length and line positions (blanked text becomes spaces), so a match found
 * in either one points at the same place in the original ticket and the evidence shown is verbatim. That
 * is why detection does not reuse knowledge/query.ts parseTicket() (which drops lines); facts.ts does.
 * The label lists follow parseTicket's.
 */
export type TicketViews = {
  /** Subject and fault-code description only: the strongest evidence. */
  strong: string
  /** Everything else, without the header's contact and bookkeeping lines, emails and phone numbers. */
  body: string
}

// "נושא: …", "Subject: …"
const SUBJECT = /^([ \t]*(?:נושא|subject|title|כותרת)[ \t]*:[ \t]*)(.+)$/gim
// "קוד תקלה: 075, מנהל מערכת – עיצוב מתקדם": the number is dropped, the description kept.
const FAULT = /^([ \t]*(?:קוד תקלה|תחום תקלה|fault code|problem (?:code|area)|category)[ \t]*:[ \t]*(?:\d+[ \t]*[,\-–][ \t]*)?)(.+)$/gim
// Contact and bookkeeping lines. "קוד פעולה: 12, אי הצלחה בהפעלה" is generic ("failed to run"), so it goes too.
const META =
  /^[ \t]*(?:שם(?: מלא| המשתמש| משתמש)?|דוא"?ל|אימייל|מייל|טלפון|נייד|פקס|פונה|מאת|אל|נשלח|עותק|איש קשר|לקוח|שם הלקוח|מספר קריאה|קריאה|מספר פנייה|נפתחה|נפתח|תאריך(?: פתיחה)?|סוג שירות|קוד פעולה|סטטוס קריאה|מטפל|name|full name|e-?mail|phone|mobile|tel|fax|contact|caller|from|to|cc|sent|customer|client|company|reported by|service call|ticket(?: number| no\.?| #| id)?|case(?: number| no\.?| id)?|opened|date|service type|action code|assignee)[ \t]*:.*$/gim
// Administrative requests (move the call, enable an account) are to-dos, not part of the problem.
const ADMIN = /^[ \t]*(?:[-•*][ \t]*)?(?:administrative|admin|אדמיניסטרטיבי|מנהלי|בקשה מנהלית)[ \t]*:.*$/gim
const EMAIL_ADDR = /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
const PHONE = /(?<![\w.])(?:\+?972[- ]?|0)\d{1,2}[- ]?\d{3}[- ]?\d{4}(?![\w.])/g

const blank = (s: string) => s.replace(/[^\n]/g, ' ')

function blankMatches(text: string, re: RegExp): string {
  return text.replace(re, blank)
}

export function ticketViews(text: string): TicketViews {
  // Strong: keep only the values of the subject and fault-code lines.
  const keep: [number, number][] = []
  for (const re of [SUBJECT, FAULT])
    for (const m of text.matchAll(re)) {
      const start = m.index + m[1].length
      keep.push([start, start + m[2].length])
    }
  let strong = blank(text)
  for (const [a, b] of keep) strong = strong.slice(0, a) + text.slice(a, b) + strong.slice(b)

  let body = text
  for (const [a, b] of keep) body = body.slice(0, a) + blank(text.slice(a, b)) + body.slice(b)
  body = blankMatches(body, META)
  body = blankMatches(body, ADMIN)
  body = blankMatches(body, EMAIL_ADDR)
  body = blankMatches(body, PHONE)
  return { strong, body }
}
