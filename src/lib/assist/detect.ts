import type { TaxonomyKey } from '@/lib/ai/schemas'
import type { Classification } from './analysis-schema'

/**
 * Instant, rule-based area classification while the technician types (no AI): the fallback and skeleton
 * for the live analysis (spec §14).
 *
 * Evidence-weighted: an exact error code or message outweighs a system object name (TTS, MAILSERVERS,
 * Word template, a form load), which outweighs a domain noun (mail, privileges), which outweighs a
 * generic word (report, upgrade). Signals run in order and each match is masked, so a compound phrase
 * ("interface report", "web interface", "התקנה מקומית") suppresses the single tokens inside it.
 * Hebrew patterns avoid \b, which does not work for Hebrew letters in JS regex.
 */
type Signal = { area: TaxonomyKey | null; weight: number; re: RegExp }

const CODE = 4
const OBJECT = 3
const DOMAIN = 2
const GENERIC = 1

const s = (area: TaxonomyKey | null, weight: number, re: RegExp): Signal => ({ area, weight, re })

// Compound phrases first: environment descriptors (area null, weight 0) and phrases that contain another
// area's word without being about that area.
const COMPOUNDS: Signal[] = [
  s(null, 0, /\bwindows (client|interface)\b|ממשק (windows|חלונות)/gi),
  s(null, 0, /\bon-?prem(ise|ises)?\b|התקנה מקומית|שרת מקומי/gi),
  s('web_interface', GENERIC, /\bweb interface\b|\bpriority web\b|ממשק (ה-?)?web/gi),
  s('interfaces', OBJECT, /\b(interface|error|load(ing)?|import)\s+(error\s+)?reports?\b|דו"?ח(ות)?\s+(ה)?(שגיאות|טעינה|הטעינה|ממשק)(\s+ה?טעינה)?/gi),
  s('api', OBJECT, /\brest ?api\b|\bapi user\b|ממשק api/gi),
  s('email', OBJECT, /\boutlook (plugin|add-?in)\b/gi),
  s('payments', OBJECT, /\bbank (file|interface)\b|קובץ בנק/gi),
  // The Israel Tax Authority link is called an authorisation; it is not a Privileges problem.
  s('tax_authority', OBJECT, /(ה)?הרשא(ה|ות)\s+(חוברה|חוברו|לרשות המסים|מול רשות המסים)/g),
  s('privileges', OBJECT, /\bcop(y|ied)\b[^.]{0,40}\bprivileges?\b|העתק\S*\s+הרשאות/gi),
  s('performance', OBJECT, /\bheavy query\b|\bmaxreptime\b/gi),
]

const CODES: Signal[] = [
  s('email', CODE, /\b[245]\d\d[ -][245]\.\d{1,3}\.\d{1,3}(?!\d|\.\d)|(?<![\d.])[45]\.\d{1,3}\.\d{1,3}(?!\d|\.\d)/g),
  s('email', CODE, /\bauthentication unsuccessful\b|\bsend test message\b/gi),
  s('licensing', CODE, /\btoo many concurrent users\b|\blicen[cs]e expired\b/gi),
  s('database', CODE, /\bora-\d+|\b80040e\w+/gi),
  s('api', CODE, /\b(http\s*)?(401|403|429)\b/gi),
  s('privileges', CODE, /\baccess denied\b|\bnot authori[sz]ed\b|אין (לך |לו |לה )?הרשאה/gi),
  s('interfaces', CODE, /\bstack_err\b|\berrmsgs\b/gi),
]

const OBJECTS: Signal[] = [
  s('email', OBJECT, /\bmailservers\b|\bmailcrm\b|\bmailmsg\b|\bmail options\b/gi),
  s('email', OBJECT, /\bsmtp\b|\boutlook\b|\boffice ?365\b|\bo365\b|\bgmail\b|\bexchange\b|אאוטלוק/gi),
  s('tts', OBJECT, /\btts\b|\btabula task scheduler\b/gi),
  s('tts', OBJECT, /\bscheduled (task|job)s?\b|משימות (ה)?מתוזמנות|משימה מתוזמנת/gi),
  s('printing', OBJECT, /\bword templates?\b|\bwinhtml\b|\.docx?\b|תבנית (ה)?וורד|תבנית word/gi),
  s('printing', OBJECT, /\bhtml (document|printout)s?\b|מסמך html/gi),
  s('interfaces', OBJECT, /\binterfaces?\b|\bform load\b|\bload(ing)? (file|journal)\b|ממשק|קליטת קובץ/gi),
  s('installation', OBJECT, /\btabula\.ini\b|\bapplication server\b|\biis\b|\bssl certificate\b|שרת (ה)?אפליקציה/gi),
  s('database', OBJECT, /\bsql server\b|\bbulk load\b/gi),
  s('upgrades', OBJECT, /\bcumulative update\b|\bcu\b|\bbin\b|\bupgrade (failed|error)\b|השדרוג נכשל/gi),
  s('api', OBJECT, /\bodata\b|\bwebhooks?\b|\bpat\b|\baccess token\b/gi),
  s('tax_authority', OBJECT, /\ballocation numbers?\b|מספר(י)? (ה)?הקצאה/gi),
  s('tax_authority', OBJECT, /\btax authority\b|\be-?invoic\w*|רשות המי?סים|חשבונית ישראל/gi),
  s('mobile', OBJECT, /\bapp generator\b|\bapk\b|יישומון/gi),
]

const DOMAINS: Signal[] = [
  s('email', DOMAIN, /\be-?mails?\b|\bmail\b|מייל|דוא"?ל|דואר/gi),
  s('tts', DOMAIN, /\bscheduler\b|תזמון|מתזמן/gi),
  s('printing', DOMAIN, /\bprint(ing|out|er|s|ed)?\b|הדפס|מדבקות/gi),
  s('privileges', DOMAIN, /\bprivileges?\b|\bpermissions?\b|הרשא/gi),
  s('bpm', DOMAIN, /\bbpm\b|\bstatus(es)? flow\b|\bbusiness rules?\b|חוקים עסקיים|כללים עסקיים/gi),
  s('interfaces', DOMAIN, /\bimport(ing|s)?\b|טעינ/gi),
  s('installation', DOMAIN, /\binstall(ation|ing|ed)?\b|התקנ/gi),
  s('database', DOMAIN, /\bdatabase\b|\brestore\b|מסד נתונים|בסיס נתונים|שחזור/gi),
  s('licensing', DOMAIN, /\blicen[cs]es?\b|\bconcurrent users\b|\bnamed users?\b|רישיו|רשיו|משתמשים בו.?זמנית/gi),
  s('performance', DOMAIN, /\bslow(ly|ness)?\b|\bperformance\b|\btime ?outs?\b|\btakes (long|forever)\b|\bstuck\b|\bhang(s|ing)?\b|איטי|ביצועים|נתקע|תקוע/gi),
  // A duration ("10 minutes", "חצי דקה") is a timing complaint.
  s('performance', DOMAIN, /\b\d+\s*(seconds|minutes|hours)\b|\d+\s*(שניות|דקות|שעות)|חצי (דקה|שעה)/gi),
  s('login', DOMAIN, /\blog ?in\b|\bsign ?in\b|\bpasswords?\b|\bsso\b|\bactive directory\b|\bnetcookie\b|התחבר|בכניסה|סיסמ|ננעל/gi),
  s('api', DOMAIN, /\bapi\b/gi),
  s('backup', DOMAIN, /\bbackups?\b|\bsnapshots?\b|גיבוי/gi),
  s('mobile', DOMAIN, /\bmobile\b|\bandroid\b|\biphone\b|\bapplets?\b|מובייל|נייד/gi),
  s('web_interface', DOMAIN, /\bbrowsers?\b|\bchrome\b|\bplugin\b|דפדפן/gi),
  s('reports', DOMAIN, /\banalytics\b|\bdashboards?\b|\bportal\b|דשבורד|אנליטיקס/gi),
  // "payroll" alone is usually just where an import file comes from, so it is not a payments signal.
  s('payments', DOMAIN, /\bshva\b|\bcredit cards?\b|\bsepa\b|\bnacha\b|שב"א|אשראי|מס"ב/gi),
]

const GENERICS: Signal[] = [
  s('upgrades', GENERIC, /\bupgrad\w*|\bnew version\b|שדרוג|גרסה חדשה/gi),
  s('reports', GENERIC, /\breports?\b|דו"?ח/gi),
  s('bpm', GENERIC, /\bstatus(es)?\b|סטטוס/gi),
  s('api', GENERIC, /\bintegrations?\b|אינטגרציה/gi),
  s('login', GENERIC, /\blocked\b/gi),
]

const SIGNALS: Signal[] = [...COMPOUNDS, ...CODES, ...OBJECTS, ...DOMAINS, ...GENERICS]

const MIN_CHARS = 8
const MAX_EVIDENCE = 5
const NONE: Classification = { primary: null, secondary: null, confidence: 'low', evidence: [] }

type Scored = { key: TaxonomyKey; score: number; evidence: string[] }

export function classify(input: string): Classification {
  if (input.trim().length < MIN_CHARS) return { ...NONE, evidence: [] }
  let masked = input
  const byArea = new Map<TaxonomyKey, Scored>()
  for (const { area, weight, re } of SIGNALS) {
    const matches = [...masked.matchAll(re)]
    if (matches.length === 0) continue
    // Same length, so positions in `masked` still point at the original text.
    for (const m of matches) masked = masked.slice(0, m.index) + ' '.repeat(m[0].length) + masked.slice(m.index + m[0].length)
    if (!area || weight === 0) continue
    const entry = byArea.get(area) ?? { key: area, score: 0, evidence: [] }
    entry.score += weight
    entry.evidence.push(wholeWords(input, matches[0].index, matches[0].index + matches[0][0].length))
    byArea.set(area, entry)
  }
  // Stable: ties keep insertion order (stronger signals were seen first).
  const ranked = [...byArea.values()].sort((a, b) => b.score - a.score)
  const [first, second] = ranked
  if (!first) return { ...NONE, evidence: [] }
  const s1 = first.score
  const s2 = second?.score ?? 0
  const confidence = s1 >= 5 && s1 - s2 >= 3 ? 'high' : s1 >= 3 && s1 - s2 >= 2 ? 'medium' : 'low'
  // A secondary area needs its own real signal (a domain noun or stronger) and a third of the primary's weight.
  const secondary = second && s2 >= DOMAIN && s2 * 3 >= s1 ? second : null
  const evidence = [...new Set([...first.evidence, ...(secondary?.evidence ?? [])])].slice(0, MAX_EVIDENCE)
  return { primary: first.key, secondary: secondary?.key ?? null, confidence, evidence }
}

const LETTER = /\p{L}/u

/** The matched span widened to whole words, so a Hebrew stem ("רישיו") shows as the ticket's word ("רישיונות"). */
function wholeWords(text: string, start: number, end: number): string {
  while (start > 0 && LETTER.test(text[start - 1]) && LETTER.test(text[start])) start--
  while (end < text.length && LETTER.test(text[end]) && LETTER.test(text[end - 1])) end++
  return text.slice(start, end).trim()
}

/** The primary and (when supported) secondary area, strongest first. */
export function detectCategories(input: string): TaxonomyKey[] {
  const c = classify(input)
  return [c.primary, c.secondary].filter((k): k is TaxonomyKey => k !== null)
}
