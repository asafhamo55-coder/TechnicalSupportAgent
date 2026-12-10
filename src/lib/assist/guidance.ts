import type { TaxonomyKey } from '@/lib/ai/schemas'
import type { TicketFacts } from './facts'

/**
 * Instant guidance shown while a ticket is typed: what to ask the customer and the first safe checks.
 * Hand-written from the playbooks and Priority docs; Claude gives the tailored diagnosis afterwards.
 * DRAFT — pending Asaf review, same as the playbooks.
 */
/** `askedFor: 'error'` marks a question the ticket answers when it already describes the error. */
type Text = { en: string; he: string; askedFor?: 'error' }
type Entry = { reproduce: Text[]; questions: Text[]; checks: Text[] }

const q = (en: string, he: string): Text => ({ en, he })

export const GENERIC: Text[] = [
  q('Which Priority version are you on, and is it Priority Cloud or on-premises?', 'באיזו גרסת Priority אתם עובדים, והאם זה Priority בענן או התקנה מקומית?'),
  q('Does it happen in the web interface, the Windows interface, or both?', 'האם זה קורה בממשק ה-Web, בממשק Windows, או בשניהם?'),
  q('What is the exact error message? A screenshot would help.', 'מהי הודעת השגיאה המדויקת? צילום מסך יעזור מאוד.'),
  q('Since when does it happen, and did anything change just before (upgrade, password, server, settings)?', 'ממתי זה קורה, והאם משהו השתנה ממש לפני כן (שדרוג, סיסמה, שרת, הגדרות)?'),
  q('Does it affect all users or only some? Which users?', 'האם זה משפיע על כל המשתמשים או רק על חלקם? על אילו משתמשים?'),
]

export const GENERIC_REPRODUCE: Text[] = [
  q('Repeat the exact action with the same user, company and data; write down each step and the exact message.', 'חזור על הפעולה המדויקת עם אותו משתמש, אותה חברה ואותם נתונים; רשום כל שלב ואת ההודעה המדויקת.'),
  q('Check whether it also happens in a test company or test environment.', 'בדוק אם זה קורה גם בחברת ניסיון או בסביבת בדיקות.'),
]

export const GUIDANCE: Record<TaxonomyKey, Entry> = {
  email: {
    reproduce: [
      q('In Priority, open Mail Options and run "Send Test Message" with the same user; note the exact result.', 'בפריוריטי, פתח את אפשרויות הדואר והרץ "Send Test Message" עם אותו משתמש; רשום את התוצאה המדויקת.'),
      q('Send {doc} by mail from the same user and note the time and the exact error.', 'שלח את {doc} בדואר מאותו משתמש ורשום את השעה ואת השגיאה המדויקת.'),
      q('If the mail comes from a scheduled task (TTS), run that task manually.', 'אם הדואר נשלח ממשימה מתוזמנת (TTS), הרץ את המשימה ידנית.'),
    ],
    questions: [
      q('Which mail method is set up in Priority: Gmail/Office 365 (Priority Connect), Microsoft Outlook, or Other Servers (SMTP)? When was it last defined?', 'איזו שיטת דואר מוגדרת בפריוריטי: Gmail/Office 365 (דרך Priority Connect), Microsoft Outlook, או Other Servers (SMTP)? מתי הוגדרה לאחרונה?'),
      q('Is the problem sending, receiving, or both? From a document (e.g. invoice) or from scheduled tasks (TTS)?', 'הבעיה בשליחה, בקבלה או בשתיהן? משליחת מסמך (למשל חשבונית) או ממשימות מתוזמנות (TTS)?'),
      q('Does "Send Test Message" in Mail Options succeed? What does it return?', 'האם "Send Test Message" במסך אפשרויות הדואר מצליח? מה הוא מחזיר?'),
    ],
    checks: [
      q('Confirm which of the three mail methods is active: defining one replaces the previous one.', 'לוודא איזו משלוש שיטות הדואר פעילה: הגדרה של שיטה אחת מחליפה את הקודמת.'),
      q('If the error is 535 5.7.3 / 5.7.139 on Microsoft 365: basic SMTP authentication is being disabled (end of Dec 2026); move to OAuth via Priority Connect.', 'אם השגיאה היא 535 5.7.3 / 5.7.139 ב-Microsoft 365: אימות SMTP בסיסי מבוטל (סוף דצמבר 2026); לעבור ל-OAuth דרך Priority Connect.'),
      q('Run "Send Test Message" after every change and note the exact result.', 'להריץ "Send Test Message" אחרי כל שינוי ולרשום את התוצאה המדויקת.'),
    ],
  },
  tts: {
    reproduce: [
      q('Run the failing task manually, as the same user the scheduler uses.', 'הרץ ידנית את המשימה שנכשלת, תחת אותו משתמש שהמתזמן משתמש בו.'),
      q('At the time it should run, check that the TTS service is running.', 'בזמן שהמשימה אמורה לרוץ, בדוק שהשירות TTS פעיל.'),
      q('Compare with a scheduled task that still works.', 'השווה למשימה מתוזמנת שעדיין עובדת.'),
    ],
    questions: [
      q('Is the TTS (Tabula Task Scheduler) service running on the server? Did it stop by itself?', 'האם שירות ה-TTS (Tabula Task Scheduler) רץ בשרת? האם נעצר מעצמו?'),
      q('Do all scheduled tasks fail, or only specific ones? Which ones?', 'האם כל המשימות המתוזמנות נכשלות או רק חלקן? אילו?'),
      q('When did the tasks last run successfully, and did anything change since (upgrade, server, user password)?', 'מתי המשימות רצו בהצלחה בפעם האחרונה, והאם משהו השתנה מאז (שדרוג, שרת, סיסמת משתמש)?'),
    ],
    checks: [
      q('Check the service status in Windows Services and restart it if needed (on-prem).', 'לבדוק את מצב השירות ב-Windows Services ולהפעיל מחדש במידת הצורך (התקנה מקומית).'),
      q('Check which user the scheduled tasks run as and whether that user is still valid.', 'לבדוק תחת איזה משתמש רצות המשימות והאם המשתמש עדיין תקין.'),
    ],
  },
  printing: {
    reproduce: [
      q('Print {doc} for one record, with the same printout format.', 'הדפס את {doc} עבור רשומה אחת, באותו פורמט הדפסה.'),
      q('Try both the HTML printout and the Word template, and compare.', 'נסה גם הדפסת HTML וגם תבנית Word, והשווה.'),
      q('Repeat with another user to see if it is user-specific.', 'חזור על הפעולה עם משתמש אחר כדי לבדוק אם זה תלוי משתמש.'),
    ],
    questions: [
      q('Which document and which printout format (HTML or Word template)?', 'איזה מסמך ובאיזה פורמט הדפסה (HTML או תבנית Word)?'),
      q('Is the problem when printing, when saving as PDF, or when sending by mail?', 'הבעיה בהדפסה, בשמירה כ-PDF או בשליחה בדואר?'),
      q('Does it happen for every record or only some?', 'האם זה קורה בכל רשומה או רק בחלק מהן?'),
    ],
    checks: [
      q('Reproduce with one record and compare HTML vs Word template output.', 'לשחזר עם רשומה אחת ולהשוות בין פלט HTML לתבנית Word.'),
      q('For Word templates, check the template file and images still exist and match the current fields.', 'בתבנית Word: לוודא שקובץ התבנית והתמונות קיימים ותואמים לשדות הנוכחיים.'),
    ],
  },
  privileges: {
    reproduce: [
      q('Open the same form or report as the affected user (or with the same privilege group).', 'פתח את אותו מסך או דוח כמשתמש הנפגע (או עם אותה קבוצת הרשאות).'),
      q('Repeat with a user who has access, and compare.', 'חזור על הפעולה עם משתמש שיש לו גישה, והשווה.'),
    ],
    questions: [
      q('Which user, which form or report, and what exactly is blocked?', 'איזה משתמש, איזה מסך או דוח, ומה בדיוק חסום?'),
      q('Which privilege group is the user in? Did it change recently?', 'לאיזו קבוצת הרשאות המשתמש משויך? האם זה השתנה לאחרונה?'),
    ],
    checks: [
      q('Compare the user with a user who can access it (same privilege group?).', 'להשוות את המשתמש למשתמש שיש לו גישה (אותה קבוצת הרשאות?).'),
    ],
  },
  bpm: {
    reproduce: [
      q('Take one document of the same type and move it to the same status.', 'קח מסמך אחד מאותו סוג והעבר אותו לאותו סטטוס.'),
      q('For a time-based rule, note when it should have run and check the status history.', 'בחוק מבוסס זמן, רשום מתי היה אמור לרוץ ובדוק את היסטוריית הסטטוסים.'),
    ],
    questions: [
      q('Which document type and which status or rule is involved?', 'באיזה סוג מסמך ובאיזה סטטוס או חוק מדובר?'),
      q('Is the rule time-based or triggered by a status change?', 'האם החוק מבוסס זמן או מופעל משינוי סטטוס?'),
    ],
    checks: [
      q('Check the document status history to see what actually happened.', 'לבדוק את היסטוריית הסטטוסים של המסמך כדי לראות מה קרה בפועל.'),
    ],
  },
  interfaces: {
    reproduce: [
      q("Run the same load with the customer's file in a test company.", 'הרץ את אותה טעינה עם הקובץ של הלקוח בחברת ניסיון.'),
      q('Reduce the file to the single failing line.', 'צמצם את הקובץ לשורה הבודדת שנכשלת.'),
    ],
    questions: [
      q('Which interface (form load) and which file? Can you send a sample file?', 'איזה ממשק (טעינה) ואיזה קובץ? אפשר לשלוח קובץ לדוגמה?'),
      { ...q('What error appears in the interface error report?', 'איזו שגיאה מופיעה בדוח שגיאות הטעינה?'), askedFor: 'error' },
    ],
    checks: [
      q('Run the load for a single line to isolate the failing record.', 'להריץ טעינה של שורה אחת כדי לבודד את הרשומה הבעייתית.'),
    ],
  },
  installation: {
    reproduce: [
      q('Repeat the failing step on the server and capture the full error and the Windows event log entry.', 'חזור על השלב שנכשל בשרת ותעד את השגיאה המלאה ואת הרשומה ביומן האירועים של Windows.'),
    ],
    questions: [
      q('What exactly was being installed or changed (application server, client, certificate)?', 'מה בדיוק הותקן או שונה (שרת אפליקציה, לקוח, תעודת SSL)?'),
      q('What does the installer or the Windows event log show?', 'מה מציג קובץ ההתקנה או יומן האירועים של Windows?'),
    ],
    checks: [],
  },
  database: {
    reproduce: [
      q('Repeat the same action and capture the full SQL/Oracle error text.', 'חזור על אותה פעולה ותעד את טקסט שגיאת ה-SQL/Oracle המלא.'),
    ],
    questions: [
      q('What is the exact SQL/Oracle error code?', 'מהו קוד השגיאה המדויק של SQL/Oracle?'),
      q('Was there a recent restore, server move or SQL change?', 'האם היה לאחרונה שחזור, העברת שרת או שינוי ב-SQL?'),
    ],
    checks: [],
  },
  licensing: {
    reproduce: [
      q('Log in when the same number of users are connected and capture the exact message.', 'התחבר כשאותו מספר משתמשים מחוברים ותעד את ההודעה המדויקת.'),
    ],
    questions: [
      q('What is the exact licence message, and how many users were connected at the time?', 'מהי הודעת הרישיון המדויקת, וכמה משתמשים היו מחוברים באותו זמן?'),
      q('Is it a named-user, concurrent or API licence issue?', 'האם מדובר ברישיון למשתמש מוגדר, רישיון בו-זמני או רישיון API?'),
    ],
    checks: [],
  },
  performance: {
    reproduce: [
      q('Run the same form or report with the same parameters and time it.', 'הרץ את אותו מסך או דוח עם אותם פרמטרים ומדוד את הזמן.'),
      q('Repeat with a smaller date range or fewer records and compare.', 'חזור עם טווח תאריכים קטן יותר או פחות רשומות, והשווה.'),
    ],
    questions: [
      q('Which form, report or procedure is slow, and how long does it take?', 'איזה מסך, דוח או פרוצדורה איטיים, וכמה זמן זה לוקח?'),
      q('Since when, and is it slow for everyone or one user?', 'ממתי, והאם זה איטי לכולם או למשתמש אחד?'),
    ],
    checks: [],
  },
  upgrades: {
    reproduce: [
      q('On the upgraded version, repeat the action that stopped working and note the exact step where it fails.', 'בגרסה המשודרגת, חזור על הפעולה שהפסיקה לעבוד ורשום באיזה שלב בדיוק היא נכשלת.'),
    ],
    questions: [
      q('From which version to which version, and was the latest CU applied after the upgrade?', 'מאיזו גרסה לאיזו גרסה, והאם הותקן ה-CU העדכני אחרי השדרוג?'),
      q('What stopped working after the upgrade?', 'מה הפסיק לעבוד אחרי השדרוג?'),
    ],
    checks: [],
  },
  login: {
    reproduce: [
      q('Try to log in with the same user from the same interface (Web or Windows).', 'נסה להתחבר עם אותו משתמש מאותו ממשק (Web או Windows).'),
      q('Try with another user and in another browser.', 'נסה עם משתמש אחר ובדפדפן אחר.'),
    ],
    questions: [
      q('What exactly appears when logging in? Web or Windows interface?', 'מה בדיוק מופיע בניסיון ההתחברות? בממשק Web או Windows?'),
      q('Did the user enter a wrong password several times recently? (accounts can be locked after repeated failures)', 'האם המשתמש הקליד סיסמה שגויה מספר פעמים לאחרונה? (חשבון עלול להינעל אחרי ניסיונות כושלים)'),
    ],
    checks: [],
  },
  api: {
    reproduce: [
      q('Repeat the same request (endpoint, method, authentication) in a tool like Postman and capture the status and response body.', 'חזור על אותה בקשה (endpoint, שיטה, אימות) בכלי כמו Postman ותעד את הסטטוס ואת גוף התשובה.'),
    ],
    questions: [
      q('Which endpoint, which HTTP status (401 / 403 / 429) and which authentication (basic, PAT, OAuth)?', 'איזה endpoint, איזה סטטוס HTTP (401 / 403 / 429) ואיזה אימות (basic, PAT, OAuth)?'),
      q('Is the user defined as an API user with an API licence?', 'האם המשתמש מוגדר כמשתמש API עם רישיון API?'),
    ],
    checks: [],
  },
  backup: {
    reproduce: [
      q('Run the backup manually and capture its log.', 'הרץ את הגיבוי ידנית ותעד את היומן שלו.'),
    ],
    questions: [q('Which backup method, and what does the backup log show?', 'באיזו שיטת גיבוי, ומה מציג יומן הגיבוי?')],
    checks: [],
  },
  tax_authority: {
    reproduce: [
      q('Request an allocation number for one test invoice and note the exact error code.', 'בקש מספר הקצאה עבור חשבונית ניסיון אחת ורשום את קוד השגיאה המדויק.'),
    ],
    questions: [
      q('What is the exact error code from the Tax Authority (e.g. 404, 406)?', 'מהו קוד השגיאה המדויק מרשות המסים (למשל 404, 406)?'),
      q('When was the connection to the Tax Authority last authorised (the token must be renewed periodically)?', 'מתי חובר/אושר לאחרונה החיבור לרשות המסים (יש לחדש את ההרשאה מדי פעם)?'),
    ],
    checks: [],
  },
  mobile: {
    reproduce: [
      q('Repeat on the same device and app version, then on another device.', 'חזור על הפעולה באותו מכשיר ובאותה גרסת אפליקציה, ואז במכשיר אחר.'),
    ],
    questions: [q('Which app or applet, which device (Android / iPhone) and which version?', 'איזו אפליקציה או יישומון, איזה מכשיר (Android / iPhone) ואיזו גרסה?')],
    checks: [],
  },
  web_interface: {
    reproduce: [
      q('Repeat in the same browser, then in another browser or a private window.', 'חזור על הפעולה באותו דפדפן, ואז בדפדפן אחר או בחלון פרטי.'),
    ],
    questions: [q('Which browser and version? Does it happen in another browser too?', 'איזה דפדפן ובאיזו גרסה? האם זה קורה גם בדפדפן אחר?')],
    checks: [],
  },
  reports: {
    reproduce: [
      q('Run the report with the same parameters, then with a minimal date range.', 'הרץ את הדוח עם אותם פרמטרים, ואז עם טווח תאריכים מינימלי.'),
    ],
    questions: [q('Which report, which parameters, and what result did you expect?', 'איזה דוח, עם אילו פרמטרים, ואיזו תוצאה ציפיתם לקבל?')],
    checks: [],
  },
  hardware_cloud: {
    reproduce: [
      q('Repeat the action and note the exact time and error, to match the server logs.', 'חזור על הפעולה ורשום את השעה והשגיאה המדויקות, כדי להתאים ליומני השרת.'),
    ],
    questions: [q('Is this Priority Cloud or your own server? What changed in the environment?', 'האם זה Priority בענן או שרת שלכם? מה השתנה בסביבה?')],
    checks: [],
  },
  payments: {
    reproduce: [
      q('Repeat the transmission or payment for one record and note the reference number.', 'חזור על השידור או התשלום עבור רשומה אחת ורשום את מספר האסמכתא.'),
    ],
    questions: [q('Which payment or bank interface, and what is the exact error or reference number?', 'איזה ממשק תשלום או בנק, ומהי השגיאה או מספר האסמכתא המדויקים?')],
    checks: [],
  },
  other: { reproduce: [], questions: [], checks: [] },
}

const MAX_QUESTIONS = 6
const MAX_CHECKS = 3
const MAX_REPRODUCE = 4

/** Which generic questions the ticket already answers (GENERIC order: version, interface, error, since when, who). */
function alreadyAnswered(facts: TicketFacts | undefined): Set<number> {
  const known = new Set<number>()
  if (!facts) return known
  if (facts.version && facts.deployment) known.add(0)
  if (facts.interface) known.add(1)
  if (facts.messages.length > 0 || facts.codes.length > 0 || facts.errorHint) known.add(2)
  if (facts.scope) known.add(4)
  return known
}

export function getGuidance(
  categories: TaxonomyKey[],
  locale: 'he' | 'en',
  facts?: TicketFacts,
): { reproduce: string[]; questions: string[]; checks: string[] } {
  const entries = categories.map((c) => GUIDANCE[c])
  const answered = alreadyAnswered(facts)
  // Keep room for the two basic questions (version/deployment, interface) whatever the area.
  const errorKnown = answered.has(2)
  const specific = [
    ...new Set(
      entries
        .flatMap((e) => e.questions)
        .filter((t) => !(errorKnown && t.askedFor === 'error'))
        .map((t) => t[locale]),
    ),
  ].slice(0, MAX_QUESTIONS - 2)
  const questions = [...specific, ...GENERIC.filter((_, i) => !answered.has(i)).map((t) => t[locale])]
  const checks = entries.flatMap((e) => e.checks).map((t) => t[locale])
  const reproduce = [...entries.flatMap((e) => e.reproduce), ...GENERIC_REPRODUCE].map((t) => t[locale])
  return {
    reproduce: [...new Set(reproduce)].slice(0, MAX_REPRODUCE),
    questions: [...new Set(questions)].slice(0, MAX_QUESTIONS),
    checks: [...new Set(checks)].slice(0, MAX_CHECKS),
  }
}
