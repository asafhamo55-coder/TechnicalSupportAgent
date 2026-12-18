/**
 * How we write to customers: the support-writing style guide as code. The long form, with examples,
 * is docs/customer-message-style.md. The templates (./templates.ts), the checklist (./checklist.ts)
 * and Claude's instructions (src/lib/ai/prompt.ts) all follow these rules.
 *
 * The goal is CSAT: a B2B customer who reads the message once knows that we understood them, what is
 * going on, exactly what to do (or that nothing is needed), and when they will hear from us.
 */

export type ReplyLanguage = 'he' | 'en'
export const REPLY_LANGUAGES: readonly ReplyLanguage[] = ['he', 'en']

/** A message longer than this stops being read on a phone. Fix steps may run over; the checklist says so. */
export const MAX_WORDS = 150
/** Ask at most this many questions in one message (one clear question each, numbered). */
export const MAX_QUESTIONS = 4

export type StyleRule = { id: string; en: string; he: string }

/** The rules, in the order a message is written. */
export const STYLE_RULES: readonly StyleRule[] = [
  { id: 'greet', en: 'Greet by first name when you have it ("Hi Dana,"); otherwise "Hello,".', he: 'פנייה בשם הפרטי כשהוא ידוע ("שלום דנה,"); אחרת "שלום,".' },
  { id: 'acknowledge', en: "Acknowledge the issue in the customer's own words, in one line.", he: 'הכרה בבעיה במילים של הלקוח, בשורה אחת.' },
  { id: 'summary', en: 'One plain-language sentence on what is going on. No jargon; if a term is needed, explain it in a few words.', he: 'משפט אחד בשפה פשוטה על מה שקורה. בלי ז׳רגון; אם חייבים מונח, מסבירים אותו בכמה מילים.' },
  { id: 'steps', en: 'Action steps are numbered and short: what to click, and what they should see.', he: 'צעדי הפעולה ממוספרים וקצרים: על מה ללחוץ, ומה אמורים לראות.' },
  { id: 'ownership', en: 'Say what WE are doing and WHEN they will hear back from us.', he: 'לומר מה אנחנו עושים ומתי יקבלו מאיתנו עדכון.' },
  { id: 'honest', en: 'Set expectations honestly: no over-promising, no blame, never present a guess as a fact ("most likely", not "the cause is").', he: 'לתאם ציפיות ביושר: בלי הבטחות יתר, בלי האשמה, ולא להציג השערה כעובדה ("ככל הנראה", לא "הסיבה היא").' },
  { id: 'questions', en: `When information is needed: one clear question per line, numbered, at most ${MAX_QUESTIONS}.`, he: `כשחסר מידע: שאלה ברורה אחת בכל שורה, ממוספרות, עד ${MAX_QUESTIONS} שאלות.` },
  { id: 'close', en: 'Close with an offer to help and a confident sign-off ("Best regards,").', he: 'לסיים בהצעה לעזרה ובחתימה בטוחה ("בברכה,").' },
  { id: 'length', en: `Keep it short: about ${MAX_WORDS} words or less, short paragraphs, no walls of text.`, he: `קצר: עד כ-${MAX_WORDS} מילים, פסקאות קצרות, בלי גוש טקסט.` },
  { id: 'avoid', en: 'Avoid: repeated apologies, "unfortunately" chains, internal notes or ids, and blaming the customer or another team.', he: 'להימנע: התנצלויות חוזרות, שרשרת של "לצערנו", הערות פנימיות או מזהים פנימיים, והאשמת הלקוח או צוות אחר.' },
  { id: 'hebrew', en: 'Hebrew: natural Israeli business Hebrew, polite but not stiff, plural/gender-neutral address ("אתם", "תוכלו"), no machine-translation feel.', he: 'עברית: עברית עסקית טבעית, מנומסת ולא מעונבת, פנייה ברבים או ניטרלית ("אתם", "תוכלו"), בלי תחושה של תרגום מכונה.' },
  { id: 'english', en: 'English: plain, friendly, professional; short sentences, contractions are fine.', he: 'אנגלית: פשוטה, ידידותית ומקצועית; משפטים קצרים.' },
]

/** The short version Claude follows when it writes `explain.customerReply` (and its alternate language). */
export const STYLE_PROMPT_RULES: readonly string[] = [
  'Greet by name only if the ticket gives the customer\'s first name ("Hi Dana," / "שלום דנה,"); otherwise "Hello," / "שלום,".',
  "Acknowledge the issue in the customer's own words in one line, then one plain-language sentence on what is going on.",
  'Give the action steps numbered and short: what to click (exact Priority screen and field) and what they should see.',
  'Say what we are doing next and when they will hear from us; set expectations honestly, never present a hypothesis as fact ("most likely"), never over-promise or blame.',
  `If information is needed, ask one clear question per numbered line, at most ${MAX_QUESTIONS}.`,
  'No jargon; if a term is needed, explain it in a few words. No internal notes, ids or source names.',
  'At most one apology, no "unfortunately" chains, no walls of text: about 150 words, short paragraphs.',
  'Close with an offer to help and a sign-off line ("Best regards," / "בברכה,"), without a name.',
  'Hebrew: natural Israeli business Hebrew, polite but not stiff, plural or gender-neutral address ("אתם", "תוכלו", "אשמח לעזור בכל שאלה נוספת"), no machine-translation feel. English: plain, friendly and professional.',
]

/** The language a ticket is written in: Hebrew when Hebrew letters are a real share of the letters. */
export function ticketLanguage(text: string): ReplyLanguage {
  const hebrew = (text.match(/[א-ת]/g) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length
  if (hebrew === 0) return 'en'
  return hebrew / (hebrew + latin) >= 0.3 ? 'he' : 'en'
}

/** "Hi Dana," / "שלום דנה,", or the nameless form. The name is trimmed to the first word-like run. */
export function greeting(lang: ReplyLanguage, name?: string): string {
  const n = cleanName(name)
  if (lang === 'he') return n ? `שלום ${n},` : 'שלום,'
  return n ? `Hi ${n},` : 'Hello,'
}

export function cleanName(name?: string): string {
  return (name ?? '').replace(/[\s,;:.!?]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 40)
}

export const OFFER: Record<ReplyLanguage, string> = {
  he: 'אשמח לעזור בכל שאלה נוספת.',
  en: "I'm happy to help with anything else.",
}

export const SIGN_OFF: Record<ReplyLanguage, string> = { he: 'בברכה,', en: 'Best regards,' }

/** When the customer will hear back from us. */
export type FollowUp = 'today' | 'one_day' | 'two_days'
export const FOLLOW_UPS: readonly FollowUp[] = ['today', 'one_day', 'two_days']

export const WHEN: Record<ReplyLanguage, Record<FollowUp, string>> = {
  he: { today: 'עד סוף היום', one_day: 'בתוך יום עבודה אחד', two_days: 'בתוך שני ימי עבודה' },
  en: { today: 'by the end of today', one_day: 'within one business day', two_days: 'within two business days' },
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}
