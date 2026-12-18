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
    'result attached screenshot ' +
    // Hebrew function words and ticket filler.
    'של את על לא גם זה זו זאת יש אין כל אבל או עם אני אנחנו אתם הוא היא הם הן מה כי אם רק כבר עוד אחרי ' +
    'לפני מאז היי הי שלום תודה רבה בבקשה דחוף מאוד ממש כמו כמה איך למה מתי איפה אצל אצלנו אצלם שלנו שלי ' +
    'שלהם אותו אותה אותם להם לנו לי לו לה בו בה בהם הזה הזאת האלה אלה אלו כן היה היו יהיה להיות עכשיו ' +
    'היום אתמול מחר הבוקר שבוע בשבוע שעבר חודש בחודש סוף שום דבר משהו מישהו כלום כולם פעם לפעמים ' +
    'קורה קרה עובד עובדים עבד עובדת שינינו שינוי צריך צריכים רוצה רוצים יכול יכולים אפשר מקבלים מקבל ' +
    'מופיע מופיעה מופיעים בעיה בעיות הודעה בכלל אז ואז כך כאן שם עדיין פתאום חלק לגבי בין תחת מעל ' +
    // Hebrew ticket-form filler: "can't manage to", expected/actual result, screenshot, checked, asks to know.
    'מצליח מצליחה מצליחים הצליח הצליחו תוצאה צפויה בפועל צילום מצורף מצורפים מסומנים מסומן מסומנת ' +
    'מבקש מבקשת מבקשים לדעת גורם למרות טוב תטפלו לטפל לבדוק בדקנו ניסינו'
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
// Section headings of a ticket template: not content.
const HEADINGS = new Set([
  'פרטי הקריאה', 'המשתמש הנבדק', 'תיאור התקלה', 'שחזור התקלה', 'שאלות לבדיקה', 'פרטי הפונה', 'פרטי הלקוח',
  'ticket details', 'description', 'steps to reproduce', 'contact details', 'questions',
])
// Starts only at a token boundary: unanchored, a long run of word characters backtracks quadratically.
const EMAIL = /(?<![\w.%+-])[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/
// Ticket and case numbers ("SCI00000001"): identifiers of the call, not of the problem.
const TICKET_ID = /^[a-z]{2,5}\d{5,}$/

/**
 * Splits a ticket form into the text worth searching and its focus (subject and fault description).
 * Header and contact lines (customer, ticket number, caller, name, email, phone) and template headings
 * are dropped; other "label: value" lines keep their value only. A free-text ticket passes through.
 */
export function parseTicket(ticket: string): { text: string; focus: string } {
  const kept: string[] = []
  const focus: string[] = []
  for (const line of ticket.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) {
      kept.push('')
      continue
    }
    if (HEADINGS.has(trimmed.toLowerCase())) continue
    if (EMAIL.test(trimmed) && words(trimmed).length <= 6) continue
    const m = trimmed.match(LABELED_LINE)
    const label = m?.[1].toLowerCase()
    if (m && label && DROP_LABELS.has(label)) continue
    if (m && label && FOCUS_LABELS.has(label)) {
      // "075, מנהל מערכת – עיצוב מתקדם": the fault code number is not a search term.
      const value = m[2].replace(/^\s*\d+\s*[,.\-–]\s*/, '')
      focus.push(value)
      kept.push(value)
      continue
    }
    kept.push(trimmed)
  }
  return { text: kept.join('\n'), focus: focus.join('\n') }
}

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
  const { text, focus } = parseTicket(joinHebrewAbbreviations(ticket))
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
  type Concept = { words: string[]; synonyms: string[]; score: number; importance: number }
  const concepts: Concept[] = []
  const taken = new Set<string>()
  const used = new Set<number>()
  // Phrase concepts first ("purchase order" before "order"), so a ticket word feeds one concept only.
  for (const group of [...SYNONYM_GROUPS].sort((a, b) => longest(b) - longest(a))) {
    const members = group.map((m) => words(m))
    const matched = members.flatMap((m) => matchWords(tokens, m, used))
    if (matched.length === 0) continue
    const found = [...new Set(matched.map((i) => tokens[i]))]
    found.forEach((w) => taken.add(w))
    const ticketForms = new Set(found.flatMap(wordForms))
    const synonyms = members.map((m) => m.join(' ')).filter((m) => !ticketForms.has(m) && !found.includes(m))
    const score = Math.max(0.5, ...found.map((w) => stats.get(w)?.score ?? 0)) + 0.5
    const importance = Math.max(W_WORD, ...found.map((w) => (identifiers.has(w) ? W_IDENTIFIER : W_WORD)))
    concepts.push({ words: found, synonyms, score, importance })
  }
  for (const [w, s] of stats) {
    if (taken.has(w)) continue
    concepts.push({ words: [w], synonyms: [], score: s.score, importance: identifiers.has(w) ? W_IDENTIFIER : W_WORD })
  }
  concepts.sort((a, b) => b.score - a.score)

  const terms: QueryTerm[] = []
  let group = 0
  for (const c of codes) terms.push({ text: words(c).join(' '), group: group++, weight: W_CODE, kind: 'code' })
  for (const p of phrases) terms.push({ text: words(p).join(' '), group: group++, weight: W_PHRASE, kind: 'phrase' })
  const kept = concepts.slice(0, Math.max(0, maxGroups - group))
  for (const c of kept) {
    const g = group++
    const seen = new Set<string>()
    const add = (text: string, weight: number, kind: TermKind) => {
      if (seen.has(text)) return
      seen.add(text)
      terms.push({ text, group: g, weight: round(weight), kind })
    }
    c.words.forEach((w) => add(w, c.importance, 'word'))
    c.words.forEach((w) => extraTerms(w).forEach((f) => add(f, c.importance * F_FORM, 'form')))
    c.synonyms.forEach((s) => add(s, c.importance * F_SYNONYM, 'synonym'))
  }

  return {
    codes,
    phrases,
    keywords: kept.flatMap((c) => c.words),
    terms,
    websearch: terms.map((t) => (t.text.includes(' ') ? `"${t.text}"` : t.text)).join(' '),
  }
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
