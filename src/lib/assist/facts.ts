import { extractErrorCodes } from '@/lib/knowledge/codes'
import type { FAILURE_SHAPES } from './analysis-schema'
import { parseTicket } from '@/lib/knowledge/query'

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
  /** Quoted names that are not messages: screens, privileges, fields, reports ("הרשאות מערכת למשתמש"). */
  names: string[]
  codes: string[]
  /** "40 of 900 lines": only part of the data fails. */
  partial: { failed: number; total: number } | null
  /** What the error is about when it is described, not quoted ("error mentions transaction date"). */
  errorHint: string | null
  /** How it fails; decides the reproduce plan (research: "Failure shape decides the reproduce plan"). */
  shape: FailureShape
  /** The ticket's own words for since when it fails / when it last worked ("מאז הבוקר", "last month"). */
  since: string | null
  /** What the customer or partner says they already checked or tried, one item per line. */
  alreadyChecked: string[]
  /** Comparisons the ticket already made, so the panel does not ask for them again. */
  covered: CoveredTopic[]
  /** Administrative requests (move the call, enable an account): to-dos, not part of the diagnosis. */
  adminTasks: string[]
  /** Questions the ticket itself lists as still needed from the customer ("פרטים שחסרים", "missing details"). */
  missingInfo: string[]
  /** Reproduce steps written in the ticket ("שחזור התקלה", "steps to reproduce", "שלבי המקרו"). */
  ticketSteps: string[]
  /** The ticket's "actual result" line, when given. */
  actualResult: string | null
  /** The ticket's "expected result" line, when given. */
  expectedResult: string | null
  /** What was already sent or done ("סטטוס: נשלחה לפונה הודעה …"). */
  statusNote: string | null
  /** The ticket says it reproduces on a standard install: likely product behaviour, escalate to Priority. */
  reproducedOnStandard: boolean
}

export type CoveredTopic = 'otherBrowser' | 'otherUser' | 'otherMachine' | 'plugin' | 'otherClient'

// Priority versions are two-digit majors (18.x–29.x); SMTP codes like 5.7.3 never match.
const VERSION = /(?<![\d.])((?:1[89]|2\d)\.\d)(?![\d.])/
const CLOUD = /\bcloud\b|בענן|\bענן\b/i
const ONPREM = /on-?prem|התקנה מקומית|שרת מקומי|\bמקומי\b/i
const WEB = /\bweb\b(?! extension)|דפדפן|\bbrowser\b/i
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
// Something new that cannot be installed: not a regression, so no "what changed" plan.
const INSTALL_FAILURE =
  /\b(?:fails?|failed|failing) to install\b|\b(?:cannot|can'?t|unable to|could not|couldn'?t|won'?t) (?:be )?install(?:ed)?\b|\binstall(?:ation|er)? (?:fails|failed|error)\b|לא מצליח(?:ים|ה)? להתקין|ההתקנה נכשלת|ההתקנה נכשלה|לא ניתן להתקין|נכשל(?:ת|ה)? בהתקנה/i
// The Priority client itself crashes: its own plan (faulting module, Office/Windows versions, event log).
const CRASH =
  /\bhas stopped working\b|\bstopped responding\b|\bnot responding\b|\bcrash(?:es|ed|ing)?\b|\bappcrash\b|\bfaulting module\b|קורס|קרס|קריסה|קריסת|נסגר(?:ת)? (?:לבד|מעצמו|מעצמה|פתאום)|נופל(?:ת)? ונסגר/i
// Works in one client (Windows) and not in the other (Web): compare the two side by side.
const PARITY =
  /(?:עבד|עובד|עבדו|עובדת)\S*\s+(?:תקין\s+)?ב?ממשק ה?(?:חלונאי|windows|חלונות)|המעבר ל?ממשק ה-?(?:web|וובי|ווב)|\bworks? (?:fine |ok )?in (?:the )?windows(?: client| interface)?,? (?:but|and) not in (?:the )?web\b|\b(?:after|since) (?:moving|switching|migrating) to (?:the )?web(?: interface| client)?\b|\bworked in (?:the )?windows (?:client|interface)\b/i
const STOPPED = /\b(used to work|worked (fine |well )?(last|until|before|yesterday)|stopped|started failing|no longer|suddenly|used to be|since (the )?(upgrade|update))\b|הפסיק|זה עבד|כבר לא|פתאום|מאז/i
const SINCE: RegExp[] = [
  /\bsince ((?:yesterday|this morning|today|last (?:night|week|month|year)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|the (?:upgrade|update)))\b/i,
  /\b(?:started failing|stopped|failing|broke)\s+((?:yesterday|this morning|today|tonight|last (?:night|week|month)))\b/i,
  /\b((?:yesterday|this morning|today|tonight|last (?:night|week|month)))\b/i,
  /(מאז (?:הבוקר|אתמול|הלילה|השדרוג|העדכון|שבוע שעבר|החודש שעבר|יום \S+))/,
  /(בחודש שעבר|בשבוע שעבר|אתמול|הבוקר|הלילה)(?= זה עבד| עבד)/,
]
const QUOTED = /["“”„]([^"“”„\n]{4,160})["“”„]/g
// A quote mark between Hebrew letters, before the last letter of a word, is a gershayim (דוא"ל, בע"מ).
const GERSHAYIM = /(?<=[\u05D0-\u05EA])"(?=[\u05D0-\u05EA](?![\u05D0-\u05EA]))/g
// Just before the quote: a word naming what the quote is (a screen, a privilege, a field…).
const NAME_CUE = /(?:מסך|מסכים|הרשא\S*|שדה|שדות|לשונית|כפתור|דוח|דו״ח|תפריט|קבוצ\S*|אפשרות|תיבת|פרוצדורה|\bscreen|\bform|\bfields?|\btab|\bbutton|\breport|\bmenu|\boption|\bprivileges?|\bgroup|\bcolumn|\bprocedure|\bcalled|\bnamed)\s*[הלבו]?$/i
// Shortly before the quote: words that introduce a message.
const MESSAGE_CUE = /(?:הודע|שגיא|מקבל|קיבל|מופיע|קופצ|קופץ|כתוב|אזהר|נכתב|\berror|\bmessage|\bwarning|\bsays|\bsaying|\bshows?|\bgets?|\bgot|\breturns?|\bpops? up|\breads|\balert)[^.!?\n]{0,25}$/i
// A quote that reads like a message on its own: an error word, a negation, or a code.
const MESSAGE_LIKE = /\b(error|failed|fail|cannot|can'?t|not|no|invalid|denied|unable|too many|expired|missing|exception|unsuccessful|stopped working|not responding|crash(?:ed)?)\b|(?:^|\s)(לא|אין|נכשל\S*|שגוי\S*|שגיאה|חסר\S*)(?=\s|$)|\d{3}/i

/** Splits quoted text into error messages and names, by what introduces it and what it looks like. */
function quotes(text: string): { messages: string[]; names: string[] } {
  const scan = text.replace(GERSHAYIM, '״')
  const messages = new Set<string>()
  const names = new Set<string>()
  for (const m of scan.matchAll(QUOTED)) {
    const start = m.index + 1
    const quoted = text.slice(start, start + m[1].length).trim()
    const lines = scan.slice(0, m.index).split('\n')
    const before = (lines.pop() ?? '').slice(-40)
    // A quote alone on its line belongs to the line above when that line announces it ("מופיעה הודעה:").
    const above = before.trim() ? '' : ([...lines].reverse().find((l) => l.trim()) ?? '')
    const announced = above.trim().endsWith(':') && MESSAGE_CUE.test(above.trim().replace(/:$/, '').slice(-40))
    if (NAME_CUE.test(before)) names.add(quoted)
    else if (announced || MESSAGE_CUE.test(before) || MESSAGE_LIKE.test(quoted)) messages.add(quoted)
    else names.add(quoted)
  }
  return { messages: [...messages], names: [...names] }
}

/** What can be read straight from the ticket text, to pre-fill the form and make reproduce steps specific. */
export function extractTicketFacts(ticket: string): TicketFacts {
  // Contact and bookkeeping header lines (name, email, phone, ticket number) say nothing about the problem.
  const text = parseTicket(ticket).text
  const quoted = quotes(text)
  const names = quoted.names
  const all = [...new Set([...quoted.messages, ...proseMessages(text)])]
  // "X" in the subject and "X – more text" in the body: keep the longer one.
  const messages = all.filter((m) => !all.some((o) => o !== m && o.includes(m)))
  // Sections are read from the raw ticket: parseTicket drops template headings like "שחזור התקלה".
  const alreadyChecked = checkedItems(ticket)
  const adminTasks = adminItems(text)
  const missingInfo = sectionItems(ticket, MISSING_HEADING)
  const ticketSteps = sectionItems(ticket, STEPS_HEADING)
  // Shape, scope and timing come from the ticket's own narrative: not from a quoted message's wording
  // ("the extension no longer meets…" is not "it no longer works"), and not from the questions it plans
  // to ask ("does it happen for one user only?" does not say it does).
  const narrative = [...messages, ...missingInfo].reduce((t, m) => t.split(m).join(' '), text)
    .split('\n')
    .filter((l) => !l.trim().endsWith('?'))
    .join('\n')
  // The narrowest scope wins: "only one user" beats a generic "users".
  const scope = ONE.test(narrative) ? 'one' : SOME.test(narrative) ? 'some' : ALL.test(narrative) ? 'all' : null
  const afterUpgrade = UPGRADE.test(narrative)
  const partial = partialOf(text)
  const since = SINCE.map((re) => narrative.match(re)?.[1]?.trim()).find(Boolean) ?? null
  return {
    version: text.match(VERSION)?.[1] ?? null,
    deployment: CLOUD.test(text) ? 'cloud' : ONPREM.test(text) ? 'onprem' : null,
    interface: WINDOWS.test(text) ? 'windows' : WEB.test(text) ? 'web' : null,
    scope,
    afterUpgrade,
    documents: DOCUMENTS.filter(([, re]) => re.test(text)).map(([k]) => k),
    messages,
    names,
    codes: extractErrorCodes(text),
    partial,
    errorHint: ERROR_HINT.map((re) => text.match(re)?.[1]?.trim()).find(Boolean) ?? null,
    shape: shapeOf(narrative, { partial, scope, afterUpgrade, since }),
    since,
    alreadyChecked,
    covered: coveredTopics(narrative, alreadyChecked),
    adminTasks,
    missingInfo,
    ticketSteps,
    actualResult: ticket.match(ACTUAL)?.[1]?.trim() ?? null,
    expectedResult: ticket.match(EXPECTED)?.[1]?.trim() ?? null,
    statusNote: ticket.match(STATUS)?.[1]?.trim() ?? null,
    reproducedOnStandard: STANDARD.test(narrative),
  }
}

// --- sections the ticket writes for us: missing details, its own reproduce steps ---

const MISSING_HEADING =
  /^\s*(?:פרטים (?:ש)?חסרים.*|מידע (?:ש)?חסר.*|מה חסר.*|(?:צריך |יש )?לבקש מהלקוח.*|שאלות (?:ללקוח|לבדיקה)|missing (?:details|information|info).*|(?:what we )?need from (?:the )?customer.*|(?:questions )?to ask the customer.*|questions for the customer.*|questions to check)\s*:?\s*$/i
const STEPS_HEADING =
  /^\s*(?:שלבי (?:ה)?(?:מקרו|שחזור|תקלה|פעולה).*|שחזור (?:ה)?תקלה|צעדים לשחזור.*|איך לשחזר.*|steps to reproduce|reproduction steps|repro steps|how to reproduce.*|macro steps)\s*:?\s*$/i
const ACTUAL = /^\s*(?:תוצאה בפועל|actual result|actual behaviou?r)\s*:\s*(.+)$/im
const EXPECTED = /^\s*(?:תוצאה צפויה|expected result|expected behaviou?r)\s*:\s*(.+)$/im
const STATUS = /^\s*(?:סטטוס|status)\s*:\s*(.{8,})$/im
const STANDARD =
  /שוחזר\S*\s+(?:גם\s+)?ב(?:התקנה|סביבה|חברה)\s+(?:סטנדרטית|נקייה|הדגמה)|(?:התקנה|סביבה) סטנדרטית|\breproduced on (?:a )?(?:standard|clean|vanilla|demo)\b|\b(?:standard|clean|vanilla) (?:install(?:ation)?|environment|demo company)\b/i

/** The lines under a heading, up to the next heading or "Label: value" line; list markers removed. */
function sectionItems(ticket: string, heading: RegExp): string[] {
  const lines = ticket.split('\n')
  const items: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!heading.test(lines[i])) continue
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j].trim()
      if (!line) continue
      if (SECTION_END(line) && !/^\s*(?:[-•*]|\d+[.)])/.test(lines[j])) break
      items.push(line.replace(/^[-•*\d.)\s]+/, ''))
    }
  }
  return [...new Set(items)].filter((s) => s.length > 3)
}

// --- error/warning text written as prose ---

// "The warning says the extension …", "shows an error: …", "מופיעה ההודעה …". Quoted text is handled by quotes().
const PROSE_MESSAGE: RegExp[] = [
  /\b(?:warning|error|message|alert|popup|pop-up)\s+(?:says|said|reads|states)(?:\s+that)?\s*:?\s*(?!\s*["“”„״])([^\s.:"“”„״][^.\n]{7,199})/gi,
  /\b(?:shows|displays|gets|got|returns|gives)\s+(?:a|an|the|this)\s+(?:warning|error|message)\s*:\s*(?!\s*["“”„״])([^\s.:"“”„״][^.\n]{7,199})/gi,
  /(?:מופיעה|מתקבלת|קופצת|יוצאת|מקבלים|מקבל|מקבלת)\s+(?:ה)?הודעה(?:\s+(?:ש|כי))?\s*:?\s*(?!\s*["“”„״])([^\s.:"“”„״][^.\n]{7,199})/g,
  /(?:^|\n)\s*(?:השגיאה|ההודעה|הודעת השגיאה|הודעה|שגיאה|error message|warning|error)\s*:\s*(?!\s*["“”„״])([^\s.:"“”„״][^.\n]{7,199})/gi,
]
// A section heading for the error, e.g. "Error / behavior", "הודעת שגיאה".
const ERROR_HEADING = /^\s*(?:error(?:\s*\/\s*behaviou?r)?|error message|behaviou?r|warning|what happens|השגיאה|הודעת (?:ה)?שגיאה|התנהגות|מה קורה)\s*:?\s*$/i

function proseMessages(text: string): string[] {
  // "מופיעה הודעה של Windows:" announces the next line; it is not the message itself.
  const found = PROSE_MESSAGE.flatMap((re) => [...text.matchAll(re)].map((m) => m[1].trim())).filter((x) => !x.endsWith(':'))
  if (found.length > 0) return found
  // Under an "Error" heading with no "says …" sentence: its first sentence is the behaviour.
  const lines = text.split('\n')
  const i = lines.findIndex((l) => ERROR_HEADING.test(l))
  if (i < 0) return []
  // Skip a line that only announces the message ("…:"); a quoted message is read by quotes().
  const first = lines.slice(i + 1).find((l) => l.trim() && !l.trim().endsWith(':'))
  if (!first || /^\s*["“”„״]/.test(first)) return []
  return [first.trim().split(/(?<=[.!?])\s/)[0].replace(/[.!?]$/, '')]
}

// --- "already checked" sections ---

/** Lines split into sentences (linear, unlike a `[^.]*keyword` scan, which backtracks on long text). */
function sentences(text: string): string[] {
  return text
    .split('\n')
    .flatMap((l) => l.split(/(?<=[.!?])\s+/))
    .map((x) => x.trim())
    .filter(Boolean)
}

const CHECKED_HEADING =
  /^\s*(?:what .{0,40}(?:already|has|have) (?:checked|tried|tested|done)|(?:already|previously) (?:checked|tried|tested)|checks? (?:done|performed|so far)|troubleshooting(?: done| so far)?|steps (?:taken|tried)|מה (?:כבר )?(?:נבדק|בדקנו|בדקו|ניסינו)|כבר (?:בדקנו|ניסינו|נבדק)|בדיקות שבוצעו|מה בוצע)\s*:?\s*$/i
const INLINE_CHECKED = /\b(?:already (?:tried|checked|tested)|we (?:tried|tested|checked))\b|כבר (?:ניסינו|בדקנו)|ניסינו כבר/i
// A heading-like line ends a section: short, no sentence punctuation; or a "Label: value" line.
const SECTION_END = (line: string) =>
  /^\s*[^:.!?\n]{1,40}\s*:\s*\S/.test(line) || (line.trim().split(/\s+/).length <= 5 && !/[.!?,]\s*$/.test(line.trim()))

function checkedItems(text: string): string[] {
  const lines = text.split('\n')
  const items: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!CHECKED_HEADING.test(lines[i])) continue
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j].trim()
      if (!line) continue
      if (SECTION_END(line)) break
      items.push(line.replace(/^[-•*\d.)\s]+/, ''))
    }
  }
  for (const sentence of sentences(text)) if (INLINE_CHECKED.test(sentence) && !CHECKED_HEADING.test(sentence)) items.push(sentence)
  return [...new Set(items)].filter((s) => s.length > 3)
}

const BROWSERS: [string, RegExp][] = [
  ['edge', /\bedge\b|אדג/i],
  ['chrome', /\bchrome\b|כרום/i],
  ['firefox', /\bfirefox\b|פיירפוקס/i],
  ['safari', /\bsafari\b|ספארי/i],
]
const OTHER_USER = /\b(?:another|other|different|second) users?\b|\btested with\b.{0,40}\buser\b|משתמש(?:ים)? אחר(?:ים)?/i
const OTHER_MACHINE = /\b(?:another|other|different|own|second) (?:workstation|computer|machine|laptop|pc)\b|\bworkstation\b|מחשב אחר|עמדה אחרת|במחשב (?:של|אחר)/i
const PLUGIN_OK = /\bplug-?in\b[^.\n]{0,40}\b(?:installs?|installed|works)\b|(?:פלאגין|plug-?in)[^.\n]{0,30}(?:מותקן|הותקן|עובד)/i

function coveredTopics(text: string, checked: string[]): CoveredTopic[] {
  const c = checked.join('\n')
  const out: CoveredTopic[] = []
  if (BROWSERS.filter(([, re]) => re.test(text)).length >= 2 || /browser|דפדפן/i.test(c)) out.push('otherBrowser')
  if (OTHER_USER.test(text) || /\buser\b|משתמש/i.test(c)) out.push('otherUser')
  if (PARITY.test(text)) out.push('otherClient')
  if (OTHER_MACHINE.test(text) || /workstation|computer|machine|laptop|\bpc\b|מחשב|עמדה/i.test(c)) out.push('otherMachine')
  if (PLUGIN_OK.test(text)) out.push('plugin')
  return out
}

// --- administrative requests ---

const ADMIN_LINE = /^\s*(?:[-•*]\s*)?(?:administrative|admin|אדמיניסטרטיבי|מנהלי|בקשה מנהלית)\s*:\s*(.+)$/gim
const ADMIN_SENTENCE =
  /\b(?:transfer|move) (?:the |this )?(?:service )?call\b|\benable (?:the )?(?:account|user)\b.*\bto open (?:service )?calls\b|להעביר את הקריאה|העברת הקריאה|לאפשר ל\S+ לפתוח קריאות|הרשאה לפתוח קריאות|הרשאות? בפורטל/i

function adminItems(text: string): string[] {
  const items = [...text.matchAll(ADMIN_LINE)].map((m) => m[1].trim())
  for (const sentence of sentences(text)) {
    if (!ADMIN_SENTENCE.test(sentence)) continue
    const s = sentence.replace(/^\s*(?:administrative|admin|אדמיניסטרטיבי)\s*:\s*/i, '').trim()
    if (!items.includes(s)) items.push(s)
  }
  // A sentence cut at an abbreviation ("S.R.L.") is a prefix of the full line: keep the longer one.
  return [...new Set(items)].filter((a, _, all) => !all.some((b) => b !== a && b.startsWith(a)))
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
  if (INSTALL_FAILURE.test(text)) return 'install_failure'
  if (CRASH.test(text)) return 'client_crash'
  if (PARITY.test(text)) return 'client_parity'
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
