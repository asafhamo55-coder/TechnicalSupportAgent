import { extractErrorCodes } from './codes'
import { SYNONYM_GROUPS } from './synonyms'
import { extraTerms, joinHebrewAbbreviations, wordForms, words } from './terms'

/** One keyword-search term. Terms in the same group are one concept: a chunk scores its best member once. */
export type QueryTerm = { text: string; group: number; weight: number; kind: TermKind }

/** code/phrase: exact error code or quoted message; word: a ticket word; form: its prefix-stripped form; synonym. */
export type TermKind = 'code' | 'phrase' | 'word' | 'form' | 'synonym'

export type SearchQuery = {
  /** Exact error codes (SMTP, HRESULT, ORA-). */
  codes: string[]
  /** Quoted messages and names of two or more words, as written. */
  phrases: string[]
  /** The key words of the ticket, most telling first (no prefix forms, no synonyms). */
  keywords: string[]
  /** The keyword query: codes, phrases and key words with their prefix-stripped forms and synonyms. */
  terms: QueryTerm[]
  /** The same terms as one websearch string for the legacy `match_chunks_keyword` (which ORs them). */
  websearch: string
  /**
   * The terms of the specific concepts only (codes, phrases, and concepts that are not generic Priority/ticket
   * words): a result must match some of these, not only words like "screen", "interface", "error" or "user".
   */
  evidence: QueryTerm[]
}

const MAX_GROUPS = 24
const MAX_PHRASES = 4
const MAX_PHRASE_WORDS = 16

// Importance of a concept, and how much a member counts relative to the word as written.
const W_CODE = 3
const W_PHRASE = 2
const W_IDENTIFIER = 1.5
const W_WORD = 1
const F_FORM = 0.7
const F_SYNONYM = 0.6
// A concept named in the ticket's subject or fault line counts more than one from the steps or the footer.
const F_FOCUS = 1.5
// Generic words (screen, interface, data, error, user, customer, Priority, Web...) only reorder results: almost
// every article contains them, and on a large knowledge base their sum outweighed the one telling word.
const F_GENERIC = 0.3
// In the evidence query, a specific word outside the subject and fault line (when they name something specific).
const F_CONTEXT_EVIDENCE = 0.5

/**
 * Words that say little about which article answers a ticket: the product, its UI and the most common nouns of
 * any ticket. Bare forms; prefixed Hebrew forms ("בממשק", "למסך") are matched through `wordForms`. A concept
 * made only of these is generic; a dictionary phrase that contains them ("ממשק ה-Web", "כרטיס לקוח") is not.
 */
const GENERIC = new Set(
  (
    'priority erp system systems interface interfaces screen screens form forms data error errors message messages open ' +
    'stopped stop stops save saved saving ' +
    'user users customer customers client web windows window version versions install installed installs installing ' +
    'installation service services support partner partners consultant call calls setting settings file files access ' +
    'company companies online check details view solution behavior behaviour warning warnings request ' +
    'microsoft google workstation workstations pc computer tabula transfer admin administrator manager office ' +
    'פריוריטי פריורטי מערכת מערכות ממשק ממשקים מסך מסכים טופס טפסים נתונים נתון שגיאה שגיאות הודעה הודעות הודעת ' +
    'אזהרה משתמש משתמשים לקוח לקוחות גרסה גרסת גרסאות התקנה התקנת שירות תמיכה שותף קריאה קריאות תקלה תקלות ' +
    'הגדרה הגדרות קובץ קבצים חלון חלונות גישה חברה חברות עבודה פעולה עמדה עמדות תחנה תחנות מחשב מחשבים העברה מנהל מנהלת אופיס ' +
    'נעצר נעצרת נעצרים לעצור עוצר עצירה נשמר נשמרת נשמרים לשמור שמירה'
  ).split(/\s+/),
)

const STOPWORDS = new Set(
  (
    // English function words and ticket filler.
    'a an and are as at be been but by can cannot could did do does doing done for from had has have having he her ' +
    'here hi hello him his how i if in into is it its just me my no not now of on once only or other our out over ' +
    'please same she should so some such than thank thanks that the their them then there these they this those ' +
    'to too under until up us very was we were what when where which while who why will with would you your ' +
    'yes ok okay also all any again get got still since yesterday today tonight morning week weeks last month ' +
    'months ago asap urgent dear regards best team someone something anything nothing everything everyone ' +
    'seems seem looks look like see saw know think tried try trying works working work happen happens happened ' +
    'issue issues problem problems help need needs want suddenly every each few many much more most less one two ' +
    'three first new old use used using said says side ours fix fixed well properly correctly expected actual ' +
    'result attached screenshot request administrative description reported details checked already find advise ' +
    'cannot able unable example successfully feature own tested test accessible removed longer fail fails failed ' +
    'tries tried show shows shown meets meet both soon may might must currently moved transfer enable behalf ' +
    'after before run runs ran running another gets copied opening minutes minute seconds hours longer took takes ' +
    // Hebrew function words and ticket filler.
    'של את על לא גם זה זו זאת יש אין כל אבל או עם אני אנחנו אתם הוא היא הם הן מה כי אם רק כבר עוד אחרי ' +
    'לפני מאז היי הי שלום תודה רבה בבקשה דחוף מאוד ממש כמו כמה איך למה מתי איפה אצל אצלנו אצלם שלנו שלי ' +
    'שלהם אותו אותה אותם להם לנו לי לו לה בו בה בהם הזה הזאת האלה אלה אלו כן היה היו יהיה להיות עכשיו ' +
    'היום אתמול מחר הבוקר שבוע בשבוע שעבר חודש בחודש סוף שום דבר משהו מישהו כלום כולם פעם לפעמים ' +
    'קורה קרה עובד עובדים עבד עובדת שינינו שינוי צריך צריכים רוצה רוצים יכול יכולים אפשר מקבלים מקבל ' +
    'מופיע מופיעה מופיעים בעיה בעיות הודעה בכלל אז ואז כך כאן שם עדיין פתאום חלק לגבי בין תחת מעל ' +
    // Hebrew ticket-form filler: "can't manage to", expected/actual result, screenshot, checked, asks to know.
    'מצליח מצליחה מצליחים הצליח הצליחו תוצאה צפויה בפועל צילום מצורף מצורפים מסומנים מסומן מסומנת ' +
    'מבקש מבקשת מבקשים לדעת גורם למרות טוב תטפלו לטפל לבדוק בדקנו ניסינו ' +
    // "אי אפשר", "re-" (מחדש), "worked fine", "reproduced on a standard installation", status-line filler.
    'אי ניתן מחדש תקין תקינה תקינים שעבד שעבדה יעבוד לעבוד שוחזרה שוחזר שחזור סטנדרטית סטנדרטי לפי באמצעות ' +
    'לתוך תוך בסוף ולכן לכן נבדק נבדקת בדיקה הנושא נושא התיעוד שהעבירה יעזור נשלחה לפונה מצפה המעבר מעבר ' +
    // Steps-to-reproduce verbs and form words.
    'מאיזה איזה איזו בערך ניסו ניסה ניסתה בלבד אחד אחת רואה רואים רואות ראה אחר אחרת אחרים אחרות חדש חדשה חדשים חדשות הגדרנו שהגדרנו יותר פחות דקות דקה שניות שעה שעות חצי לקח לוקח לוקחת שנים מריצים מריץ יוצאת יוצא יוצאים ' +
    'להמשיך ממשיך ממשיכים בהקדם נא בדחיפות מתחילים נכנסים חוזרים פותחים מנסה מנסים קורית מתחברים נפתחים נפתחת פרטים הפרטים שלבי שלבים טכניים הטכניים'
  ).split(/\s+/),
)

// Words of the ticket's subject line and fault description lead the query.
const FOCUS_BONUS = 2

// "label: value" lines of a ticket form. Labels compared lower-case, abbreviations joined (דוא"ל -> דואל).
const LABELED_LINE = /^\s*([^:：\n]{1,30}?)\s*[:：]\s*(.*)$/
const FOCUS_LABELS = new Set(['נושא', 'subject', 'כותרת', 'title', 'קוד תקלה', 'תקלה', 'fault', 'fault code', 'problem'])
// Header and contact lines: who, when, which contract. Dropped, with their values.
const DROP_LABELS = new Set(
  [
    'לקוח', 'שם לקוח', 'מספר לקוח', 'מספר קריאה', 'קריאה', 'נפתחה', 'נפתח', 'תאריך', 'תאריך פתיחה', 'סוג שירות',
    'קוד פעולה', 'פונה', 'איש קשר', 'שם', 'שם מלא', 'דואל', 'אימייל', 'מייל', 'טלפון', 'נייד', 'פקס', 'מאת',
    'אל', 'נשלח', 'עותק', 'קבצים מצורפים', 'קובץ מצורף', 'customer', 'client', 'company', 'ticket', 'ticket number',
    'case', 'case number', 'opened', 'date', 'service type', 'contact', 'caller', 'name', 'email', 'e-mail',
    'phone', 'mobile', 'tel', 'fax', 'from', 'to', 'cc', 'sent', 'attachments', 'attachment',
  ].map((l) => l.toLowerCase()),
)
// Dropped for the search only (assist/facts reads these lines): the version is not a search word (versionHint
// ranks by it), the status is the call's history, the reporter and the administrative to-dos are not the problem.
const SEARCH_DROP_LABELS = new Set([
  'גרסה', 'גרסת', 'גרסה מותקנת', 'version', 'סטטוס', 'status', 'סוג קריאה', 'הדגמה', 'סרטון', 'demo', 'video',
  'reported by', 'service call', 'call type', 'service call number', 'administrative', 'אדמיניסטרטיבי',
])
// Section headings of a ticket template: not content.
const HEADINGS = new Set([
  'פרטי הקריאה', 'המשתמש הנבדק', 'תיאור התקלה', 'שחזור התקלה', 'שאלות לבדיקה', 'פרטי הפונה', 'פרטי הלקוח',
  'ticket details', 'description', 'steps to reproduce', 'contact details', 'questions',
])
// More headings, for the search only.
const SEARCH_HEADINGS = new Set([
  'תיאור', 'בקשה', 'request', 'issue description', 'error / behavior', 'error / behaviour', 'הודעת השגיאה',
  'what the partner has already checked', 'פרטים שחסרים וצריך לבקש מהלקוח',
])
const DESCRIPTION_HEADINGS = new Set(['תיאור התקלה', 'תיאור', 'description', 'issue description'])
// Starts only at a token boundary: unanchored, a long run of word characters backtracks quadratically.
const EMAIL = /(?<![\w.%+-])[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/
// Links and addresses inside a line: not words of the problem ("example.com", "support").
const LINK = /\bhttps?:\/\/\S+|\bwww\.\S+|(?<![\w.%+-])[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/g
// Ticket and case numbers ("SCI00000001"): identifiers of the call, not of the problem.
const TICKET_ID = /^[a-z]{2,5}\d{5,}$/

/**
 * Splits a ticket form into the text worth searching and its focus (subject and fault description).
 * Header and contact lines (customer, ticket number, caller, name, email, phone) and template headings
 * are dropped. A free-text ticket passes through.
 * With `search` (the keyword query): links, version/status/reporter lines and more template headings are
 * dropped too, a short "label: value" line keeps its value only, and without a subject or fault line the first
 * line under the description heading is the focus.
 */
export function parseTicket(ticket: string, opts: { search?: boolean } = {}): { text: string; focus: string } {
  const search = opts.search ?? false
  const kept: string[] = []
  const focus: string[] = []
  let described: string | null = null
  let afterDescription = false
  for (const line of ticket.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) {
      kept.push('')
      continue
    }
    const heading = search ? trimmed.toLowerCase().replace(/[:：]\s*$/, '') : trimmed.toLowerCase()
    if (HEADINGS.has(heading) || (search && SEARCH_HEADINGS.has(heading))) {
      afterDescription = DESCRIPTION_HEADINGS.has(heading)
      continue
    }
    if (afterDescription) {
      described ??= trimmed.replace(LINK, ' ')
      afterDescription = false
    }
    if (EMAIL.test(trimmed) && words(trimmed).length <= 6) continue
    const m = (search ? trimmed.replace(LINK, ' ') : trimmed).match(LABELED_LINE)
    const label = m?.[1].toLowerCase()
    if (m && label && (DROP_LABELS.has(label) || (search && SEARCH_DROP_LABELS.has(label)))) continue
    if (m && label && FOCUS_LABELS.has(label)) {
      // "075, מנהל מערכת – עיצוב מתקדם": the fault code number is not a search term.
      const value = m[2].replace(/^\s*\d+\s*[,.\-–]\s*/, '')
      focus.push(value)
      kept.push(value)
      continue
    }
    if (!search) {
      kept.push(trimmed)
      continue
    }
    // "סביבה: ...", "Environment: ...": the value only. A label with a number or several words may be content.
    const value = m && label && !/\d/.test(label) && label.split(/\s+/).length <= 2 ? m[2] : trimmed
    kept.push(value.replace(LINK, ' '))
  }
  if (search && focus.length === 0 && described) focus.push(described)
  return { text: kept.join('\n'), focus: focus.join('\n') }
}

const INNER_ABBREVIATION = /(?<![א-ת])(?![ובלהשמכ]+["״])[א-ת]{2,}["״][א-ת]{2,}(?![א-ת])/g
const NUMBER = /^\d+$/
const VERSION = /^\d+(?:\.\d+)+$/
// HTTP/API status codes are telling on their own ("406", "429"); other bare numbers are not.
const HTTP_STATUS = /^[45]\d\d$/

/**
 * Turns a raw ticket (long, Hebrew/English mixed, greetings, error messages, screen names) into a
 * keyword query: error codes, quoted messages, and the most telling words, each with its Hebrew
 * prefix-stripped forms and its Hebrew/English Priority synonyms.
 */
export function buildSearchQuery(ticket: string, opts: { maxGroups?: number } = {}): SearchQuery {
  const maxGroups = opts.maxGroups ?? MAX_GROUPS
  const parsed = parseTicket(joinHebrewAbbreviations(ticket), { search: true })
  // פק"עות, תנ"ע: an abbreviation with the quote inside the word is indexed as two fragments ("פק", "עות") that
  // match unrelated words; not searched. (A quote after prefix letters only, ב"הרשאות, opens a quotation.)
  const text = parsed.text.replace(INNER_ABBREVIATION, ' ')
  const focus = parsed.focus.replace(INNER_ABBREVIATION, ' ')
  const codes = extractErrorCodes(text)
  const phrases = quotedPhrases(text)

  const tokens = words(text)
  const codeWords = new Set(codes.flatMap((c) => words(c)))
  const phraseWords = new Set(phrases.flatMap((p) => words(p)))
  const focusWords = new Set(words(focus))
  const identifiers = new Set((text.match(/\b[A-Z][A-Z0-9_]{2,}\b/g) ?? []).flatMap((w) => words(w)))

  // Candidate words with a salience score: subject and fault words, telling, repeated and early words first.
  const stats = new Map<string, { score: number; first: number }>()
  tokens.forEach((t, i) => {
    if (!isKeyword(t) || codeWords.has(t)) return
    const s = stats.get(t)
    if (s) s.score += 0.25
    else stats.set(t, { score: salience(t, i, phraseWords, identifiers) + (focusWords.has(t) ? FOCUS_BONUS : 0), first: i })
  })

  // Concepts: a dictionary concept takes the ticket words it matched; every other word is its own concept.
  // words: ticket words searched on their own; phrases: dictionary phrases the ticket contains ("ממשק web"),
  // searched as phrases only, so "ממשק ה-Web" does not match every article that says "ממשק".
  type Concept = {
    words: string[]
    phrases: string[]
    synonyms: string[]
    score: number
    importance: number
    generic: boolean
    focus: boolean
  }
  const concepts: Concept[] = []
  const taken = new Set<string>()
  const used = new Set<number>()
  const inFocus = (ws: string[]) => ws.some((w) => focusWords.has(w))
  const focusForms = new Set([...focusWords].flatMap(wordForms))
  const phraseInFocus = (p: string) => words(p).every((w) => focusForms.has(w))
  // Phrase concepts first ("purchase order" before "order"), so a ticket word feeds one concept only.
  for (const group of [...SYNONYM_GROUPS].sort((a, b) => longest(b) - longest(a))) {
    const members = group.map((m) => words(m.replace(/^~/, '')))
    const searchable = group.map((m) => !m.startsWith('~'))
    const single: number[] = []
    const phraseAt: number[] = []
    const matchedPhrases: string[] = []
    // Ticket positions of a phrase member, of a searchable one-word member, of a match-only ("~") member.
    const hidden: number[] = []
    // Longest members first: "priority web extension" before "extension".
    const order = members.map((_, j) => j).sort((a, b) => members[b].length - members[a].length)
    order.forEach((j) => {
      const m = members[j]
      const at = matchWords(tokens, m, used)
      if (at.length === 0) return
      if (m.length > 1) {
        phraseAt.push(...at)
        matchedPhrases.push(m.join(' '))
      } else if (searchable[j]) single.push(...at)
      else hidden.push(...at)
    })
    if (single.length === 0 && phraseAt.length === 0 && hidden.length === 0) continue
    const hiddenWords = new Set(hidden.map((i) => tokens[i]))
    const found = [...new Set(single.map((i) => tokens[i]))].filter((w) => !hiddenWords.has(w))
    const all = [...new Set([...single, ...phraseAt, ...hidden].map((i) => tokens[i]))]
    all.forEach((w) => taken.add(w))
    const ticketForms = new Set(found.flatMap(wordForms))
    const synonyms = members
      .map((m) => m.join(' '))
      .filter((m, j) => searchable[j] && !ticketForms.has(m) && !found.includes(m) && !matchedPhrases.includes(m))
    const score = Math.max(0.5, ...all.map((w) => stats.get(w)?.score ?? 0)) + 0.5
    const importance = Math.max(W_WORD, ...all.map((w) => (identifiers.has(w) ? W_IDENTIFIER : W_WORD)))
    // "ממשק ה-Web" is one specific concept, although "ממשק" and "web" are generic words on their own.
    const generic = matchedPhrases.length === 0 && hidden.length === 0 && found.every(isGeneric)
    // A phrase is in focus when all its words are ("Priority" alone in the subject does not make "Priority Web" so).
    const focus = inFocus([...single, ...hidden].map((i) => tokens[i])) || matchedPhrases.some((p) => words(p).length > 0 && phraseInFocus(p))
    concepts.push({ words: found, phrases: matchedPhrases, synonyms, score, importance, generic, focus })
  }
  // Every other word is its own concept, with the ticket's other spellings of it ("החשבונות" and "חשבונות").
  const byStem = new Map<string, string[]>()
  for (const w of stats.keys()) {
    if (taken.has(w)) continue
    const stem = extraTerms(w).find((f) => stats.has(f) && !taken.has(f)) ?? w
    byStem.set(stem, [...(byStem.get(stem) ?? []), w])
  }
  for (const ws of byStem.values()) {
    const importance = Math.max(...ws.map((w) => (identifiers.has(w) ? W_IDENTIFIER : W_WORD)))
    const score = Math.max(...ws.map((w) => stats.get(w)!.score))
    concepts.push({ words: ws, phrases: [], synonyms: [], score, importance, generic: ws.every(isGeneric), focus: inFocus(ws) })
  }
  // Generic concepts last: when the query is capped, the telling words are kept.
  concepts.sort((a, b) => Number(a.generic) - Number(b.generic) || b.score - a.score)

  const terms: QueryTerm[] = []
  const evidence: QueryTerm[] = []
  let group = 0
  for (const c of codes) terms.push({ text: words(c).join(' '), group: group++, weight: W_CODE, kind: 'code' })
  for (const p of phrases) terms.push({ text: words(p).join(' '), group: group++, weight: W_PHRASE, kind: 'phrase' })
  evidence.push(...terms)
  const quoted = new Set(phrases.map((p) => words(p).join(' ')))
  const kept = concepts.slice(0, Math.max(0, maxGroups - group))
  // Evidence comes first from the subject and fault line: when they name something specific, the other specific
  // words of the ticket (steps, environment, who reported it) count for half.
  const focused = kept.some((c) => c.focus && !c.generic)
  for (const c of kept) {
    const g = group++
    const seen = new Set<string>()
    const weight = c.importance * (c.focus ? F_FOCUS : 1) * (c.generic ? F_GENERIC : 1)
    const evidenceFactor = c.generic ? 0 : focused && !c.focus ? F_CONTEXT_EVIDENCE : 1
    const add = (text: string, factor: number, kind: TermKind) => {
      if (seen.has(text)) return
      seen.add(text)
      const term = { text, group: g, weight: round(weight * factor), kind }
      terms.push(term)
      if (evidenceFactor > 0) evidence.push({ ...term, weight: round(weight * factor * evidenceFactor) })
    }
    // A quoted phrase is already its own concept: its dictionary entry adds the translations only.
    c.phrases.filter((p) => !quoted.has(p)).forEach((p) => add(p, 1, 'word'))
    c.words.forEach((w) => add(w, 1, 'word'))
    c.words.forEach((w) => extraTerms(w).forEach((f) => add(f, F_FORM, 'form')))
    c.synonyms.forEach((s) => add(s, F_SYNONYM, 'synonym'))
  }

  return {
    codes,
    phrases,
    keywords: kept.flatMap((c) => [...c.phrases, ...c.words]),
    terms,
    websearch: terms.map((t) => (t.text.includes(' ') ? `"${t.text}"` : t.text)).join(' '),
    evidence,
  }
}

/** A generic word, as written or without its Hebrew prefixes. */
function isGeneric(word: string): boolean {
  return wordForms(word).some((f) => GENERIC.has(f))
}

function isKeyword(t: string): boolean {
  if (t.length < 2 || STOPWORDS.has(t)) return false
  if (VERSION.test(t)) return false
  if (NUMBER.test(t)) return HTTP_STATUS.test(t)
  if (TICKET_ID.test(t)) return false
  // A stopword glued to Hebrew prefixes ("ושלום", "שאין", "לכל") is still a stopword.
  for (let k = 1; k <= 2 && t.length - k >= 2; k++) {
    if (/^[ובלהשמכ]+$/.test(t.slice(0, k)) && STOPWORDS.has(t.slice(k))) return false
  }
  return true
}

function salience(t: string, index: number, phraseWords: Set<string>, identifiers: Set<string>): number {
  let s = 1 + Math.min(t.length, 8) / 16
  if (phraseWords.has(t)) s += 1
  if (identifiers.has(t)) s += 1
  if (/\d/.test(t) && /\p{L}/u.test(t)) s += 0.5
  if (index < 40) s += 0.2
  return s
}

/**
 * Positions of ticket words matching a (possibly multi-word) member, where the first word may carry a
 * Hebrew prefix. Positions in `used` are skipped; matched positions are added to it.
 */
function matchWords(tokens: string[], member: string[], used: Set<number>): number[] {
  if (member.length === 0) return []
  const out: number[] = []
  for (let i = 0; i + member.length <= tokens.length; i++) {
    const span = member.map((_, j) => i + j)
    if (span.some((p) => used.has(p))) continue
    if (span.every((p, j) => (j === 0 ? wordForms(tokens[p]).includes(member[j]) : tokens[p] === member[j]))) {
      span.forEach((p) => used.add(p))
      out.push(...span)
    }
  }
  return out
}

function longest(group: readonly string[]): number {
  return Math.max(...group.map((m) => m.split(' ').length))
}

/**
 * Text between quotes, two or more words: usually the exact error message or a report/form name.
 * Hebrew abbreviations (דו"ח) are already joined, so a quote here is a real quote.
 */
function quotedPhrases(text: string): string[] {
  const out: string[] = []
  // The opening quote may follow a Hebrew prefix: ו"עיצוב מערכת", ב"הרשאות מערכת למשתמש".
  for (const m of text.matchAll(/(?<![\p{L}\p{N}])[ובלהשמכ]{0,3}["“”„״]([^"“”„״\n]{3,300}?)["“”״](?![\p{L}\p{N}])/gu)) {
    const n = words(m[1]).length
    if (n >= 2 && n <= MAX_PHRASE_WORDS) out.push(m[1].trim())
  }
  return [...new Set(out)].slice(0, MAX_PHRASES)
}

function round(n: number): number {
  return Math.round(n * 100) / 100
}
