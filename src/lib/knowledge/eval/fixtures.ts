import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DocType, TrustTier } from '../types'

/**
 * Offline retrieval evaluation: a small Priority-like corpus with relevant articles and distractors
 * that share the generic words of real tickets (users, invoices, report, version, cloud, error), and
 * tickets (docs/test-tickets.md plus short Hebrew/English and cross-language variants) with the
 * articles a good search should return. Written for this evaluation; not real Priority documentation.
 */
export type EvalDoc = {
  id: string
  title: string
  body: string
  trustTier: TrustTier
  docType: DocType
  updatedAt: string | null
}

/**
 * expected: [] marks a ticket the corpus cannot answer: the best result list is short or empty.
 * real: an anonymised ticket from the live system; every item it shows must be one of `expected`.
 */
export type EvalTicket = { name: string; text: string; expected: string[]; real?: boolean }

/** An anonymised real ticket, as pasted into the app (tickets/). */
function ticketFile(file: string): string {
  return readFileSync(join(__dirname, 'tickets', file), 'utf8')
}

/**
 * The AI-compiled user-level guides (source 'guides', copied from knowledge/guides on integration-wave1):
 * long, multi-chunk Hebrew and English articles that share much vocabulary with each other.
 */
const GUIDE_FILES = [
  'privileges.he',
  'privileges.en',
  'reports.he',
  'reports.en',
  'procedures.he',
  'printing.he',
  'login-licence.he',
  // Added with the real tickets below: the guides those tickets need, and the ones that used to come back
  // for them only because they share generic words ("ממשק", "שגיאה", "Web").
  'web-vs-windows.he',
  'web-vs-windows.en',
  'interfaces-import.he',
  'interfaces-import.en',
  'error-messages.he',
  'error-messages.en',
  'email.en',
]

function guide(file: string): EvalDoc {
  const raw = readFileSync(join(__dirname, 'corpus', `${file}.md`), 'utf8')
  const [, front = '', body = raw] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? []
  const title = front.match(/^title:\s*(.+)$/m)?.[1].trim() ?? file
  return { id: `guide-${file}`, title, body, trustTier: 'vendor', docType: 'vendor_doc', updatedAt: '2026-12-17' }
}

/**
 * Stand-ins for the developer-portal pages that came back for the "can't design the customer card"
 * ticket before this change: technical pages full of form, column, report and privilege vocabulary.
 */
const DEV_PORTAL: EvalDoc[] = [
  {
    id: 'dev-form-columns',
    title: 'Form Columns',
    body: `Form columns are defined in the Form Columns sub-level form of the Form Generator. Each column has a name, a revised title and a position.
A column can be read-only, mandatory or hidden. Hidden columns are not displayed, but users can add them back in form design.
Calculated form columns are defined by an expression. To change a standard form, add your own columns with a prefix.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2025-06-01',
  },
  {
    id: 'dev-calculated-report-columns',
    title: 'Calculated Report Columns',
    body: `A calculated report column displays the result of an expression. Define it in the Report Columns form and write the expression in the Expression/Condition of Column sub-level form.
Report columns can be grouped, summed and hidden. Use the customers report as an example of calculated columns.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2025-06-01',
  },
  {
    id: 'dev-bi-reports',
    title: 'BI Reports',
    body: `BI reports are defined like regular reports and run against the BI database. Users need privileges to the report in the menu.
Large BI reports on customers and sales should be scheduled at night.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2025-06-01',
  },
  {
    id: 'dev-environment',
    title: 'Setting Up the Dev Environment',
    body: `Create a development user in the Users form (System Management > System Maintenance > Users > Users).
In the User Permissions form, give the user the SQL and ODBC permissions and link the user to the tabula group. Members of tabula have full system privileges.
Customize forms and reports only in a development company.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2025-06-01',
  },
  {
    id: 'dev-windbi',
    title: 'WINDBI',
    body: `WINDBI is the SQL development interpreter. Only users with the SQL permission can run queries in it. Use it to check form triggers and to dump forms, reports and procedures.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2025-06-01',
  },
]

/** A real support ticket (customer, ticket number, caller and user name/email replaced). */
const DESIGN_TICKET = `נושא: משתמש עם הרשאת "עיצוב מסמכים" ו"עיצוב מערכת" לא מצליח לעצב מסך (כרטיס לקוח)

פרטי הקריאה

לקוח: חברת דוגמה בע"מ
מספר קריאה: SCI00000001
נפתחה: 17/12/26 06:27
סוג שירות: 011, חוז"ש פריוריטי מסחרית בשכירות
קוד תקלה: 075, מנהל מערכת – עיצוב מתקדם
קוד פעולה: 12, אי הצלחה בהפעלה
פונה: ישראל ישראלי

המשתמש הנבדק

שם: Test User
דוא"ל: test.user@example.com

תיאור התקלה
הלקוח סימן למשתמש את הרשאות העיצוב במסך "הרשאות מערכת למשתמש" (צילום מסך מצורף). למרות זאת המשתמש לא מצליח לעצב מסכים, למשל את כרטיס הלקוח. הלקוח מבקש לדעת מה גורם לכך והאם חסרה הגדרה אצלו.

ההגדרות שמופיעות בצילום (לשונית הרשאות)

מסומנים: עיצוב מערכת, עיצוב מסמכים, משתמש פעיל
לא מסומנים: SQL, ODBC, חסום לייט, ניהול הרשאות, ניהול קבוצת משתמשים, ניהול כלל המשתמשים

שחזור התקלה

מתחברים עם המשתמש Test User.
פותחים את כרטיס הלקוח.
מנסים לעצב את המסך.

תוצאה צפויה: אפשר לעצב את המסך.
תוצאה בפועל: לא ניתן לעצב את המסך.

שאלות לבדיקה

האם יש הרשאה או הגדרה נוספת שנדרשת לעיצוב מסכים, מעבר ל"עיצוב מערכת" ו"עיצוב מסמכים"?
האם המשתמש משויך לקבוצת הרשאות שגוברת על ההגדרות האישיות שלו?
האם עיצוב המסך חסום ברמת החברה או ברמת המסך הספציפי?
האם המשתמש התנתק והתחבר מחדש אחרי שההרשאות עודכנו?

קבצים מצורפים: צילום המסך של הרשאות המשתמש (לכידה.JPG)`

export const EVAL_NOW = new Date('2026-12-17T00:00:00Z')

export const EVAL_DOCS: EvalDoc[] = [
  {
    id: 'smtp-basic-auth',
    title: 'Mail from Priority fails: Microsoft 365 turned off basic SMTP authentication',
    body: `Symptom: documents and invoices sent by mail from Priority fail with "535 5.7.3 Authentication unsuccessful".
Cause: Microsoft 365 disabled basic authentication for SMTP AUTH. Nothing changed on the Priority side.
Fix: in Mail Options switch the mail method to OAuth through Priority Connect, then run Send Test Message as the same user.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2025-11-02',
  },
  {
    id: 'verified-smtp-oauth',
    title: 'חשבוניות לא נשלחות במייל – מעבר ל-OAuth',
    body: `הלקוח קיבל 535 5.7.3 בכל שליחת חשבונית ללקוחות. הסיבה: מיקרוסופט ביטלה את ההזדהות הבסיסית.
הפתרון: הגדרת שיטת דואר OAuth דרך Priority Connect ובדיקה עם Send Test Message.`,
    trustTier: 'verified',
    docType: 'verified_fix',
    updatedAt: '2026-03-10',
  },
  {
    id: 'mail-outlook-method',
    title: 'Mail method: Outlook, SMTP or Priority mail server',
    body: `Only one mail method is active. Defining Outlook as the mail method replaces the previous SMTP definition for everyone.
With Outlook, the Outlook plugin must be installed on every workstation. A user whose laptop has no plugin sends nothing and sees no error.
To check: compare a working and a failing user and look at their mail setup.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2024-06-01',
  },
  {
    id: 'tts-after-upgrade',
    title: 'המשימות המתוזמנות (TTS) לא רצות אחרי שדרוג',
    body: `אחרי שדרוג גרסה, שירות ה-Tabula Task Scheduler עשוי להופיע כ-Running בלי להריץ משימות.
יש לוודא שהותקן העדכון המצטבר (CU) האחרון, שהמשתמש שתחתיו רץ השירות עדיין תקף, ושהוגדרה קבוצת דואר ל-TTS.
הרצה ידנית של משימה אחת בשם משתמש המתזמן מראה את השגיאה האמיתית.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2025-08-20',
  },
  {
    id: 'word-template',
    title: 'Word templates: logo or fields missing after renaming form fields',
    body: `A Word template maps document fields by name. After fields of the invoice form are renamed, the template still points at the old names, so values such as the VAT line disappear.
A broken image path prints as an empty box instead of the logo. HTML printouts are not affected.
Fix: open the template, update the XML mapping to the new field names and re-link the logo image.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2023-04-12',
  },
  {
    id: 'license-sessions',
    title: 'Too many concurrent users or license expired',
    body: `The message appears when the licence count is reached. Stuck sessions of users who closed the browser still count until they time out.
Mobile and API connections may use a different licence type. Named and concurrent licences are counted differently.
Check the list of open sessions in the web interface and end stuck ones.`,
    trustTier: 'vendor',
    docType: 'vendor_doc',
    updatedAt: '2024-01-15',
  },
  {
    id: 'ita-allocation',
    title: 'מספרי הקצאה מרשות המסים – שגיאות נפוצות',
    body: `שגיאה 406 בבקשת מספר הקצאה מעידה בדרך כלל שאסימון ההרשאה פג תוקף. יש לחדש את החיבור לרשות המסים מעת לעת.
בעוסקים מאוחדים (איחוד עוסקים) יש לוודא שהמספר המדווח הוא של העוסק הנכון. ודאו שהגרסה עדיין מאושרת.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2026-01-05',
  },
  {
    id: 'interface-journal',
    title: 'Loading journal entries through an interface: date errors on some lines',
    body: `When a journal entry interface rejects only some lines, check the transaction date and the reference date of those lines.
Lines whose date falls in a closed period or a closed fiscal year are rejected. Use the STACK_ERR table to see the error for each line.
Load the file in a test company and reduce it to one failing line.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2025-02-11',
  },
  {
    id: 'rest-api-auth',
    title: 'REST API: 401 after failed logins, 429 throttling, personal access tokens',
    body: `Since 26.1 an API user is locked after repeated failed logins, and every later call returns 401.
Calls over the fair-use limit return 429. Retry with backoff.
Basic authentication for the API is deprecated: create a personal access token (PAT) for the integration.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2026-09-01',
  },
  {
    id: 'heavy-report',
    title: 'דוח נתקע או איטי מאוד – MAXREPTIME ושאילתות כבדות',
    body: `דוח שרץ על כל השנים יוצר שאילתה כבדה. כשהזמן עובר את MAXREPTIME הדוח נופל.
בענן, שאילתות כבדות מופיעות ברשימת Heavy Query. הריצו עם טווח תאריכים קטן ושמרו מסננים קבועים.`,
    trustTier: 'community',
    docType: 'community',
    updatedAt: '2022-05-30',
  },
  {
    id: 'customer-balances',
    title: 'דוח יתרות לקוחות – פרמטרים',
    body: `הדוח יתרות לקוחות מציג את יתרת כל לקוח לפי תאריך. ניתן לסנן לפי סוכן, ענף ותאריך.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2021-03-01',
  },
  {
    id: 'privileges-lines',
    title: 'User can open a form but its lines are empty: sub-level privileges',
    body: `Privileges are granted per form, including each sub-level form. A user who can open Purchase Orders but sees no order lines is missing the privilege for the lines sub-level.
Data privileges by warehouse also hide lines of warehouses the user may not see.
Copying privileges from another user copies the form privileges but not always the data privileges.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2024-10-10',
  },
  {
    id: 'odbc-80040e14',
    title: 'Backup report fails with 80040e14',
    body: `Running the backup report ends with error 80040e14. The database user lacks rights on the backup folder, or a column type changed.
Fix the folder rights and rerun the report.`,
    trustTier: 'community',
    docType: 'community',
    updatedAt: '2019-07-07',
  },
  // Distractors: share generic ticket words, answer nothing above.
  {
    id: 'labels',
    title: 'Printing labels',
    body: `Set the label printer in the printer definitions form and restart the client. Labels print from the documents form.`,
    trustTier: 'community',
    docType: 'community',
    updatedAt: '2020-02-02',
  },
  {
    id: 'vat-report',
    title: 'דוח מע"מ לפי תקופת דיווח',
    body: `הדוח מקבץ חשבוניות של לקוחות וספקים לפי תקופת הדיווח. משתמשים בענן מריצים אותו מהתפריט הראשי.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2026-06-01',
  },
  {
    id: 'release-25-1',
    title: 'What is new in version 25.1',
    body: `Version 25.1 brings a new web interface for users, faster reports, invoices with QR codes, mail improvements and cloud monitoring.
Users can now save report filters. Upgrade notes: install the latest client on every workstation.`,
    trustTier: 'official',
    docType: 'release_note',
    updatedAt: '2025-01-20',
  },
  {
    id: 'release-24-1-he',
    title: 'מה חדש בגרסה 24.1',
    body: `בגרסה 24.1: משתמשים יכולים לשלוח חשבוניות ללקוחות ישירות מהמסך, דוחות חדשים בענן, ושיפורים בממשקים.
אחרי השדרוג מומלץ לעדכן את כל התחנות.`,
    trustTier: 'official',
    docType: 'release_note',
    updatedAt: '2024-02-01',
  },
  {
    id: 'define-users',
    title: 'Defining users and copying a user',
    body: `New users are defined in the Users form. Copying a user copies the user group and the form privileges. Check data privileges separately after copying.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2023-09-09',
  },
  {
    id: 'mail-overview-he',
    title: 'שליחת מסמכים במייל מפריוריטי – סקירה',
    body: `ניתן לשלוח כל מסמך ללקוחות במייל ישירות מהמסך. המשתמשים בוחרים כתובת, והמערכת מצרפת את המסמך כקובץ.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2022-11-11',
  },
  {
    id: 'credit-cards',
    title: 'Credit card clearing errors',
    body: `Clearing fails when the terminal number is wrong or the card expired. Users see the clearing error in the payments form.`,
    trustTier: 'vendor',
    docType: 'vendor_doc',
    updatedAt: '2025-05-05',
  },
  {
    id: 'price-lists',
    title: 'תוכנית עדכון מחירונים',
    body: `התוכנית מעדכנת את מחירי הפריטים בכל המחירונים לפי אחוז. יש להריץ אותה מחוץ לשעות העבודה.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2023-03-03',
  },
  {
    id: 'interfaces-general',
    title: 'Form load interfaces: overview',
    body: `An interface loads rows from a file or a load table into a form. Errors of the last run are shown in the interface errors report.`,
    trustTier: 'official',
    docType: 'dev_doc',
    updatedAt: '2024-04-04',
  },
  {
    id: 'web-login',
    title: 'Web interface login problems',
    body: `If users cannot log in to the web interface, clear the browser cache and check the password policy. Users are locked after too many failed attempts.`,
    trustTier: 'community',
    docType: 'community',
    updatedAt: '2021-08-08',
  },
  {
    id: 'inventory-count',
    title: 'ספירת מלאי במחסנים',
    body: `ספירת מלאי מתבצעת לכל מחסן בנפרד. משתמשים עם הרשאה למחסן מזינים את הכמויות בשורות הספירה.`,
    trustTier: 'official',
    docType: 'faq',
    updatedAt: '2024-12-12',
  },
  ...DEV_PORTAL,
  ...GUIDE_FILES.map(guide),
]

export const EVAL_TICKETS: EvalTicket[] = [
  {
    name: '20 design privileges, real ticket form (he)',
    text: DESIGN_TICKET,
    expected: ['guide-privileges.he', 'guide-privileges.en'],
    real: true,
  },
  {
    // The browser extension and Analytics: the Analytics-access section of the reports guide, or the browser
    // section of the Web guide. Not the mail guides (Microsoft, workstation, install) or the error-messages guide.
    name: '23 Web Extension / Analytics, real ticket form (en)',
    text: ticketFile('web-extension-analytics.en.txt'),
    expected: ['guide-reports.en', 'guide-reports.he', 'guide-web-vs-windows.en', 'guide-web-vs-windows.he'],
    real: true,
  },
  {
    // Export to Excel crashes the Windows client: the reports guide (export to Excel) or the Windows-client
    // guide. Not the load-interfaces guide ("ממשק/אופיס" is the fault code's name).
    name: '24 Excel export crash, real ticket form (he)',
    text: ticketFile('excel-export-crash.he.txt'),
    expected: ['guide-reports.he', 'guide-reports.en', 'guide-web-vs-windows.he', 'guide-web-vs-windows.en'],
    real: true,
  },
  {
    // A macro recorded in the Windows client cannot be re-recorded in the Web interface: only the Web vs
    // Windows guide. Not "interfaces and data load" (matched on "ממשק") or "error messages".
    name: '25 Web macro recording, real ticket form (he)',
    text: ticketFile('web-macro-recording.he.txt'),
    expected: ['guide-web-vs-windows.he', 'guide-web-vs-windows.en'],
    real: true,
  },
  { name: '21 vague (en), no answer', text: 'Priority is not working well since the update. Please fix ASAP.', expected: [] },
  { name: '22 vague (he), no answer', text: 'המערכת לא עובדת טוב מאז אתמול, תטפלו בבקשה', expected: [] },
  {
    name: '1 email basic-auth (he)',
    text: 'היי, מאז הבוקר כל החשבוניות שאנחנו שולחים ללקוחות מפריוריטי לא יוצאות. מקבלים הודעה: "535 5.7.3 Authentication unsuccessful". לא שינינו כלום אצלנו. גרסה 25.1 בענן. זה קורה לכל המשתמשים. דחוף, סוף חודש!',
    expected: ['smtp-basic-auth', 'verified-smtp-oauth', 'guide-email.en'],
  },
  {
    name: '2 email outlook (en)',
    // guide-email.en (added later) has a section on the Outlook mail method.
    text: "Since yesterday some users can send documents by mail and some can't. The ones who can't see nothing at all, no error. We set up Outlook on the new laptops last week because a consultant said it's better. Priority 24.1 on-prem, Windows client.",
    expected: ['mail-outlook-method', 'guide-email.en'],
  },
  {
    name: '3 TTS after upgrade (he)',
    text: 'אחרי השדרוג לגרסה 25.0 בשבוע שעבר, המשימות המתוזמנות הפסיקו לרוץ. השירות TTS מופיע כ-Running ב-Services אבל שום דבר לא קורה. גם המיילים האוטומטיים ללקוחות על חובות לא יוצאים. התקנה מקומית.',
    expected: ['tts-after-upgrade', 'guide-procedures.he'],
  },
  {
    name: '4 Word template (en)',
    text: 'The customer invoice printout via Word template suddenly shows an empty box where our logo used to be, and the VAT line is missing. HTML printout looks fine. We renamed a few fields in the invoice form last month. Version 23.1.',
    expected: ['word-template', 'guide-printing.he'],
  },
  {
    name: '5 licence (mixed)',
    text: 'משתמשים מקבלים בכניסה: "Too many concurrent users or license expired". אבל יש לנו 25 רישיונות ומחוברים רק 12. חלק מהמשתמשים עובדים גם מהמובייל. Web interface.',
    expected: ['license-sessions', 'guide-login-licence.he'],
  },
  {
    name: '6 allocation numbers (he)',
    text: 'לא מצליחים לקבל מספרי הקצאה לחשבוניות מעל הסף. מקבלים שגיאה 406 מרשות המסים. בחודש שעבר זה עבד. ההרשאה חוברה לפני כמה חודשים. גרסה 24.1.',
    expected: ['ita-allocation'],
  },
  {
    name: '7 journal interface (en)',
    text: "Our monthly journal entry import from the payroll system fails. The interface report shows errors only on about 40 of 900 lines. The file looks identical to last month's. Error mentions transaction date. 25.1 cloud.",
    expected: ['interface-journal'],
  },
  {
    name: '8 REST API (en)',
    text: 'Our e-commerce integration started failing tonight. First we got HTTP 429, then 401 for every call. We use basic auth with the API user. Nothing changed on our side. Priority cloud 26.1.',
    expected: ['rest-api-auth', 'guide-login-licence.he'],
  },
  {
    name: '9 slow report (he)',
    text: 'הדוח "יתרות לקוחות" נתקע כבר שבוע, לפעמים 10 דקות ואז נופל. לפני זה לקח חצי דקה. רק אצל ההנהלה, שמריצים על כל השנים. ענן.',
    expected: ['heavy-report', 'customer-balances', 'guide-reports.he', 'guide-reports.en'],
  },
  {
    name: '10 privileges (en)',
    text: "A new warehouse user can open Purchase Orders but the order lines are empty for her, while her manager sees them. She was copied from another user's privileges. 24.0.",
    expected: ['privileges-lines', 'define-users', 'guide-privileges.he', 'guide-privileges.en'],
  },
  {
    name: '11 code in Hebrew (he)',
    text: 'שלום, יש שגיאה 80040e14 כשמריצים את דוח הגיבוי. תודה',
    expected: ['odbc-80040e14'],
  },
  {
    name: '12 privileges, Hebrew ticket -> English article',
    text: 'משתמש חדש לא רואה את השורות בהזמנת רכש, ההרשאות שלו הועתקו ממשתמש אחר',
    expected: ['privileges-lines', 'define-users', 'guide-privileges.he', 'guide-privileges.en'],
  },
  {
    name: '13 TTS, English ticket -> Hebrew article',
    text: 'Scheduled tasks stopped running after we upgraded. The TTS service shows as running.',
    expected: ['tts-after-upgrade', 'guide-procedures.he'],
  },
  {
    name: '14 journal interface, Hebrew ticket -> English article',
    text: 'הממשק לטעינת פקודות יומן נכשל בחלק מהשורות, השגיאה מדברת על התאריך',
    expected: ['interface-journal'],
  },
  {
    name: '15 API (he)',
    text: 'ה-API מחזיר 401 לכל קריאה, לפני זה קיבלנו 429',
    expected: ['rest-api-auth', 'guide-login-licence.he'],
  },
  {
    name: '16 Word logo (en, short)',
    text: 'Invoice Word template prints an empty box instead of the logo',
    expected: ['word-template', 'guide-printing.he'],
  },
  {
    name: '17 long noisy thread, code buried (he)',
    text: `---------- Forwarded message ---------
מאת: דנה, מנהלת חשבונות
שלום רב, בהמשך לשיחתנו מהבוקר, מצרפת שוב את הפרטים. אנחנו עובדים עם המערכת כבר שנים ותמיד היינו מרוצים.
בשבוע שעבר עברנו משרד, והחלפנו גם את המדפסות. הכל עובד חוץ מדבר אחד.
כשמריצים את דוח הגיבוי מקבלים 80040e14 והוא נעצר. ניסינו שוב אחרי הפעלה מחדש של השרת.
בברכה, דנה
הודעה זו מכילה מידע חסוי. אם קיבלת אותה בטעות אנא מחק אותה והודע לשולח.`,
    expected: ['odbc-80040e14'],
  },
  {
    name: '18 Outlook, Hebrew ticket -> English article',
    text: 'אחרי שהגדרנו Outlook במחשבים החדשים חלק מהמשתמשים לא מצליחים לשלוח מסמכים במייל, ואין שום הודעת שגיאה',
    expected: ['mail-outlook-method', 'guide-email.en', 'mail-overview-he'],
  },
  {
    name: '19 licences (he)',
    text: 'המערכת אומרת שאין מספיק רישיונות למרות שרוב המשתמשים בכלל לא מחוברים',
    expected: ['license-sessions', 'guide-login-licence.he'],
  },
]
