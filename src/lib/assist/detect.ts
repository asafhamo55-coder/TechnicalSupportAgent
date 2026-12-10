import type { TaxonomyKey } from '@/lib/ai/schemas'

/**
 * Instant, rule-based guess of the problem area while the technician types (no AI).
 * Each pattern is a signal; a category's score is how many distinct signals match.
 * Hebrew patterns avoid \b, which does not work for Hebrew letters in JS regex.
 */
const SIGNALS: Partial<Record<TaxonomyKey, RegExp[]>> = {
  email: [/\b(e-?mail|mail|smtp|outlook|office ?365|o365|gmail|exchange)\b/i, /\b5\d\d \d\.\d\.\d+\b/, /מייל|דוא"?ל|דואר|אאוטלוק/, /\bmailcrm\b|\bmailmsg\b/i],
  tts: [/\btts\b|tabula task scheduler/i, /scheduled (task|job)s?|scheduler/i, /משימות מתוזמנות|תזמון|מתזמן/],
  printing: [/\bprint(ing|out|er)?s?\b/i, /\bword template\b|\.docx?\b|\bwinhtml\b|html (document|printout)/i, /הדפס|תבנית וורד|מסמך html|מדבקות/],
  privileges: [/\bprivilege|permission|access denied|not authori[sz]ed\b/i, /הרשא/],
  bpm: [/\bbpm\b|\bstatus(es)? flow|business rule/i, /סטטוס|חוקים עסקיים|כללים עסקיים/],
  interfaces: [/\binterface|form load|\bload(ing)? (file|journal)|stack_err|errmsgs|\bimport(ing)?\b/i, /ממשק|טעינ|קליטת קובץ/],
  installation: [/\binstall|application server|tabula\.ini|\biis\b|ssl certificate/i, /התקנ|שרת אפליקציה/],
  database: [/\bsql server|\bora-\d+|\bdatabase|\b80040e\w+|restore|bulk load/i, /מסד נתונים|שחזור|בסיס נתונים/],
  licensing: [/\blicen[cs]e|concurrent users|named users?/i, /רישיון|רשיון|משתמשים בו.?זמנית/],
  performance: [/\bslow|performance|timeout|takes (long|forever)|heavy query|stuck\b/i, /איטי|ביצועים|נתקע|תקוע/],
  upgrades: [/\bupgrade|new version|\bcu\b|cumulative update|\bbin\b/i, /שדרוג|גרסה חדשה/],
  login: [/\blog ?in|sign ?in|password|locked|sso|active directory|netcookie/i, /התחבר|כניסה|סיסמ|ננעל/],
  api: [/\brest ?api|odata|\bapi\b|webhook|\bpat\b|access token|\b40[13]\b|\b429\b/i, /ממשק api/],
  backup: [/\bbackup|snapshot/i, /גיבוי/],
  tax_authority: [/tax authority|allocation number|e-?invoic/i, /מספר(י)? הקצאה|רשות המסים|רשות המיסים|חשבונית ישראל/],
  mobile: [/\bmobile|android|iphone|\bapk\b|app generator|applet/i, /מובייל|נייד|יישומון/],
  web_interface: [/\bbrowser|chrome|edge|web interface|priority web|plugin\b/i, /דפדפן|ממשק web/],
  reports: [/\breport|analytics|dashboard|portal\b/i, /דוח|דו"ח|דשבורד|אנליטיקס/],
  // "payroll" alone is usually just where an import file comes from, so it is not a payments signal.
  payments: [/\bshva|credit card|sepa|nacha|bank (file|interface)/i, /שב"א|אשראי|קובץ בנק|מס"ב/],
}

const MIN_CHARS = 8
const MAX_RESULTS = 2

// Phrases that contain an area word without being about that area ("interface report" is not Reports).
const NOT_A_SIGNAL = [/\b(interface|error|load(ing)?|import)\s+(error\s+)?reports?\b/gi, /דו"?ח(ות)?\s+(ה)?(שגיאות|טעינה|הטעינה|ממשק)/g]

export function detectCategories(input: string): TaxonomyKey[] {
  if (input.trim().length < MIN_CHARS) return []
  const text = NOT_A_SIGNAL.reduce((t, re) => t.replace(re, ' interface '), input)
  const scored = (Object.entries(SIGNALS) as [TaxonomyKey, RegExp[]][])
    .map(([key, patterns]) => ({ key, score: patterns.filter((p) => p.test(text)).length }))
    .filter((s) => s.score > 0)
  // Stable: ties keep SIGNALS order, which lists the most common areas first.
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, MAX_RESULTS).map((s) => s.key)
}
