/**
 * Priority ERP vocabulary in Hebrew and English. Each group is one concept: a ticket that names any
 * member also searches for the others, so a Hebrew ticket finds an English article and the reverse.
 * Members are lower-case and may be phrases. Hebrew members are bare (no ה/ב/ל prefix): prefixed forms
 * are matched through `extraTerms`.
 * A member starting with "~" only recognises the concept in a ticket and is never searched: "קורס" (crashes)
 * is also "a course", so the ticket word joins the crash concept but articles are searched by the others.
 */
export const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['טופס', 'טפסים', 'form', 'forms', 'screen', 'מסך'],
  ['דוח', 'דוחות', 'report', 'reports'],
  ['הרשאות', 'הרשאה', 'permissions', 'permission', 'privileges', 'privilege'],
  ['הרשאות מערכת למשתמש', 'user permissions'],
  ['סייר הרשאות', 'privilege explorer'],
  ['ראש קבוצה', 'group leader'],
  ['מסך בן', 'מסך הבן', 'מסכי בן', 'מסכי הבן', 'sub-level form', 'sub-level forms'],
  ['עיצוב מסך', 'עיצוב מסכים', 'form design', 'designing forms', 'screen design'],
  ['עיצוב', 'לעצב', 'design', 'designing'],
  ['כרטיס לקוח', 'customer card'],
  ['סטטוס', 'סטטוסים', 'status', 'statuses'],
  ['תוכנית', 'תכנית', 'תוכניות', 'procedure', 'procedures', 'program'],
  // The user interfaces (where the user works) are not the load interfaces (ממשק טעינה, form load): a ticket
  // about "ממשק ה-Web" must not search for "interfaces". As phrases they are matched before the bare word.
  ['ממשק web', 'ממשק וובי', 'ממשק הוובי', 'ממשק הווב', 'web interface', 'priority web', 'web client', 'פריוריטי web'],
  [
    'ממשק החלונאי', 'ממשק חלונאי', 'ממשק החלונות', 'ממשק חלונות', 'ממשק windows', 'ממשק ווינדוס',
    'windows interface', 'windows client', 'priority windows',
  ],
  ['ממשק טעינה', 'ממשקי טעינה', 'טבלת טעינה', 'טבלאות טעינה', 'form load', 'form loads', 'table load', 'load table'],
  ['ממשק', 'ממשקים', 'interface', 'interfaces'],
  ['מאקרו', 'מקרו', 'מאקרואים', 'macro', 'macros'],
  ['הקלטה', 'הקלטת', 'להקליט', 'מקליט', 'הקלטות', 'recording', 'recorded'],
  // Export to Excel (from a screen or a report) is not a load from Excel (ממשק טעינה).
  [
    'ייצוא לאקסל', 'יצוא לאקסל', 'העברה לאקסל', 'ייצוא excel', 'יצוא excel', 'export to excel', 'exported to excel',
    'excel export',
  ],
  ['אקסל', 'excel'],
  ['ייצוא', 'יצוא', 'לייצא', 'export', 'exporting', 'exported'],
  ['קריסה', '~קורס', 'קרס', 'נקרס', 'crash', 'crashes', 'crashed', 'stopped working'],
  // "Priority Web Extension" is the browser extension, not the Web interface: the longer name is matched first.
  ['תוסף', 'תוספים', 'extension', 'extensions', 'plugin', 'plug-in', 'priority web extension', 'web extension'],
  // Browser names are one concept: a ticket that names Edge and Chrome names "the browser" once.
  ['דפדפן', 'דפדפנים', 'browser', 'browsers', 'chrome', 'edge', 'firefox', 'safari'],
  ['חשבונית', 'חשבוניות', 'invoice', 'invoices'],
  ['משתמש', 'משתמשים', 'user', 'users'],
  ['מייל', 'מיילים', 'אימייל', 'דואר', 'דואל', 'mail', 'email', 'e-mail'],
  ['הדפסה', 'הדפסות', 'להדפיס', 'print', 'printing', 'printout'],
  ['שדרוג', 'upgrade', 'upgraded', 'upgrading'],
  ['רישיון', 'רישיונות', 'רשיון', 'license', 'licence', 'licenses', 'licences'],
  ['כניסה', 'התחברות', 'login', 'log in', 'sign in'],
  ['סיסמה', 'סיסמא', 'password'],
  ['הזמנת לקוח', 'הזמנות לקוח', 'sales order', 'sales orders'],
  ['הזמנה', 'הזמנות', 'order', 'orders'],
  ['הזמנת רכש', 'הזמנות רכש', 'purchase order', 'purchase orders'],
  ['לקוח', 'לקוחות', 'customer', 'customers'],
  ['ספק', 'ספקים', 'vendor', 'vendors', 'supplier', 'suppliers'],
  ['מחסן', 'מחסנים', 'warehouse', 'warehouses'],
  ['מלאי', 'inventory', 'stock'],
  ['הנהלת חשבונות', 'מנהלת חשבונות', 'מנהלי חשבונות', 'accounting', 'bookkeeping'],
  ['פקודת יומן', 'פקודות יומן', 'journal entry', 'journal entries'],
  ['מספר הקצאה', 'מספרי הקצאה', 'allocation number', 'allocation numbers'],
  ['רשות המסים', 'רשות המיסים', 'tax authority'],
  ['משימות מתוזמנות', 'משימה מתוזמנת', 'scheduled tasks', 'scheduled task', 'tts', 'task scheduler'],
  ['תבנית', 'תבניות', 'template', 'templates'],
  ['גיבוי', 'backup', 'backups'],
  ['שדה', 'שדות', 'field', 'fields'],
  ['עמודה', 'עמודות', 'column', 'columns'],
  ['שורה', 'שורות', 'line', 'lines'],
  ['מסמך', 'מסמכים', 'document', 'documents'],
  ['צרופה', 'צרופות', 'attachment', 'attachments'],
  ['תקופה סגורה', 'closed period'],
  ['שנת כספים', 'fiscal year'],
  ['ביצועים', 'איטי', 'איטיות', 'נתקע', 'performance', 'slow', 'hangs', 'heavy query'],
  ['שגיאה', 'שגיאות', 'error', 'errors'],
  ['מע"מ', 'מעמ', 'vat'],
  ['יתרות לקוחות', 'יתרת לקוח', 'יתרות לקוח', 'customer balances', 'customer balance'],
  ['יתרות', 'יתרה', 'balance', 'balances'],
  ['ענן', 'cloud'],
  ['שרת', 'server'],
  ['שירות', 'service'],
  ['טעינה', 'load', 'import'],
  ['תאריך', 'date'],
  ['פג תוקף', 'expired'],
]
