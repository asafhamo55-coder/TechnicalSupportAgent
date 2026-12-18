import type { TaxonomyKey } from '@/lib/ai/schemas'
import { MAX_QUESTIONS, OFFER, SIGN_OFF, WHEN, greeting, type FollowUp, type ReplyLanguage } from './style'

/**
 * Customer message templates, Hebrew and English, written to the style guide (./style.ts,
 * docs/customer-message-style.md). Pure functions: no API, no Claude, safe on the client.
 */

export type MessageType = 'ack_questions' | 'status_update' | 'fix' | 'closing'
export const MESSAGE_TYPES: readonly MessageType[] = ['ack_questions', 'status_update', 'fix', 'closing']

export type FixStep = { action: string; expect?: string }

export type MessageFacts = {
  /** Customer first name. Kept in the browser only, never saved. */
  name?: string
  /** The issue in the customer's words, short ("designing screens"). */
  topic?: string
  /** What we are checking ("the user's design privileges and the screen's settings"). */
  checking?: string
  /** Missing information to ask for, already in customer wording. */
  questions?: string[]
  /** Fix steps in the message language. */
  steps?: FixStep[]
  /** One plain sentence: what is going on. */
  summary?: string
  /** The sign that it is fixed. */
  howToKnow?: string
  /** True only when the cause is confirmed; otherwise the fix says "most likely". */
  confident?: boolean
  followUp?: FollowUp
}

type Area = { topic: string; checking: string }

/** Each area in the customer's words, and what we check for it. `other` has no topic on purpose. */
export const AREA_TEXT: Record<Exclude<TaxonomyKey, 'other'>, Record<ReplyLanguage, Area>> = {
  email: {
    en: { topic: 'sending email from Priority', checking: 'the mail settings and the mail log' },
    he: { topic: 'שליחת דואר מפריוריטי', checking: 'הגדרות הדואר ויומן הדואר' },
  },
  printing: {
    en: { topic: 'printing documents', checking: 'the print settings and the document design' },
    he: { topic: 'הדפסת מסמכים', checking: 'הגדרות ההדפסה ועיצוב המסמך' },
  },
  privileges: {
    en: { topic: 'user access and privileges', checking: "the user's privileges and privilege group" },
    he: { topic: 'הרשאות המשתמש', checking: 'ההרשאות של המשתמש וקבוצת ההרשאות שלו' },
  },
  bpm: {
    en: { topic: 'document statuses and business rules', checking: 'the status flow and the business rules for this document type' },
    he: { topic: 'סטטוסים וחוקים עסקיים במסמכים', checking: 'תרשים הסטטוסים והחוקים העסקיים של סוג המסמך' },
  },
  interfaces: {
    en: { topic: 'the data load', checking: 'the load definition and its error report' },
    he: { topic: 'קליטת הנתונים', checking: 'הגדרת הקליטה ודוח השגיאות שלה' },
  },
  installation: {
    en: { topic: 'the Priority installation', checking: 'the server setup and its logs' },
    he: { topic: 'ההתקנה של Priority', checking: 'הגדרות השרת וקובצי היומן' },
  },
  database: {
    en: { topic: 'the database', checking: 'the database status and its logs' },
    he: { topic: 'מסד הנתונים', checking: 'מצב מסד הנתונים וקובצי היומן' },
  },
  licensing: {
    en: { topic: 'Priority licences', checking: 'the licence count and how users are counted' },
    he: { topic: 'הרישוי של Priority', checking: 'מספר הרישיונות ואופן ספירת המשתמשים' },
  },
  performance: {
    en: { topic: 'slowness in Priority', checking: 'the slow actions and what runs at the same time' },
    he: { topic: 'איטיות בפריוריטי', checking: 'הפעולות האיטיות ומה שרץ במקביל אליהן' },
  },
  upgrades: {
    en: { topic: 'the Priority upgrade', checking: 'the upgrade steps and what changed in the new version' },
    he: { topic: 'השדרוג של Priority', checking: 'שלבי השדרוג ומה שהשתנה בגרסה החדשה' },
  },
  login: {
    en: { topic: 'logging in to Priority', checking: "the user's sign-in settings" },
    he: { topic: 'הכניסה לפריוריטי', checking: 'הגדרות הכניסה וההזדהות של המשתמש' },
  },
  api: {
    en: { topic: 'the API connection', checking: 'the API request, the user it runs as and its permissions' },
    he: { topic: 'החיבור ב-API', checking: 'הקריאה ל-API, המשתמש שדרכו היא רצה וההרשאות שלו' },
  },
  tts: {
    en: { topic: 'a scheduled task that did not run', checking: "the scheduler and the task's last runs" },
    he: { topic: 'משימה מתוזמנת שלא רצה', checking: 'המתזמן וההרצות האחרונות של המשימה' },
  },
  backup: {
    en: { topic: 'backups', checking: 'the backup jobs and their logs' },
    he: { topic: 'הגיבויים', checking: 'משימות הגיבוי והיומנים שלהן' },
  },
  tax_authority: {
    en: { topic: 'allocation numbers from the Tax Authority', checking: 'the Tax Authority connection settings and the request status' },
    he: { topic: 'מספרי הקצאה מרשות המסים', checking: 'הגדרות החיבור לרשות המסים וסטטוס הבקשה' },
  },
  mobile: {
    en: { topic: 'Priority Mobile', checking: "the app settings and the user's mobile privileges" },
    he: { topic: 'אפליקציית Priority Mobile', checking: 'הגדרות האפליקציה והרשאות המובייל של המשתמש' },
  },
  web_interface: {
    en: { topic: 'the Priority web interface', checking: 'the browser, the web settings and the user session' },
    he: { topic: 'ממשק ה-Web של Priority', checking: 'הדפדפן, הגדרות ה-Web והחיבור של המשתמש' },
  },
  reports: {
    en: { topic: 'the report', checking: "the report's parameters, its data and privileges" },
    he: { topic: 'הדוח', checking: 'הפרמטרים של הדוח, הנתונים וההרשאות' },
  },
  hardware_cloud: {
    en: { topic: 'the Priority server environment', checking: 'the server resources and service status' },
    he: { topic: 'סביבת השרת של Priority', checking: 'משאבי השרת ומצב השירותים' },
  },
  payments: {
    en: { topic: 'payments and bank files', checking: "the payment file setup and the bank's response" },
    he: { topic: 'תשלומים וקבצי בנק', checking: 'הגדרות קובץ התשלומים והתשובה מהבנק' },
  },
  form_design: {
    en: { topic: 'designing screens', checking: "the user's design privileges and the screen's settings" },
    he: { topic: 'עיצוב מסכים', checking: 'הרשאות העיצוב של המשתמש והגדרות המסך' },
  },
  procedures: {
    en: { topic: 'running the procedure', checking: "the procedure's message and the parameters it ran with" },
    he: { topic: 'הרצת הפרוצדורה', checking: 'ההודעה של הפרוצדורה והפרמטרים שאיתם היא הורצה' },
  },
  inventory: {
    en: { topic: 'stock balances', checking: 'the documents that moved this stock' },
    he: { topic: 'יתרות המלאי', checking: 'המסמכים שהזיזו את המלאי הזה' },
  },
  invoicing: {
    en: { topic: 'the invoice price, discount or VAT', checking: 'where the price comes from (price list, customer price or discount rule)' },
    he: { topic: 'המחיר, ההנחה או המע״מ בחשבונית', checking: 'מאיפה מגיע המחיר (מחירון, מחיר ללקוח או כלל הנחה)' },
  },
  browser_extension: {
    en: { topic: 'installing the Priority browser extension', checking: 'the browser version, the extension version and any browser policy that blocks it' },
    he: { topic: 'התקנת התוסף של Priority לדפדפן', checking: 'גרסת הדפדפן, גרסת התוסף והגדרות הדפדפן שעלולות לחסום אותו' },
  },
  office_export: {
    en: { topic: 'exporting data from Priority to Excel', checking: 'the screen and amount of data, and the Office and Windows versions on the workstation' },
    he: { topic: 'ייצוא נתונים מ-Priority לאקסל', checking: 'המסך וכמות הנתונים, וגרסאות Office ו-Windows בעמדה' },
  },
}

const GENERIC_CHECKING: Record<ReplyLanguage, string> = { en: 'the details you sent', he: 'הפרטים ששלחתם' }

export function areaText(area: TaxonomyKey | null | undefined, lang: ReplyLanguage): Area | null {
  if (!area || area === 'other') return null
  return AREA_TEXT[area][lang]
}

/**
 * A technician-facing question, made fit to send: one question per line, internal asides dropped,
 * ending in a question mark or a full stop.
 */
export function toCustomerQuestion(q: string, lang: ReplyLanguage): string {
  let s = q
    .replace(/\s+/g, ' ')
    .replace(/^\s*(\d+[.)]|[-*•])\s*/, '')
    .replace(/\s*\((?:internal|פנימי)[^)]*\)/gi, '')
    .trim()
  if (!s) return s
  if (lang === 'en') s = s[0].toUpperCase() + s.slice(1)
  if (!/[?.!:)]$/.test(s)) s += '?'
  return s
}

// No \b: it does not see Hebrew letters as word characters.
const GREET = String.raw`(?:שלום|היי|הי|Hi|Hello|Hey|Dear|Good (?:morning|afternoon|evening))`
const GREETING_LINE = new RegExp(String.raw`^${GREET}(?:(?:\s+[^\s,!.?]+){0,3}\s*[,!]|\s*)$`, 'i')
const GREETING_PREFIX = new RegExp(String.raw`^${GREET}(?:\s+[^\s,!.?]+){0,2}\s*[,!]\s+`, 'i')
const SIGNED_OFF = /^(?:בברכה|תודה|בתודה|Best|Kind regards|Regards|Thanks|Thank you|Sincerely|Cheers)(?=[\s,!.]|$)/i

/** Personal greeting on Claude's (or any) ready draft: swaps its greeting, adds a sign-off when it has none. */
export function personalizeDraft(draft: string, lang: ReplyLanguage, name?: string): string {
  const body = draft.trim().split('\n')
  const first = body[0]?.trim() ?? ''
  if (GREETING_LINE.test(first)) body.shift()
  else if (GREETING_PREFIX.test(first)) {
    const rest = first.replace(GREETING_PREFIX, '')
    body[0] = lang === 'en' ? rest.charAt(0).toUpperCase() + rest.slice(1) : rest
  }
  while (body.length && !body[0].trim()) body.shift()
  const last = body.filter((l) => l.trim()).at(-1)?.trim() ?? ''
  return [greeting(lang, name), '', ...body, ...(SIGNED_OFF.test(last) ? [] : ['', SIGN_OFF[lang]])].join('\n')
}

/** "You should see: the box…": lower-case a sentence's first letter after a colon (not acronyms like "SMTP"). */
const afterColon = (text: string, lang: ReplyLanguage) => (lang === 'en' && /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text)

const numbered = (items: string[]) => items.map((s, i) => `${i + 1}. ${s}`)

function stepLines(steps: FixStep[], lang: ReplyLanguage): string[] {
  const see = lang === 'he' ? 'אמורים לראות:' : 'You should see:'
  return steps.flatMap((s, i) => [`${i + 1}. ${s.action.trim()}`, ...(s.expect?.trim() ? [`   ${see} ${afterColon(s.expect.trim(), lang)}`] : [])])
}

const PLACEHOLDER_STEP: Record<ReplyLanguage, string> = {
  en: '1. [Write the first step: where to click and what they should see]',
  he: '1. [כתבו את הצעד הראשון: איפה ללחוץ ומה אמורים לראות]',
}

/** Paragraphs joined by a blank line; empty ones dropped. */
function message(paragraphs: (string | string[] | null | undefined | false)[]): string {
  return paragraphs
    .map((p) => (Array.isArray(p) ? p.filter(Boolean).join('\n') : p || ''))
    .filter((p) => p.trim())
    .join('\n\n')
}

export function buildMessage(type: MessageType, lang: ReplyLanguage, facts: MessageFacts = {}): string {
  return lang === 'he' ? buildHebrew(type, facts) : buildEnglish(type, facts)
}

function common(lang: ReplyLanguage, f: MessageFacts) {
  return {
    hi: greeting(lang, f.name),
    topic: f.topic?.trim() || '',
    checking: f.checking?.trim() || GENERIC_CHECKING[lang],
    when: WHEN[lang][f.followUp ?? 'one_day'],
    questions: (f.questions ?? []).map((q) => toCustomerQuestion(q, lang)).filter(Boolean).slice(0, MAX_QUESTIONS),
    steps: (f.steps ?? []).filter((s) => s.action.trim()),
    summary: f.summary?.trim() || '',
    howToKnow: f.howToKnow?.trim() || '',
    close: [OFFER[lang], '', SIGN_OFF[lang]].join('\n'),
  }
}

function buildEnglish(type: MessageType, f: MessageFacts): string {
  const c = common('en', f)
  const about = c.topic ? ` about ${c.topic}` : ''
  switch (type) {
    case 'ack_questions':
      return message([
        c.hi,
        `Thank you for contacting us${about}. We're already looking into it.`,
        c.questions.length > 0 && [
          c.questions.length === 1 ? 'One detail will help us find the cause faster:' : 'A few details will help us find the cause faster:',
          ...numbered(c.questions),
        ],
        c.questions.length > 0
          ? `Once we have ${c.questions.length === 1 ? 'it' : 'these'}, we'll check ${c.checking} and get back to you ${c.when}.`
          : `We're checking ${c.checking} and will get back to you ${c.when}. If you have a screenshot of the message, please send it; it helps us a lot.`,
        c.close,
      ])
    case 'status_update':
      return message([
        c.hi,
        [`A quick update${about}: we're still working on it.`, `Right now we're checking ${c.checking}.`],
        `We'll update you ${c.when}, or sooner if we find the cause earlier. There's nothing you need to do in the meantime.`,
        c.close,
      ])
    case 'fix':
      return message([
        c.hi,
        [`Thank you for your patience${c.topic ? ` with ${c.topic}` : ''}. ${f.confident ? 'We found the cause.' : "We've found the most likely cause."}`, c.summary],
        ["Here's how to fix it:", ...(c.steps.length ? stepLines(c.steps, 'en') : [PLACEHOLDER_STEP.en])],
        c.howToKnow && `How to know it worked: ${afterColon(c.howToKnow, 'en')}`,
        `If it still doesn't work, just reply with a screenshot of the message you see, and we'll get back to you ${c.when}.`,
        c.close,
      ])
    case 'closing':
      return message([
        c.hi,
        [`Following up${about}: based on the steps we took, the issue should now be resolved.`, c.howToKnow && `To check: ${afterColon(c.howToKnow, 'en')}`],
        "Could you please confirm that everything works on your side? If we don't hear from you within 3 business days, we'll close this ticket. You can reply to this message at any time to reopen it.",
        "Thank you for working with us on this. I'm happy to help with anything else.",
        SIGN_OFF.en,
      ])
  }
}

function buildHebrew(type: MessageType, f: MessageFacts): string {
  const c = common('he', f)
  const about = c.topic ? ` בנושא ${c.topic}` : ''
  switch (type) {
    case 'ack_questions':
      return message([
        c.hi,
        `תודה על הפנייה${about}. אנחנו כבר בודקים את הנושא.`,
        c.questions.length > 0 && [
          c.questions.length === 1 ? 'כדי לאתר את הסיבה מהר יותר, נשמח לפרט אחד:' : 'כדי לאתר את הסיבה מהר יותר, נשמח לכמה פרטים:',
          ...numbered(c.questions),
        ],
        c.questions.length > 0
          ? `ברגע שנקבל ${c.questions.length === 1 ? 'אותו' : 'אותם'}, נבדוק את ${c.checking} ונחזור אליכם ${c.when}.`
          : `אנחנו בודקים את ${c.checking} ונחזור אליכם ${c.when}. אם יש לכם צילום מסך של ההודעה, נשמח שתשלחו אותו, זה יעזור לנו מאוד.`,
        c.close,
      ])
    case 'status_update':
      return message([
        c.hi,
        [`עדכון קצר${c.topic ? ` לגבי ${c.topic}` : ''}: אנחנו ממשיכים לטפל בנושא.`, `כרגע אנחנו בודקים את ${c.checking}.`],
        `נעדכן אתכם ${c.when}, ואם נמצא את הסיבה מוקדם יותר, נעדכן מיד. בינתיים אין צורך לעשות דבר מצדכם.`,
        c.close,
      ])
    case 'fix':
      return message([
        c.hi,
        [`תודה על הסבלנות${about}. ${f.confident ? 'מצאנו את הסיבה.' : 'איתרנו את הסיבה הסבירה ביותר.'}`, c.summary],
        ['כך פותרים את זה:', ...(c.steps.length ? stepLines(c.steps, 'he') : [PLACEHOLDER_STEP.he])],
        c.howToKnow && `כך תדעו שזה עבד: ${c.howToKnow}`,
        `אם זה עדיין לא עובד, אפשר פשוט להשיב להודעה הזו עם צילום מסך של ההודעה שמופיעה, ונחזור אליכם ${c.when}.`,
        c.close,
      ])
    case 'closing':
      return message([
        c.hi,
        [`בהמשך לפנייה${about}: לפי הפעולות שביצענו, הבעיה אמורה להיות פתורה כעת.`, c.howToKnow && `כדי לוודא: ${c.howToKnow}`],
        'נשמח אם תוכלו לאשר שהכול עובד אצלכם. אם לא נשמע מכם בתוך 3 ימי עבודה, נסגור את הפנייה, ותמיד אפשר להשיב להודעה הזו כדי לפתוח אותה מחדש.',
        'תודה על שיתוף הפעולה. אשמח לעזור בכל שאלה נוספת.',
        SIGN_OFF.he,
      ])
  }
}
