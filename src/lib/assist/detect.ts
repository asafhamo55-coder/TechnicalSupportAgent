import type { TaxonomyKey } from '@/lib/ai/schemas'
import type { Classification } from './analysis-schema'
import { ticketViews } from './ticket'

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
  // Export to Excel / Office ("ממשק/אופיס" is Priority's Office-integration fault category), not a load.
  s('office_export', OBJECT, /ממשק\s*\/\s*אופיס|(?:ייצוא|יצוא|לייצא|מייצא|ייצאו|העברה|להעביר|מעביר)\S*\s+(?:\S+\s+){0,3}?ל?אקסל|\bexport\w*\s+(?:\S+\s+){0,4}?(?:to|in|into) excel\b|\b(?:send|open)s? (?:it |them |the data |data )?(?:to|in) excel\b|\boffice integration\b/gi),
  // Works in the Windows client but not in Web: a Web-interface parity problem.
  s('web_interface', OBJECT, /(?:עבד|עובד|עבדו|עובדת)\S*\s+(?:תקין\s+)?ב?ממשק ה?(?:חלונאי|windows|חלונות)|המעבר ל?ממשק ה-?(?:web|וובי|ווב)|\bworks? (?:fine |ok )?in (?:the )?windows(?: client| interface)?,? (?:but|and) not in (?:the )?web\b|\b(?:after|since) (?:moving|switching|migrating) to (?:the )?web(?: interface| client)?\b|\bworked in (?:the )?windows (?:client|interface)\b/gi),
  // "ממשק Windows / החלונאי" is the user interface (the client), not a load interface.
  s(null, 0, /\bwindows (client|interface)\b|ממשק (ה)?(windows|חלונות|חלונאי)/gi),
  // Macro recording is a client feature; "להקליט" must not read as "קליטה" (a load).
  s(null, 0, /(?:ל|ו|ש|כש)?ה?(?:הקליט|מקליט|הקלטה|הקלטת|הוקלט|מקרו)\S*|\bmacros?\b|\brecord(?:ing)? (?:a |the )?macro\b/gi),
  s(null, 0, /\bon-?prem(ise|ises)?\b|התקנה מקומית|שרת מקומי/gi),
  // Hebrew speakers call the web client "הממשק הוובי"; that is the Web area, not Interfaces.
  s('web_interface', GENERIC, /\bweb (interface|client)\b|\bpriority web\b(?! extension)|ממשק (ה-?)?(web|וובי|ווב)/gi),
  s('interfaces', OBJECT, /\b(interface|error|load(ing)?|import)\s+(error\s+)?reports?\b|דו"?ח(ות)?\s+(ה)?(שגיאות|טעינה|הטעינה|ממשק)(\s+ה?טעינה)?/gi),
  // An API call refused for the user's licence type is an API problem, not a seat count: the whole message
  // is masked so its licence word does not score Licensing.
  s('api', CODE, /\bapi\b[^.\n"]{0,60}\blicen[cs]e type\b|\blicen[cs]e type\b[^.\n"]{0,60}\bapi\b|(?<![a-z])api[^.\n"]{0,40}סוג ה?רי?שיון|סוג ה?רי?שיון[^.\n"]{0,40}api(?![a-z])/gi),
  // HTTP 400 is only an API code with its context; a bare 400 can be anything (a quantity, an amount).
  s('api', CODE, /\b(?:http|status(?: code)?|error)\s*400\b|\b400 bad request\b|(?:שגיאה|שגיאת|סטטוס|קוד)\s*400(?!\d)/gi),
  s('api', OBJECT, /\brest ?api\b|\bapi user\b|ממשק api/gi),
  s('email', OBJECT, /\boutlook (plugin|add-?in)\b/gi),
  s('payments', OBJECT, /\bbank (file|interface)\b|קובץ בנק/gi),
  // The Israel Tax Authority link is called an authorisation; it is not a Privileges problem.
  s('tax_authority', OBJECT, /(ה)?הרשא(ה|ות)\s+(חוברה|חוברו|לרשות המסים|מול רשות המסים)/g),
  s('privileges', OBJECT, /\bcop(y|ied)\b[^.]{0,40}\bprivileges?\b|העתק\S*\s+הרשאות/gi),
  s('performance', OBJECT, /\bheavy query\b|\bmaxreptime\b/gi),
  // A document stuck in a status (or in draft) is a BPM problem, not a slow screen.
  s('bpm', OBJECT, /\bstuck (in|on) (the )?(status|draft|approval)\b|(נתקע|תקוע)\S*\s+(ב)?(סטטוס|טיוטה|אישור)/gi),
  s('licensing', CODE, /\bmaximum number of users\b|\bmax(imum)? (number of )?users (has been |was )?reached\b|מספר המשתמשים המקסימלי|חריגה ממספר המשתמשים/gi),
  s('tts', OBJECT, /\b(nightly|daily|hourly|weekly|automatic|overnight) (job|task|run)s?\b|משימה (לילית|יומית|אוטומטית)/gi),
  s('upgrades', DOMAIN, /\b(after|since|before) (the|this|our) (update|cu)\b|\bupdate to (version )?\d|(אחרי|מאז|לפני) העדכון|העדכון לגרסה|עדכון (ה)?גרסה/gi),
  s('interfaces', OBJECT, /\bload(ed|ing)? (data |customers |items |parts |orders |records )?(from|into) (an? |the )?(excel|csv|file)\b|(טעינה|לטעון|קליטה|לקלוט)\s+(\S+\s+)?מ(קובץ|אקסל)/gi),
  // A design privilege ("הרשאת עיצוב מסמכים") is a Privileges signal; its words are not a Printing one.
  s('privileges', OBJECT, /הרשא\S*\s+(ל)?["״]?ה?עיצוב(\s+(מסמכים|מערכת|מסכים|מסך))?["״]?|\bdesign (privileges?|permissions?|rights?)\b|\b(privileges?|permissions?) to (design|customi[sz]e)\b/gi),
  // Document names, not Invoicing.
  s(null, 0, /הצע(ת|ות) (ה)?מחיר|\bprice quotes?\b/gi),
  // A role, not the Inventory area.
  s(null, 0, /\bwarehouse (user|worker|manager|staff|employee)s?\b|(עובד|עובדת|מנהל|מנהלת) (ה)?מחסן|מחסנאי/gi),
]

const CODES: Signal[] = [
  // Chrome/Edge warnings for extensions they are phasing out (Manifest V2).
  s('browser_extension', CODE, /\bno longer meets .{0,40}standards\b|\bmay (be removed|soon no longer be supported)\b|\bthis extension is no longer supported\b|\bmanifest v2\b/gi),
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
  // A load interface needs an explicit word; "ממשק" alone also means the user interface.
  s('interfaces', OBJECT, /\bform load\b|\bload(ing)? (file|journal)\b|ממשק(?:י)? (?:ה)?טעינה|ממשק (?:ה)?קליטה|קליטת קובץ/gi),
  s('interfaces', DOMAIN, /\binterfaces?\b/gi),
  s(null, 0, /(?:ב|ל|מ|ה|ו)*ממשק\S*/g),
  s('interfaces', OBJECT, /\b(journal entr(y|ies)|price ?lists?|customers?|items?|parts?|orders?|invoices?) (import|load)s?\b|(קליטת|טעינת) (פקודות יומן|פקודת יומן|מחירון|לקוחות|פריטים|הזמנות|חשבוניות)/gi),
  // "40 of 900 lines fail": only some lines of a file are rejected, the shape of a load problem.
  s('interfaces', DOMAIN, /\b\d+ (of|out of) \d+ (lines|rows|records)\b|\d+ מתוך \d+ (שורות|רשומות)/gi),
  s('installation', OBJECT, /\btabula\.ini\b|\bapplication server\b|\biis\b|\bssl certificate\b|שרת (ה)?אפליקציה/gi),
  s('database', OBJECT, /\bsql server\b|\bbulk load\b/gi),
  s('upgrades', OBJECT, /\bcumulative update\b|\bcu\b|\bbin\b|\bupgrade (failed|error)\b|השדרוג נכשל/gi),
  s('api', OBJECT, /\bodata\b|\bwebhooks?\b|\bpat\b|\baccess token\b/gi),
  s('tax_authority', OBJECT, /\ballocation numbers?\b|מספר(י)? (ה)?הקצאה/gi),
  s('tax_authority', OBJECT, /\btax authority\b|\be-?invoic\w*|רשות המי?סים|חשבונית ישראל/gi),
  s('mobile', OBJECT, /\bapp generator\b|\bapk\b|יישומון/gi),
  // Priority's browser helper and desktop helper (needed e.g. for Analytics and opening files from Web).
  s('browser_extension', OBJECT, /\b(priority )?web extension\b|\bpriority plug-?in\b|\bmanifest v?[23]\b|תוסף (ה)?(web|ווב)|תוסף (ה)?דפדפן של priority/gi),
  // Designing or customising a screen (form), as opposed to designing a printed document.
  s('form_design', OBJECT, /\bform design(er)?\b|\borgani[sz]e fields\b|\bcustomi[sz](e|ing|ation of)\s+(the |a |this )?(screen|form|columns?)\b|\bdesign(ing)? (the |a |this )?(screen|form)s?\b|\badd(ing)? (a |new )?(field|column) to (the |a |this )?(screen|form)\b|\bhide (a |the )?(field|column)\b|עיצוב (ה)?מסכ|לעצב (את )?ה?מס(ך|כים)|עיצוב מתקדם|(הוספת|להוסיף) (שדה|עמודה) ל(ה)?מסך|סידור שדות|ארגון שדות|להסתיר (שדה|עמודה)|התאמה אישית של (ה)?מסך/gi),
]

const DOMAINS: Signal[] = [
  s('email', DOMAIN, /\be-?mails?\b|\bmail\b|מייל|דוא"?ל|דואר/gi),
  s('email', DOMAIN, /\bspam\b|\bjunk (mail|folder)\b|\bspf\b|\bdkim\b|\bdmarc\b|\bmail ?box\b|ספאם|דואר זבל/gi),
  s('tts', DOMAIN, /\bscheduler\b|תזמון|מתזמן/gi),
  s('tts', DOMAIN, /\b(has(n'?t| not)|did(n'?t| not)|never) run\b|\bstopped running\b|לא (רץ|רצה|רצו|רצות)(?![\u0590-\u05FF])|הפסיק(ה|ו)? לרוץ/gi),
  s('tts', DOMAIN, /\bevery (morning|night|evening|day|hour|week)\b|\bautomatically every\b|כל (בוקר|לילה|ערב|שעה|שבוע)(?![\u0590-\u05FF])|(לצאת|לרוץ|לרוץ) אוטומטית/gi),
  // Hebrew forms of "print" share the root ד-פ-ס: הדפסה, מדפיסים, להדפיס, מודפסת, מדפסת.
  s('printing', DOMAIN, /\bprint(ing|out|er|s|ed)?\b|\bprint preview\b|דפס|דפיס|מדבקות|תצוגה מקדימה/gi),
  s('printing', DOMAIN, /\bpdf\b|\blogo\b|לוגו/gi),
  s('privileges', DOMAIN, /\bprivileges?\b|\bpermissions?\b|הרשא/gi),
  s('privileges', DOMAIN, /\bmenus?\b|תפריט/gi),
  s('bpm', DOMAIN, /\bbpm\b|\bstatus(es)? flow\b|\bbusiness rules?\b|חוקים עסקיים|כללים עסקיים/gi),
  // Moving a document between statuses; "טיוטה"/"סופית" are Priority's draft/final statuses.
  s('bpm', DOMAIN, /\bstatus (change|transition)s?\b|\bchange (the )?status\b|\b(moves?|moved|moving) to\b|\btransitions?\b|\bapproval flow\b|שינוי (ה)?סטטוס|טיוטה|לסופי|סופית|תהליך אישור/gi),
  s('interfaces', DOMAIN, /\bimport(ing|s)?\b|טעינ|לטעון|נקלט|(?<!ה)קליט/gi),
  s('interfaces', DOMAIN, /\bexcel\b|\bcsv\b|אקסל/gi),
  s('installation', DOMAIN, /\binstall(ation|ing|ed)?\b|התקנ/gi),
  s('database', DOMAIN, /\bdatabase\b|\brestore\b|מסד נתונים|בסיס נתונים|שחזור/gi),
  s('licensing', DOMAIN, /\blicen[cs]es?\b|\bconcurrent users\b|\bnamed users?\b|\bseats\b|\bquota\b|רישיו|למכסה|המכסה|מכסת (ה)?משתמשים|רשיו|משתמשים בו.?זמנית/gi),
  s('performance', DOMAIN, /\bslow(ly|ness)?\b|\bperformance\b|\btime ?outs?\b|\btakes (long|forever)\b|\bstuck\b|\bhang(s|ing)?\b|איטי|ביצועים|נתקע|תקוע/gi),
  // A duration ("10 minutes", "חצי דקה") is a timing complaint.
  s('performance', DOMAIN, /\b\d+\s*(seconds|minutes|hours)\b|\d+\s*(שניות|דקות|שעות)|חצי (דקה|שעה)|רבע שעה|שעתיים|\b(an?|half an|two|three) hours?\b/gi),
  s('performance', DOMAIN, /\bnever (finishes|ends|completes)\b|\b(does(n'?t| not)|did(n'?t| not)) (finish|complete)\b|לא מסתיימ|לא נגמר/gi),
  s('login', DOMAIN, /\buser ?name or password\b|\bwrong password\b|להיכנס למערכת|נכנס(ים|ת)? למערכת|להתחבר|שם משתמש או סיסמה/gi),
  s('login', DOMAIN, /\blog ?in\b|\bsign ?in\b|\bpasswords?\b|\bsso\b|\bactive directory\b|\bnetcookie\b|התחבר|בכניסה|סיסמ|ננעל/gi),
  s('api', DOMAIN, /\bapi\b/gi),
  s('backup', DOMAIN, /\bbackups?\b|\bsnapshots?\b|גיבוי/gi),
  s('mobile', DOMAIN, /\bmobile\b|\bandroid\b|\biphone\b|\bapplets?\b|מובייל|נייד/gi),
  s('web_interface', DOMAIN, /\bbrowsers?\b|\bchrome\b|\bedge\b|\bfirefox\b|\bsafari\b|\bcache\b|\bcookies?\b|\bpop-?ups?\b|דפדפן|כרום|אדג|פיירפוקס|ספארי|מטמון|קוקיז|חלונות קופצים|חלון קופץ/gi),
  s('reports', DOMAIN, /\banalytics\b|\bdashboards?\b|\bportal\b|דשבורד|אנליטיקס/gi),
  // "payroll" alone is usually just where an import file comes from, so it is not a payments signal.
  s('form_design', DOMAIN, /\bdesign mode\b|\bscreen design\b|עיצוב מערכת|מעצב (ה)?מסכים/gi),
  s('printing', DOMAIN, /\bdocument design\b|עיצוב (ה)?מסמכים/gi),
  s('procedures', DOMAIN, /\bprocedures?\b|פרוצדור/gi),
  s('inventory', DOMAIN, /\binventory\b|\bstock\b|\bwarehouses?\b|מלאי|מחסן|\blot numbers?\b|\bserial numbers?\b|אצוו|מספר(ים)? סידורי|יתר(ה|ות) שלילי|\bnegative (stock|balance)\b/gi),
  s('invoicing', DOMAIN, /\bprice ?lists?\b|\bpric(e|es|ing)\b|\bdiscounts?\b|\bvat\b|\bcredit notes?\b|\brounding\b|מחירון|מחיר|הנח(ה|ות)(?![\u0590-\u05FF])|מע"?מ|מע״מ|חשבונית זיכוי|עיגול/gi),
  s('browser_extension', DOMAIN, /\b(browser )?extensions?\b|\bplug-?ins?\b|\badd-?ons?\b|תוסף|תוספים|פלאגין/gi),
  s('office_export', DOMAIN, /\b(?:ms |microsoft )?office\b|אופיס|\bexport(?:ing|ed|s)?\b|ייצוא|לייצא|מייצא/gi),
  s('payments', DOMAIN, /\bshva\b|\bcredit cards?\b|\bsepa\b|\bnacha\b|שב"א|אשראי|מס"ב/gi),
]

const GENERICS: Signal[] = [
  s('upgrades', GENERIC, /\bupgrad\w*|\bnew version\b|שדרוג|גרסה חדשה/gi),
  s('reports', GENERIC, /\breports?\b|דו"?ח/gi),
  s('bpm', GENERIC, /\bstatus(es)?\b|סטטוס/gi),
  s('bpm', GENERIC, /\brules?\b|\bapproved\b|מאושר|חוק(ים)?(?![\u0590-\u05FF])/gi),
  s('printing', GENERIC, /\breversed\b|\bcut off\b|\bmargins?\b|\bon paper\b|חתוך|שוליים|הפוך/gi),
  s('privileges', GENERIC, /\b(can'?t|cannot|doesn'?t|does not) see\b|לא רוא(ה|ים|ות)/gi),
  s('reports', GENERIC, /\b(do(es)?n'?t|do(es)? not) match\b|\bmismatch\b|לא תואמ|כרטסת/gi),
  // "לא יוצאים" is how Hebrew tickets say mail is not going out.
  s('email', GENERIC, /\bsen(d|ds|ding|t)\b|\bnot going out\b|שולח|לשלוח|לא יוצא(ים|ות|ת)?(?![\u0590-\u05FF])/gi),
  s('api', GENERIC, /\bintegrations?\b|אינטגרציה/gi),
  s('login', GENERIC, /\blocked\b/gi),
  s('invoicing', GENERIC, /\binvoic(e|es|ing)\b|חשבוני(ת|ות)/gi),
  s('procedures', GENERIC, /\bprograms?\b|תוכני(ת|ות)(?![\u0590-\u05FF])/gi),
  s('form_design', GENERIC, /\bcustomi[sz](e|ed|ing|ation)\b|לעצב|התאמה אישית/gi),
]

const SIGNALS: Signal[] = [...COMPOUNDS, ...CODES, ...OBJECTS, ...DOMAINS, ...GENERICS]

const MIN_CHARS = 8
const MAX_EVIDENCE = 5
const NONE: Classification = { primary: null, secondary: null, confidence: 'low', evidence: [] }

type Scored = {
  key: TaxonomyKey
  score: number
  evidence: string[]
  /** How many distinct signals matched, the strongest one's weight, and whether any came from the subject/fault line. */
  signals: number
  maxWeight: number
  fromHeader: boolean
}

// The subject and fault-code description summarise the problem, so their signals count double.
const STRONG = 2

export function classify(input: string): Classification {
  const { primary, secondary, confidence, evidence } = assess(input)
  return { primary, secondary, confidence, evidence }
}

/**
 * The classification plus whether it is safe to show area-specific advice. Wrong advice costs more than
 * no advice, so the panel abstains unless the area is clear: high confidence, or medium confidence backed
 * by the ticket's subject/fault line, by several signals, or by a specific object name or error code.
 */
export type Assessment = Classification & { confident: boolean }

export function assess(input: string): Assessment {
  if (input.trim().length < MIN_CHARS) return { ...NONE, evidence: [], confident: false }
  const { strong, body } = ticketViews(input)
  const byArea = new Map<TaxonomyKey, Scored>()
  score(input, strong, STRONG, byArea, true)
  score(input, body, 1, byArea, false)
  // Stable: ties keep insertion order (stronger signals were seen first).
  const ranked = [...byArea.values()].sort((a, b) => b.score - a.score)
  const [first, second] = ranked
  if (!first) return { ...NONE, evidence: [], confident: false }
  const s1 = first.score
  const s2 = second?.score ?? 0
  const confidence = s1 >= 5 && s1 - s2 >= 3 ? 'high' : s1 >= 3 && s1 - s2 >= 2 ? 'medium' : 'low'
  // A secondary area needs its own real signal (a domain noun or stronger) and a third of the primary's weight.
  const secondary = second && s2 >= DOMAIN && s2 * 3 >= s1 ? second : null
  const evidence = [...new Set([...first.evidence, ...(secondary?.evidence ?? [])])].slice(0, MAX_EVIDENCE)
  // Medium needs 3+ points and a 2-point lead: never a single domain word in the description, though a
  // single domain word in the subject/fault line (counted double) is enough.
  const backed = first.fromHeader || first.signals >= 2 || first.maxWeight >= OBJECT
  const confident = confidence === 'high' || (confidence === 'medium' && backed)
  return { primary: first.key, secondary: secondary?.key ?? null, confidence, evidence, confident }
}

/** Adds each signal's weight (times `factor`) once per view; `view` is `input` with some spans blanked. */
function score(input: string, view: string, factor: number, byArea: Map<TaxonomyKey, Scored>, header: boolean) {
  let masked = view
  for (const { area, weight, re } of SIGNALS) {
    const matches = [...masked.matchAll(re)]
    if (matches.length === 0) continue
    // Same length, so positions in `masked` still point at the original text.
    for (const m of matches) masked = masked.slice(0, m.index) + ' '.repeat(m[0].length) + masked.slice(m.index + m[0].length)
    if (!area || weight === 0) continue
    const entry = byArea.get(area) ?? { key: area, score: 0, evidence: [], signals: 0, maxWeight: 0, fromHeader: false }
    entry.score += weight * factor
    entry.signals += 1
    entry.maxWeight = Math.max(entry.maxWeight, weight)
    entry.fromHeader ||= header
    entry.evidence.push(wholeWords(input, matches[0].index, matches[0].index + matches[0][0].length))
    byArea.set(area, entry)
  }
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
