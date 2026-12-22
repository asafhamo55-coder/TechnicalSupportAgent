import type { TaxonomyKey } from '@/lib/ai/schemas'

/**
 * Evaluation set for the instant (rules) panel: realistic tickets with the area a support person would
 * file them under. `docs` = the 12 tickets in docs/test-tickets.md; `extra` = written to cover the areas
 * Asaf sees most (printing, BPM statuses, privileges, Excel loads, reports, procedures, invoices,
 * inventory, email, web client, login/licence, API, upgrades); `holdout` = written after the rules were
 * tuned and never used to tune them, so their score shows how well the rules generalise.
 *
 * `accept` lists other answers that are also right (a vague ticket may get no area at all).
 */
export type EvalTicket = {
  id: string
  set: 'docs' | 'extra' | 'holdout'
  text: string
  expected: TaxonomyKey
  accept?: (TaxonomyKey | null)[]
}

const t = (id: string, set: EvalTicket['set'], expected: TaxonomyKey, text: string, accept?: (TaxonomyKey | null)[]): EvalTicket => ({
  id,
  set,
  expected,
  text,
  accept,
})

/** A real-style Priority ticket: header block (contact lines must not count), then the description. */
const withHeader = (subject: string, fault: string, description: string) =>
  `נושא: ${subject}\n\nפרטי הקריאה\n\nלקוח: לקוח לדוגמה בע"מ\nמספר קריאה: SCI00000001\nנפתחה: 17/12/26 06:27\nסוג שירות: 011, חוז"ש פריוריטי מסחרית בשכירות\nקוד תקלה: ${fault}\nקוד פעולה: 12, אי הצלחה בהפעלה\nפונה: פונה לדוגמה\n\nהמשתמש הנבדק\n\nשם: User Example\nדוא"ל: user@example.co.il\nטלפון: 050-0000000\n\nתיאור התקלה\n${description}`

export const EVAL_TICKETS: EvalTicket[] = [
  // --- docs/test-tickets.md ---
  t('doc-1', 'docs', 'email', 'היי, מאז הבוקר כל החשבוניות שאנחנו שולחים ללקוחות מפריוריטי לא יוצאות. מקבלים הודעה: "535 5.7.3 Authentication unsuccessful". לא שינינו כלום אצלנו. גרסה 25.1 בענן. זה קורה לכל המשתמשים. דחוף, סוף חודש!'),
  t('doc-2', 'docs', 'email', "Since yesterday some users can send documents by mail and some can't. The ones who can't see nothing at all, no error. We set up Outlook on the new laptops last week because a consultant said it's better. Priority 24.1 on-prem, Windows client."),
  t('doc-3', 'docs', 'tts', 'אחרי השדרוג לגרסה 25.0 בשבוע שעבר, המשימות המתוזמנות הפסיקו לרוץ. השירות TTS מופיע כ-Running ב-Services אבל שום דבר לא קורה. גם המיילים האוטומטיים ללקוחות על חובות לא יוצאים. התקנה מקומית.'),
  t('doc-4', 'docs', 'printing', 'The customer invoice printout via Word template suddenly shows an empty box where our logo used to be, and the VAT line is missing. HTML printout looks fine. We renamed a few fields in the invoice form last month. Version 23.1.'),
  t('doc-5', 'docs', 'licensing', 'משתמשים מקבלים בכניסה: "Too many concurrent users or license expired". אבל יש לנו 25 רישיונות ומחוברים רק 12. חלק מהמשתמשים עובדים גם מהמובייל. Web interface.'),
  t('doc-6', 'docs', 'tax_authority', 'לא מצליחים לקבל מספרי הקצאה לחשבוניות מעל הסף. מקבלים שגיאה 406 מרשות המסים. בחודש שעבר זה עבד. ההרשאה חוברה לפני כמה חודשים. גרסה 24.1.'),
  t('doc-7', 'docs', 'interfaces', "Our monthly journal entry import from the payroll system fails. The interface report shows errors only on about 40 of 900 lines. The file looks identical to last month's. Error mentions transaction date. 25.1 cloud."),
  t('doc-8', 'docs', 'api', 'Our e-commerce integration started failing tonight. First we got HTTP 429, then 401 for every call. We use basic auth with the API user. Nothing changed on our side. Priority cloud 26.1.'),
  t('doc-9', 'docs', 'performance', 'הדוח "יתרות לקוחות" נתקע כבר שבוע, לפעמים 10 דקות ואז נופל. לפני זה לקח חצי דקה. רק אצל ההנהלה, שמריצים על כל השנים. ענן.'),
  t('doc-10', 'docs', 'privileges', "A new warehouse user can open Purchase Orders but the order lines are empty for her, while her manager sees them. She was copied from another user's privileges. 24.0."),
  t('doc-11', 'docs', 'database', 'Fwd: Fwd: urgent\nשלום רב, ראו למטה.\nבברכה, דני 050-1234567 dani@example.co.il\n-----\nקיבלנו 80040e14 when running the backup report הלילה.\nהודעה זו חסויה ומיועדת לנמען בלבד.'),
  t('doc-12', 'docs', 'upgrades', 'Priority is not working well since the update. Please fix ASAP.', [null]),

  // --- extra: realistic tickets across the common areas ---
  t('print-he', 'extra', 'printing', 'כשמדפיסים תעודת משלוח, המסמך יוצא חתוך בצד ימין והלוגו לא מופיע. בתצוגה מקדימה הכול נראה תקין. ניסינו מכמה מחשבים. גרסה 23.0.'),
  t('print-en', 'extra', 'printing', 'When we save a sales order as PDF the Hebrew text comes out reversed and the totals column is cut off. On paper it looks fine.'),
  t('bpm-he', 'extra', 'bpm', "הזמנת הרכש לא עוברת לסטטוס 'מאושרת' למרות שהמנהל אישר. הכפתור של שינוי הסטטוס אפור. בהזמנות אחרות זה עובד."),
  t('bpm-en', 'extra', 'bpm', 'When a sales order moves to Approved, the rule that should notify the salesperson stopped firing. Other transitions behave normally.'),
  t('inventory-he', 'extra', 'bpm', 'תעודת העברה בין מחסנים נתקעת בטיוטה ואי אפשר להפוך אותה לסופית. מופיעה הודעה שהמסמך לא במצב שמאפשר סגירה.'),
  t('priv-he', 'extra', 'privileges', 'עובדת חדשה במחלקת כספים לא רואה את מסך חשבוניות ספק בתפריט. לעובדת השנייה באותה מחלקה הוא מופיע. שייכנו אותה לאותה קבוצה לפני יומיים.'),
  t('priv-en', 'extra', 'privileges', "User DANA gets 'You are not authorized to run this program' when opening Customer Balances. Her colleague can run it."),
  t('excel-he', 'extra', 'interfaces', 'כשאני מנסה לטעון פריטים מקובץ אקסל, חלק מהשורות לא נקלטות ואין שום הודעה. בחודש שעבר זה עבד עם אותו קובץ.'),
  t('excel-en', 'extra', 'interfaces', "Loading customers from an Excel file fails at row 12 with 'value does not match column type'. Nothing after that row gets loaded."),
  t('report-he', 'extra', 'reports', 'בדוח מכירות לפי סוכן הסכומים לא תואמים לכרטסת. חסרות חשבוניות מהחודש האחרון. ניסינו עם טווח תאריכים אחר.'),
  t('report-en', 'extra', 'reports', "The sales-by-agent report shows totals that don't match the general ledger. Some invoices from last month are missing from it."),
  t('inventory-report-he', 'extra', 'inventory', 'יתרות המלאי בדוח מלאי לפי מחסן לא תואמות לספירה שעשינו. בכרטסת הפריט הכמות נכונה.', ['reports']),
  t('proc-he', 'extra', 'performance', 'הפרוצדורה של סגירת מלאי חודשית רצה כבר שעתיים ולא מסתיימת. בדרך כלל זה לוקח רבע שעה.'),
  t('proc-en', 'extra', 'upgrades', "After installing the latest CU our custom procedures fail to compile with 'unresolved symbol'. Before the update everything worked."),
  t('invoice-tax-he', 'extra', 'tax_authority', 'חשבונית ישראל: מקבלים שגיאה 401 כשמבקשים מספר הקצאה לחשבונית מס. אתמול זה עבד.'),
  t('invoice-mail-en', 'extra', 'email', "Invoices we send from Priority land in customers' spam folders since we changed our domain last week."),
  t('mail-he', 'extra', 'email', 'לקוחות לא מקבלים את הדוחות שאנחנו שולחים בדואר מפריוריטי. בתיבת הדואר היוצא הם מסומנים כנשלחו. החלפנו ספק לפני שבוע.'),
  t('web-he', 'extra', 'web_interface', 'בממשק הוובי המסכים נפתחים לבנים ולא מופיע כלום. בכרום. במחשב אחר עם אדג׳ זה עובד. ניקינו היסטוריה.'),
  t('web-en', 'extra', 'web_interface', "In Priority Web, since the browser updated, the attachments button does nothing and pop-ups are blocked. Clearing the cache didn't help."),
  t('login-he', 'extra', 'login', "משתמש לא מצליח להיכנס למערכת, מקבל 'שם משתמש או סיסמה שגויים' למרות שאיפסנו לו. משתמשים אחרים נכנסים."),
  t('licence-en', 'extra', 'licensing', 'We bought 5 more seats last week but users still get the message that the maximum number of users has been reached.'),
  t('api-en', 'extra', 'api', 'Our webshop calls the OData endpoint to create orders and since this morning every POST returns 500 Internal Server Error. GET requests work.'),
  t('api-he', 'extra', 'api', 'הממשק שלנו מול האתר מקבל שגיאת 401 בכל קריאה ל-API מאז שהחלפנו סיסמה למשתמש הממשק.'),
  t('upgrade-he', 'extra', 'upgrades', 'אחרי העדכון לגרסה 25.1 מסך הזמנות לקוח מציג שגיאה כשפותחים אותו. לפני העדכון עבד בלי בעיה.'),
  t('tts-en', 'extra', 'tts', "The nightly job that sends overdue reminders to customers hasn't run for three days. Nothing in the log."),

  // --- real ticket from Asaf (anonymised) and variants with the same header block ---
  t(
    'real-design-he',
    'extra',
    'form_design',
    withHeader(
      'משתמש עם הרשאת "עיצוב מסמכים" ו"עיצוב מערכת" לא מצליח לעצב מסך (כרטיס לקוח)',
      '075, מנהל מערכת – עיצוב מתקדם',
      'הלקוח סימן למשתמש את הרשאות העיצוב במסך "הרשאות מערכת למשתמש" (צילום מסך מצורף). למרות זאת המשתמש לא מצליח לעצב מסכים, למשל את כרטיס הלקוח. הלקוח מבקש לדעת מה גורם לכך והאם חסרה הגדרה אצלו.\n\nההגדרות שמופיעות בצילום (לשונית הרשאות)\n\nמסומנים: עיצוב מערכת, עיצוב מסמכים, משתמש פעיל\nלא מסומנים: SQL, ODBC, חסום לייט, ניהול הרשאות, ניהול קבוצת משתמשים, ניהול כלל המשתמשים\n\nשחזור התקלה\n\nמתחברים עם המשתמש User Example.\nפותחים את כרטיס הלקוח.\nמנסים לעצב את המסך.\n\nתוצאה צפויה: אפשר לעצב את המסך.\nתוצאה בפועל: לא ניתן לעצב את המסך.\n\nשאלות לבדיקה\n\nהאם יש הרשאה או הגדרה נוספת שנדרשת לעיצוב מסכים, מעבר ל"עיצוב מערכת" ו"עיצוב מסמכים"?\nהאם המשתמש משויך לקבוצת הרשאות שגוברת על ההגדרות האישיות שלו?\nהאם עיצוב המסך חסום ברמת החברה או ברמת המסך הספציפי?\nהאם המשתמש התנתק והתחבר מחדש אחרי שההרשאות עודכנו?\n\nקבצים מצורפים: צילום המסך של הרשאות המשתמש (לכידה.JPG)',
    ),
    ['privileges'],
  ),
  t('hdr-email-he', 'extra', 'email', withHeader('חשבוניות לא נשלחות ללקוחות במייל', '031, דואר אלקטרוני', 'מאז אתמול כל שליחה של חשבונית במייל נכשלת. מופיעה ההודעה "535 5.7.139 Authentication unsuccessful". שאר המערכת עובדת.')),
  t('hdr-print-he', 'extra', 'printing', withHeader('הלוגו לא מופיע בהדפסת חשבונית מס', '040, הדפסות ועיצוב מסמכים', 'בהדפסה של חשבונית מס הלוגו של החברה לא מופיע, והכתובת בתחתית חתוכה. בתצוגה מקדימה זה נראה תקין.')),
  t('hdr-login-he', 'extra', 'login', withHeader('משתמש ננעל ולא מצליח להתחבר', '010, כניסה למערכת', 'המשתמש הקליד סיסמה שגויה כמה פעמים, ועכשיו גם עם הסיסמה הנכונה הוא לא מצליח להיכנס למערכת. משתמשים אחרים נכנסים.')),
  t('hdr-inventory-he', 'extra', 'inventory', withHeader('יתרה שלילית במלאי במחסן ראשי', '052, לוגיסטיקה – מלאי', 'בפריט 1001 מופיעה יתרה שלילית במחסן הראשי, למרות שבספירה האחרונה היו 40 יחידות. לא היו משלוחים גדולים.')),
  t('hdr-bpm-he', 'extra', 'bpm', withHeader('הזמנת רכש לא עוברת לסטטוס מאושרת', '060, BPM – סטטוסים', 'כשהמנהל מנסה להעביר הזמנת רכש לסטטוס "מאושרת" מופיעה ההודעה "אין אפשרות לשנות סטטוס". בשבוע שעבר זה עבד.')),
  t(
    'hdr-priv-en',
    'extra',
    'privileges',
    'Subject: New user cannot see the Price Lists menu\nCustomer: Example Ltd\nTicket: SCI00000002\nContact: Example Contact\nEmail: contact@example.com\nPhone: 03-0000000\n\nDescription\nA new sales user does not see Price Lists in her menu. Her manager, in the same privilege group, sees it.',
  ),

  // --- real ticket 2 (anonymised): Web Extension will not install, so Analytics is unreachable; plus variants ---
  t('real-extension-en', 'extra', 'browser_extension', 'Ticket details\n\nCustomer: Example Customer S.R.L. (the call is currently under Other Customer SRL and should be moved)\nService call: SC100000001\nOpened: 17/12/26 04:14\nReported by: Support Partner (support@example.ro), Partner Consultant, Priority Consultant\n\nIssue description\nThe customer cannot access the Analytics feature in Priority.\n\nWhat the partner has already checked\n\nOn the partner\'s own workstation, Analytics works. They tested with the tabula user and with the customer\'s own user.\nThe Priority Plug-in installs successfully on the customer side.\nThe Priority Web Extension fails to install in both Microsoft Edge and Google Chrome.\n\nError / behavior\nWhen the customer tries to install the Priority Web Extension, the browser shows a warning. The warning says the extension no longer meets Microsoft Edge standards and may be removed soon.\n\nExpected result: The Web Extension installs and the customer can access Analytics.\nActual result: The extension cannot be installed and Analytics is not accessible.\n\nRequest\n\nFind out why the Priority Web Extension cannot be installed on Edge and Chrome, and advise how to fix it.\nAdministrative: transfer service call SC100000001 from Other Customer SRL to Example Customer S.R.L.\nAdministrative: enable the account support@example.ro to open service calls for Example Customer S.R.L.\n\nAttachments: AST1.png, AST2.png, AST3.png', ['web_interface']),
  t('ext-he', 'extra', 'browser_extension', 'הלקוח לא מצליח להתקין את התוסף Priority Web Extension בכרום. מופיעה ההודעה שהתוסף לא עומד בתקנים של הדפדפן ועלול להיות מוסר בקרוב. בלי התוסף אין גישה ל-Analytics.'),
  t('plugin-en', 'extra', 'browser_extension', 'The Priority Plug-in cannot be installed on the new Windows 11 laptops; the installer stops halfway with no message. On the old laptops it works.'),
  t('ext-update-en', 'extra', 'browser_extension', "Since the Chrome update last week, Analytics opens a blank page. The Web Extension icon shows 'This extension is no longer supported'."),
  t('analytics-numbers-en', 'extra', 'reports', "The Analytics dashboard shows monthly sales totals that don't match the sales report for the same month.", [null]),

  // --- real ticket 3 (anonymised): the Windows client crashes when exporting to Excel; plus variants ---
  t('real-crash-export-he', 'extra', 'office_export', 'נושא: Priority ERP קורס בייצוא לאקסל ("Priority ERP has stopped working")\n\nפרטי הקריאה\n\nלקוח: לקוח לדוגמה בע"מ\nמספר קריאה: SCI00000003\nנפתחה: 17/12/26 09:53\nסוג קריאה: טכני\nסוג שירות: 001, חוזה שירות פריוריטי\nקוד תקלה: 811, ממשק/אופיס – בעיה בהעברה לאקסל\nקוד פעולה: 12, אי הצלחה בהפעלה\nפונה: ישראל, user@example.com, 050-0000000\n\nתיאור התקלה\nלפי הלקוח, משתמש במחלקת הנהלת חשבונות מנסה לייצא נתונים לאקסל, ואז Priority קורס.\n\nהודעת השגיאה\nמופיעה הודעה של Windows:\n"Priority ERP has stopped working – Windows can check online for a solution to the problem"\n\nסביבה: הקריסה קורית בממשק Windows של Priority (Priority ERP), לא בממשק ה-Web.\n\nשחזור התקלה\n\nמתחברים עם המשתמש של הנהלת החשבונות.\nמייצאים נתונים ממסך לאקסל.\n\nתוצאה צפויה: הנתונים נפתחים בקובץ אקסל.\nתוצאה בפועל: Priority קורס ומופיעה הודעת השגיאה.\n\nפרטים שחסרים וצריך לבקש מהלקוח\n\nמאיזה מסך ניסו לייצא, ובערך כמה רשומות.\nהאם הקריסה קורית אצל משתמש אחד בלבד, או גם אצל משתמשים ועמדות אחרים.\nגרסת Office וגרסת Windows בעמדה.\nהפרטים הטכניים מתוך "View problem details" בחלון השגיאה.\n\nקבצים מצורפים: צילום מסך של הודעת השגיאה'),
  t('crash-export-en', 'extra', 'office_export', "The Priority Windows client crashes with 'Priority ERP has stopped working' every time the sales manager exports the Customers screen to Excel. Other users export fine."),
  t('export-empty-he', 'extra', 'office_export', 'כשמייצאים את דוח המכירות לאקסל, הקובץ נפתח ריק. ממשק Windows, Office 2016.', ['reports']),
  t('load-interface-he', 'extra', 'interfaces', 'ממשק הטעינה של הזמנות מאקסל נכשל בשורה 12 עם שגיאה על מק"ט שלא קיים. שאר השורות נקלטו.'),

  // --- real ticket 4 (anonymised): a macro that worked in the Windows client cannot be recorded in Web; plus variants ---
  t('real-macro-parity-he', 'extra', 'web_interface', 'נושא: בממשק ה-Web אי אפשר להקליט מחדש מקרו שעבד בממשק החלונאי (ההקלטה לא נעצרת והמקרו לא נשמר)\n\nפרטי הקריאה\n\nפונה: ישראלה, שותף לדוגמה תמיכה (support@example.com)\nנפתחה: 16/12/26 09:42\nגרסה: 26.1\nהתקלה שוחזרה בהתקנה סטנדרטית של גרסה 26.1\n\nתיאור התקלה\nללקוח יש מקרו שעבד תקין בממשק החלונאי. אחרי המעבר לממשק ה-Web אי אפשר להקליט אותו מחדש. בסוף ההקלטה אי אפשר לעצור אותה, ולכן המקרו לא נשמר.\n\nשלבי המקרו\n\nמתחילים במסך פק"עות.\nנכנסים לתוך מק"ט במסך מוצרים.\nמעתיקים נספחים באמצעות אחסון תאים.\nחוזרים למסך פק"עות.\nמדביקים את הנספחים במסך הבן "נספחים".\n\nתוצאה צפויה: אפשר לעצור את ההקלטה, המקרו נשמר ועובד בממשק ה-Web כמו בממשק החלונאי.\nתוצאה בפועל: אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.\n\nהדגמה: https://example.com/f/demo-video\n\nבקשה\nלבדוק למה אי אפשר להקליט ולשמור את המקרו בממשק ה-Web. הלקוח מצפה שמקרו שעבד בממשק החלונאי יעבוד גם בממשק ה-Web.\n\nסטטוס: ב-17/12/26 נשלחה לפונה הודעה שהנושא נבדק ושהתיעוד שהעבירה יעזור בבדיקה.'),
  t('parity-print-en', 'extra', 'web_interface', 'The delivery note print works in the Windows client but not in the Web interface: the Print button does nothing. Reproduced on a standard 25.1 install.', ['printing']),
  t('macro-web-he', 'extra', 'web_interface', 'אחרי המעבר לממשק ה-Web המקרו שהקלטנו לא רץ בכלל. בממשק החלונאי הוא עבד בלי בעיה.'),
  t('macro-privilege-he', 'extra', 'privileges', "מקרו שהקלטנו בממשק Windows נעצר באמצע עם הודעה 'אין הרשאה למסך הזמנות'. אצל המנהל הוא רץ עד הסוף."),

  // --- real ticket 5 (anonymised): every API call returns 400 "API cannot run under the current user's licence type"; plus variants ---
  t('real-api-licence-he', 'extra', 'api', withHeader('קריאות API נכשלות בשגיאה 400', '07, ממשקים', 'הממשק שלנו מול Priority נכשל. כל קריאה ל-API מחזירה שגיאה 400 עם ההודעה: "לא ניתן להפעיל API במסגרת סוג הרשיון של המשתמש הנוכחי". גרסה 24.1.')),
  t('api-licence-en', 'extra', 'api', 'Our integration fails: every call returns HTTP 400 with "API cannot be run under the license type of the current user". It worked until we switched it to a new user.'),
  t('api-400-data-en', 'extra', 'api', 'Creating a sales order through the REST API returns 400 Bad Request with an InterfaceErrors message about a missing customer number.'),
  t('qty-400-he', 'extra', 'inventory', 'אחרי ספירת מלאי הכמות של הפריט במחסן הראשי מראה 400 יחידות, אבל בפועל יש 40.', [null]),

  // --- holdout: written after tuning; do not add rules just to fix these ---
  t('ho-print-en', 'holdout', 'printing', 'Labels from the shipping screen print on the wrong printer since we replaced the warehouse PC. Everyone else prints fine.'),
  t('ho-bpm-he', 'holdout', 'bpm', 'כשמשנים סטטוס של קריאת שירות ל"סגורה" מקבלים הודעה שחסר שדה חובה, אבל השדה מלא.'),
  t('ho-priv-en', 'holdout', 'privileges', 'Our new accountant cannot see the Bank Reconciliation form in her menu. Same privilege group as the other accountant, who sees it.'),
  t('ho-excel-en', 'holdout', 'interfaces', 'We import price lists from a CSV every Monday. This week half the parts were skipped without any message.'),
  t('ho-report-en', 'holdout', 'reports', 'The aged receivables report is showing customers twice and the totals are doubled. Started after we added a new branch.'),
  t('ho-mail-he', 'holdout', 'email', 'הצעות מחיר שנשלחות במייל מגיעות ללקוח בלי הקובץ המצורף. המייל עצמו מגיע.'),
  t('ho-login-en', 'holdout', 'login', 'Since we turned on SSO with Azure AD, half the team gets a blank page after the Microsoft sign-in and never get into Priority.'),
  t('ho-api-en', 'holdout', 'api', 'The webhook that should fire when an order is created is not reaching our endpoint. Nothing in our server logs.'),
  t('ho-upgrade-en', 'holdout', 'upgrades', 'We upgraded from 23.0 to 24.1 over the weekend and now three of our customized screens show "form not found".'),
  t('ho-perf-he', 'holdout', 'performance', 'פתיחת מסך הזמנות לקוח לוקחת חצי דקה, ולפעמים יותר. זה לכל המשתמשים מאז יום ראשון.'),
  t('ho-web-he', 'holdout', 'web_interface', 'בדפדפן אדג׳ לא נפתחים קבצים מצורפים, יוצא חלון ריק. בכרום אותו דבר עובד.'),
  t('ho-print-he', 'holdout', 'printing', 'החשבונית שמודפסת מהמערכת יוצאת בלי החתימה הדיגיטלית בתחתית. כשמפיקים אותה מחדש זה אותו דבר.'),
  t('ho-tts-he', 'holdout', 'tts', 'הדוח שאמור לצאת אוטומטית כל בוקר בשש לא רץ מאז יום שלישי. כשמריצים אותו ידנית הוא עובד.'),
  t('ho-licence-he', 'holdout', 'licensing', 'קנינו עוד שני משתמשים אבל המערכת עדיין לא נותנת להכניס משתמש חדש, אומרת שהגענו למכסה.'),
  t('ho-excel-he', 'holdout', 'interfaces', 'ניסינו לקלוט הזמנות מגיליון אקסל ששלח לנו הספק, והמערכת מסרבת: שגיאה בעמודת התאריך.'),
  t('ho-login-he', 'holdout', 'login', 'המשתמש של רונית ננעל אחרי כמה ניסיונות, ועכשיו גם אחרי איפוס היא לא מצליחה להתחבר.'),
  t('ho-bpm-en', 'holdout', 'bpm', 'Purchase requisitions above 10,000 should go to the CFO for approval, but since Monday they skip straight to Approved.'),
  t('ho-tax-en', 'holdout', 'tax_authority', 'We are not getting allocation numbers from the Israeli Tax Authority for invoices above the threshold; the request returns an error.'),
]
