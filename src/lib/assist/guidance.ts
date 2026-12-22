import type { TaxonomyKey } from '@/lib/ai/schemas'
import type { CoveredTopic, TicketFacts } from './facts'

/**
 * Instant guidance shown while a ticket is typed: what this kind of problem usually means, the first safe
 * checks (click by click, for a non-technical support person), and what to ask the customer.
 * Hand-written from the playbooks and Priority docs; Claude gives the tailored diagnosis afterwards.
 * Menu and form names are the usual English/Hebrew ones; where they vary by version, the check says to
 * search the menu for the name instead of giving a full menu path.
 * DRAFT — pending Asaf review, same as the playbooks.
 */
/**
 * `askedFor` marks an item the ticket can already answer: 'error' when it describes the error, the
 * others when it says the comparison was made (another browser, user or computer; the plug-in installs).
 */
type AskedFor = 'error' | CoveredTopic
type Pair = { en: string; he: string }
/**
 * A check may also say where it is in Priority (`where`: menu path or screen name, verbatim) and what the
 * reader should see when it is done (`expect`). Both are optional; a check without them shows its text only.
 */
type Text = Pair & { askedFor?: AskedFor; where?: Pair; expect?: Pair }
/** One term used in the entry, explained in plain words for a non-technical reader. */
export type Term = { term: Pair; meaning: Pair }
/**
 * `meaning`: one plain-language line, "what this usually means", shown at the top of the panel.
 * `why`: optional, the usual underlying cause in simple words. `terms`: optional glossary for the entry.
 */
type Entry = { meaning: Text; why?: Pair; reproduce: Text[]; questions: Text[]; checks: Text[]; terms?: Term[] }

const q = (en: string, he: string): Text => ({ en, he })
const qa = (askedFor: AskedFor, en: string, he: string): Text => ({ en, he, askedFor })

export const GENERIC: Text[] = [
  q('Which Priority version are you on, and is it Priority Cloud or on-premises?', 'באיזו גרסת Priority אתם עובדים, והאם זה Priority בענן או התקנה מקומית?'),
  q('Does it happen in the web interface, the Windows interface, or both?', 'האם זה קורה בממשק הווב (בדפדפן), בממשק Windows, או בשניהם?'),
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
    meaning: q(
      'Priority hands its mail to a mail server (Microsoft 365, Gmail or your own). When mail stops, the usual cause is the mail setup or a change on the mail provider’s side, not the document itself.',
      'Priority מעבירה את הדואר לשרת דואר (Microsoft 365, Gmail או שרת של הלקוח). כשדואר מפסיק לצאת, בדרך כלל הסיבה היא הגדרת הדואר או שינוי אצל ספק הדואר, ולא המסמך עצמו.',
    ),
    why: {
      en: 'Setting up a mail method again replaces the one before, and mail providers (Microsoft 365 especially) keep tightening their sign-in rules. Scheduled and automatic mail is sent by the system user tabula, with its own mail account, not by the user.',
      he: 'הגדרה מחדש של שיטת דואר מחליפה את ההגדרה הקודמת, וספקי הדואר (במיוחד Microsoft 365) מחמירים את כללי ההתחברות. דואר מתוזמן ואוטומטי נשלח על ידי משתמש המערכת tabula, עם חשבון דואר משלו, ולא על ידי המשתמש.',
    },
    reproduce: [
      q('In Priority, open Mail Options and run "Send Test Message" with the same user; note the exact result.', 'ב-Priority, פתח את אפשרויות הדואר והרץ „Send Test Message” עם אותו משתמש; רשום את התוצאה המדויקת.'),
      q('Send {doc} by mail from the same user and note the time and the exact error.', 'שלח את {doc} בדואר מאותו משתמש ורשום את השעה ואת השגיאה המדויקת.'),
      q('If the mail comes from a scheduled task (TTS), run that task manually.', 'אם הדואר נשלח ממשימה מתוזמנת (TTS), הרץ את המשימה ידנית.'),
    ],
    questions: [
      q('Which mail method is set up in Priority: Gmail/Office 365 (Priority Connect), Microsoft Outlook, or Other Servers (SMTP)? When was it last defined?', 'איזו שיטת דואר מוגדרת ב-Priority: Gmail/Office 365 (דרך Priority Connect), Microsoft Outlook, או Other Servers (SMTP)? מתי הוגדרה לאחרונה?'),
      q('Is the problem sending, receiving, or both? From a document (e.g. invoice) or from scheduled tasks (TTS)?', 'הבעיה בשליחה, בקבלה או בשתיהן? משליחת מסמך (למשל חשבונית) או ממשימות מתוזמנות (TTS)?'),
      q('Does "Send Test Message" in Mail Options succeed? What does it return?', 'האם „Send Test Message” במסך אפשרויות הדואר מצליח? מה הוא מחזיר?'),
      q('Did anything change with your mail provider recently (new domain, password, Microsoft 365 security settings)?', 'האם השתנה משהו אצל ספק הדואר לאחרונה (דומיין חדש, סיסמה, הגדרות אבטחה ב-Microsoft 365)?'),
    ],
    checks: [
      { ...q('Open Mail Options (search the menu for "Mail Options") and see which of the three mail methods is active: defining one replaces the previous one.', 'פתח את אפשרויות הדואר (חפש בתפריט „אפשרויות דואר” / Mail Options) ובדוק איזו משלוש שיטות הדואר פעילה: הגדרה של שיטה אחת מחליפה את הקודמת.'), where: { en: 'Options Menu > Mail > Mail Options', he: 'תפריט האפשרויות > דואר > הגדרות דואר (Mail Options)' }, expect: { en: 'One method is set up: Gmail/Office 365, Outlook or Other Servers (SMTP). If it is not the one the customer expects, mail was set up again and the old setup was replaced.', he: 'מוגדרת שיטה אחת: Gmail/Office 365, ‏Outlook או שרתים אחרים (SMTP). אם זו לא השיטה שהלקוח מצפה לה, מישהו הגדיר דואר מחדש וההגדרה הקודמת נמחקה.' } },
      { ...q('If the error is 535 5.7.3 / 5.7.139 on Microsoft 365: Microsoft is phasing out basic SMTP authentication; switch to a secure connection (OAuth) via Priority Connect.', 'אם השגיאה היא 535 5.7.3 / 5.7.139 ב-Microsoft 365: Microsoft מבטלת בהדרגה אימות SMTP בסיסי; עבור לחיבור מאובטח (OAuth) דרך Priority Connect.'), where: { en: 'Options Menu > Mail > Mail Options > Gmail/Office 365 > Mail Settings', he: 'תפריט האפשרויות > דואר > הגדרות דואר > Gmail/Office 365 > הגדרות דואר' }, expect: { en: 'A browser tab asks to allow Priority to access the mailbox; after the user approves, an OK message appears. The company must be registered with Priority Connect first.', he: 'נפתחת לשונית בדפדפן שמבקשת לאשר לפריוריטי גישה לתיבת הדואר; אחרי שהמשתמש מאשר מופיעה הודעת OK. החברה חייבת להיות רשומה קודם ל-Priority Connect.' } },
      { ...q('In Mail Options, click "Send Test Message" after every change and write down the exact result.', 'במסך אפשרויות הדואר, לחץ „Send Test Message” אחרי כל שינוי ורשום את התוצאה המדויקת.'), where: { en: 'The setup window of the active method, under Options Menu > Mail > Mail Options', he: 'חלון ההגדרה של השיטה הפעילה, תחת תפריט האפשרויות > דואר > הגדרות דואר' }, expect: { en: 'Good: the test message arrives in the mailbox. Bad: an error such as 535 5.7.139 (sign-in refused) or 5.7.60 (no permission to send as this sender); copy it exactly.', he: 'תקין: הודעת הניסיון מגיעה לתיבת הדואר. לא תקין: שגיאה כמו 535 5.7.139 (ההתחברות נדחתה) או 5.7.60 (אין הרשאה לשלוח בשם השולח הזה); העתק אותה בדיוק.' } },
    ],
    terms: [
      { term: { en: 'Mail Options', he: 'הגדרות דואר (Mail Options)' }, meaning: { en: 'The screen where each user picks how Priority sends their mail.', he: 'המסך שבו כל משתמש בוחר איך פריוריטי שולחת את הדואר שלו.' } },
      { term: { en: 'SMTP', he: 'SMTP' }, meaning: { en: 'The standard way to send mail through a mail server with a username and password ("Other Servers" in Priority).', he: 'הדרך הרגילה לשלוח דואר דרך שרת דואר עם שם משתמש וסיסמה (בפריוריטי: „שרתים אחרים”).' } },
      { term: { en: 'OAuth', he: 'OAuth' }, meaning: { en: 'A secure sign-in to Gmail or Microsoft 365 that does not store the password. Priority uses it in the Gmail/Office 365 method.', he: 'התחברות מאובטחת ל-Gmail או ל-Microsoft 365 שלא שומרת את הסיסמה. פריוריטי משתמשת בה בשיטת Gmail/Office 365.' } },
      { term: { en: 'Priority Connect', he: 'Priority Connect' }, meaning: { en: 'A Priority cloud registration; the Gmail/Office 365 connection needs it.', he: 'רישום לשירות הענן של פריוריטי; החיבור ל-Gmail/Office 365 מחייב אותו.' } },
      { term: { en: 'tabula', he: 'tabula' }, meaning: { en: 'The Priority system user that runs scheduled tasks (TTS) and sends their mail.', he: 'משתמש המערכת של פריוריטי שמריץ משימות מתוזמנות (TTS) ושולח את הדואר שלהן.' } },
    ],
  },
  tts: {
    meaning: q(
      'TTS is the Priority robot that runs tasks on a timetable (automatic reports, mails, procedures). If tasks stop, usually the TTS service stopped, or the user it runs as is no longer valid.',
      'TTS הוא ה„רובוט” של Priority שמריץ משימות לפי לוח זמנים (דוחות, מיילים ופרוצדורות אוטומטיים). כשמשימות מפסיקות לרוץ, בדרך כלל שירות ה-TTS נעצר או שהמשתמש שהוא רץ תחתיו כבר לא תקין.',
    ),
    why: {
      en: 'A scheduled task runs only if the scheduler is on and the task itself is set right: Active, the right time and days, the right company. A manual run can also differ from the scheduled one, because the scheduled run takes its input from the task, not from the person.',
      he: 'משימה מתוזמנת רצה רק אם המתזמן פועל והמשימה עצמה מוגדרת נכון: פעילה (Active), בשעה ובימים הנכונים, בחברה הנכונה. הרצה ידנית יכולה גם להיות שונה מההרצה המתוזמנת, כי ההרצה המתוזמנת לוקחת את הקלט מהמשימה ולא מהמשתמש.',
    },
    reproduce: [
      q('Run the failing task manually, as the same user the scheduler uses.', 'הרץ ידנית את המשימה שנכשלת, תחת אותו משתמש שהמתזמן משתמש בו.'),
      q('At the time it should run, check that the TTS service is running.', 'בזמן שהמשימה אמורה לרוץ, בדוק ששירות ה-TTS פעיל.'),
      q('Compare with a scheduled task that still works.', 'השווה למשימה מתוזמנת שעדיין עובדת.'),
    ],
    questions: [
      q('Is the TTS (Tabula Task Scheduler) service running on the server? Did it stop by itself?', 'האם שירות ה-TTS (Tabula Task Scheduler) רץ בשרת? האם נעצר מעצמו?'),
      q('Do all scheduled tasks fail, or only specific ones? Which ones?', 'האם כל המשימות המתוזמנות נכשלות או רק חלקן? אילו?'),
      q('When did the tasks last run successfully, and did anything change since (upgrade, server, user password)?', 'מתי המשימות רצו בהצלחה בפעם האחרונה, והאם משהו השתנה מאז (שדרוג, שרת, סיסמת משתמש)?'),
    ],
    checks: [
      { ...q('On the server (on-prem): open Windows "Services", find "Tabula Task Scheduler", check it says Running, and restart it if needed.', 'בשרת (התקנה מקומית): פתח את „Services” של Windows, מצא את „Tabula Task Scheduler”, ודא שהוא במצב Running, והפעל מחדש במידת הצורך.'), where: { en: 'Windows "Services" on the Priority server (not inside Priority)', he: '„Services” של Windows בשרת של Priority (לא בתוך Priority)' }, expect: { en: 'Tabula Task Scheduler shows Running. If it is stopped, that alone explains why no task ran.', he: 'Tabula Task Scheduler מופיע במצב Running. אם הוא עצור, זה לבד מסביר למה אף משימה לא רצה.' } },
      { ...q('In Priority, search the menu for "TTS" and open the scheduled tasks list: check the task is active and when it last ran.', 'ב-Priority, חפש בתפריט „TTS” ופתח את רשימת המשימות המתוזמנות: ודא שהמשימה פעילה ובדוק מתי רצה לאחרונה.'), where: { en: 'Define TTS Tasks (System Management > System Maintenance > Tabula Task Scheduler)', he: 'Define TTS Tasks ‏(System Management > System Maintenance > Tabula Task Scheduler)' }, expect: { en: 'Active is flagged, and Start Time, the days and Company are right. If the scheduler itself is inactive, the system administrator gets a notice when logging in.', he: 'Active מסומן, והשעה (Start Time), הימים והחברה (Company) נכונים. אם המתזמן עצמו לא פעיל, מנהל המערכת מקבל הודעה כשהוא נכנס.' } },
      { ...q('Check which user the tasks run as, and that this user still exists and its password did not change.', 'בדוק תחת איזה משתמש רצות המשימות, ושהמשתמש עדיין קיים והסיסמה שלו לא השתנתה.'), where: { en: 'The task line in Define TTS Tasks', he: 'שורת המשימה במסך Define TTS Tasks' } },
    ],
    terms: [
      { term: { en: 'TTS (Tabula Task Scheduler)', he: 'TTS (Tabula Task Scheduler)' }, meaning: { en: 'The part of Priority that runs programs and reports by itself at set times.', he: 'החלק של Priority שמריץ תוכניות ודוחות לבד בשעות שנקבעו.' } },
      { term: { en: 'Define TTS Tasks', he: 'Define TTS Tasks' }, meaning: { en: 'The screen where each scheduled task is set up: what runs, when, in which company.', he: 'המסך שבו מגדירים כל משימה מתוזמנת: מה רץ, מתי ובאיזו חברה.' } },
      { term: { en: 'Windows Services', he: 'Services של Windows' }, meaning: { en: 'The Windows list of programs that run in the background on the server; the scheduler is one of them.', he: 'הרשימה של Windows של תוכניות שרצות ברקע בשרת; המתזמן הוא אחת מהן.' } },
    ],
  },
  printing: {
    meaning: q(
      'Each document prints through a print format: an HTML design or a Word template. Wrong or missing content usually means the format or template no longer matches the data (renamed fields, missing image, wrong format chosen).',
      'כל מסמך מודפס דרך פורמט הדפסה: עיצוב HTML או תבנית Word. תוכן חסר או שגוי בדרך כלל אומר שהפורמט או התבנית כבר לא מתאימים לנתונים (שדה ששונה, תמונה חסרה, פורמט לא נכון נבחר).',
    ),
    why: {
      en: 'Priority remembers the last print format each user chose for each document, so two users can print the same record in different formats. A design change shows only in the format, template and language it was made in.',
      he: 'פריוריטי זוכרת את פורמט ההדפסה האחרון שכל משתמש בחר לכל מסמך, ולכן שני משתמשים יכולים להדפיס את אותה רשומה בפורמטים שונים. שינוי עיצוב מופיע רק בפורמט, בתבנית ובשפה שבהם הוא נעשה.',
    },
    reproduce: [
      q('Print {doc} for one record, with the same printout format.', 'הדפס את {doc} עבור רשומה אחת, באותו פורמט הדפסה.'),
      q('Try both the HTML printout and the Word template, and compare.', 'נסה גם הדפסת HTML וגם תבנית Word, והשווה.'),
      qa('otherUser', 'Repeat with another user to see if it is user-specific.', 'חזור על הפעולה עם משתמש אחר כדי לבדוק אם זה תלוי משתמש.'),
    ],
    questions: [
      q('Which document and which printout format (HTML or Word template)?', 'איזה מסמך ובאיזה פורמט הדפסה (HTML או תבנית Word)?'),
      q('Is the problem when printing, when saving as PDF, or when sending by mail?', 'הבעיה בהדפסה, בשמירה כ-PDF או בשליחה בדואר?'),
      q('Does it happen for every record or only some?', 'האם זה קורה בכל רשומה או רק בחלק מהן?'),
      q('Did anyone change the document design, the template, or field names recently?', 'האם מישהו שינה לאחרונה את עיצוב המסמך, את התבנית או שמות של שדות?'),
    ],
    checks: [
      { ...q('Open one affected record, click Print, and in the print window note which format is selected (HTML or Word). Then print the same record in the other format and compare.', 'פתח רשומה אחת שנפגעה, לחץ „הדפסה”, ובחלון ההדפסה רשום איזה פורמט נבחר (HTML או Word). אחר כך הדפס את אותה רשומה בפורמט השני והשווה.'), where: { en: 'The print window (Print/Send Options) that opens after the input', he: 'חלון ההדפסה (אפשרויות הדפסה/שליחה) שנפתח אחרי הקלט' }, expect: { en: 'The selected format is the one that was edited. If another format is selected, choose the edited one and print again with Display.', he: 'הפורמט שנבחר הוא זה שנערך. אם נבחר פורמט אחר, בחר את הפורמט שנערך והדפס שוב עם הצגה (Display).' } },
      { ...q('For a Word template: open the Word Templates list (search the menu for "Word Templates"), find the template, and check the file and its images still exist and use the current field names.', 'בתבנית Word: פתח את רשימת תבניות Word (חפש בתפריט „תבניות Word”), מצא את התבנית, ובדוק שהקובץ והתמונות קיימים ומשתמשים בשמות השדות הנוכחיים.'), where: { en: 'Open the document printout from the menu, then Design > Design Word Template', he: 'פותחים את הדפסת המסמך מהתפריט, ואז Design > Design Word Template' }, expect: { en: 'The edited template is in the list. An edited downloaded copy must be saved as a Word template (.dotx) and uploaded with Upload. If Design is missing, the user lacks the Document Design permission.', he: 'התבנית הערוכה מופיעה ברשימה. עותק שהורד ונערך צריך להישמר כתבנית Word ‏(.dotx) ולהיטען בחזרה עם Upload. אם Design לא מופיע, למשתמש אין הרשאת Document Design.' } },
      { ...qa('otherUser', 'Print the same record as another user; if it works for them, compare the print format each user has selected.', 'הדפס את אותה רשומה כמשתמש אחר; אם אצלו זה תקין, השווה את פורמט ההדפסה שכל משתמש בחר.'), where: { en: 'The print window (Print/Send Options) of each user', he: 'חלון ההדפסה (אפשרויות הדפסה/שליחה) אצל כל משתמש' }, expect: { en: 'Different formats selected explain the difference: Priority remembers each user’s last choice per document.', he: 'אם נבחרו פורמטים שונים, זה ההסבר: פריוריטי זוכרת את הבחירה האחרונה של כל משתמש בכל מסמך.' } },
    ],
    terms: [
      { term: { en: 'Print format', he: 'פורמט הדפסה' }, meaning: { en: 'One version of a document’s layout (for example Standard or Detailed). The user picks it in the print window.', he: 'גרסה אחת של עיצוב המסמך (למשל רגיל או מפורט). המשתמש בוחר אותה בחלון ההדפסה.' } },
      { term: { en: 'Word template', he: 'תבנית Word' }, meaning: { en: 'A Word file (.dotx) with Priority data fields inside; Priority fills them in when printing.', he: 'קובץ Word ‏(.dotx) עם שדות נתונים של פריוריטי; פריוריטי ממלאת אותם בזמן ההדפסה.' } },
      { term: { en: 'Print/Send Options', he: 'אפשרויות הדפסה/שליחה' }, meaning: { en: 'The window that opens when printing a document: Print, Display, Mail, PDF and so on.', he: 'החלון שנפתח כשמדפיסים מסמך: הדפסה, הצגה, דואר, PDF וכדומה.' } },
      { term: { en: 'Document Design permission', he: 'הרשאת Document Design' }, meaning: { en: 'A per-user flag that allows designing documents and Word templates.', he: 'סימון למשתמש שמאפשר לו לעצב מסמכים ותבניות Word.' } },
    ],
  },
  privileges: {
    meaning: q(
      'What a user may see or do comes from their privileges (usually a privilege group). When one person cannot see something a colleague can, it is almost always a difference in their privileges.',
      'מה שמשתמש רשאי לראות ולעשות נקבע לפי ההרשאות שלו (בדרך כלל קבוצת הרשאות). כשעובד אחד לא רואה משהו שעמית שלו רואה, כמעט תמיד מדובר בהבדל בהרשאות.',
    ),
    why: {
      en: 'Users usually inherit their privileges from a group leader. If the group leader’s privileges change, or the user is linked to a different group leader, what they can see changes; new privileges apply only after the user logs in again.',
      he: 'משתמשים בדרך כלל יורשים את ההרשאות שלהם מראש קבוצה. אם ההרשאות של ראש הקבוצה משתנות, או שהמשתמש מקושר לראש קבוצה אחר, משתנה גם מה שהוא רואה; הרשאות חדשות חלות רק אחרי שהמשתמש נכנס מחדש.',
    },
    reproduce: [
      q('Log in as the affected user (or a user in the same privilege group) and open the same form or report.', 'התחבר כמשתמש הנפגע (או כמשתמש באותה קבוצת הרשאות) ופתח את אותו מסך או דוח.'),
      qa('otherUser', 'Repeat with a user who has access, and compare.', 'חזור על הפעולה עם משתמש שיש לו גישה, והשווה.'),
    ],
    questions: [
      q('Which user, which form or report, and what exactly is blocked?', 'איזה משתמש, איזה מסך או דוח, ומה בדיוק חסום?'),
      q('Which privilege group is the user in? Did it change recently?', 'לאיזו קבוצת הרשאות המשתמש משויך? האם זה השתנה לאחרונה?'),
      q('Is there a colleague who can do it? What is their username?', 'האם יש עמית שכן מצליח? מה שם המשתמש שלו?'),
    ],
    checks: [
      { ...q('Search the menu for "Privilege Explorer", pick the affected user, and look for the form or report: is it marked as allowed?', 'חפש בתפריט „סייר הרשאות” (באנגלית: Privilege Explorer), בחר את המשתמש הנפגע ומצא את המסך או הדוח: האם הוא מסומן כמותר?'), where: { en: 'Search the menu for "Privilege Explorer", or right-click the form or report in the menu to open the explorer on it', he: 'חפש בתפריט „סייר הרשאות”, או לחץ קליק ימני על המסך או הדוח בתפריט כדי לפתוח את הסייר עליו' }, expect: { en: 'Each item shows its level: green Write/Run, orange Read-only, red No Access (red hides it from the menu). The level usually comes from the user’s group leader, so check the group leader too.', he: 'ליד כל פריט מופיעה רמה: ירוק כתיבה/הרצה, כתום קריאה בלבד, אדום חסום (אדום מסתיר אותו מהתפריט). הרמה בדרך כלל באה מראש הקבוצה של המשתמש, אז בדוק גם את ראש הקבוצה.' } },
      { ...q('Do the same for a colleague who can access it, and write down what is different (group, line-level or warehouse/branch limits).', 'עשה אותו דבר לעמית שכן יש לו גישה, ורשום מה שונה (קבוצה, הגבלה לרשומות מסוימות, או הגבלה לפי מחסן/סניף).'), where: { en: 'Users form (System Management > System Maintenance > Users > Users), field Privilege Grp Leader', he: 'מסך משתמשי מערכת ‏(System Management > System Maintenance > Users > Users), השדה „הרשאות לפי”' }, expect: { en: 'If the two users have different group leaders, that is usually the difference.', he: 'אם לשני המשתמשים יש ראשי קבוצה שונים, בדרך כלל זה ההבדל.' } },
      { ...q('If privileges were just changed or copied, ask the user to log out and back in, then try again.', 'אם ההרשאות שונו או הועתקו זה עתה, בקש מהמשתמש להתנתק ולהתחבר מחדש, ונסה שוב.'), expect: { en: 'After logging in again, the user sees the item in the menu.', he: 'אחרי כניסה מחדש, המשתמש רואה את הפריט בתפריט.' } },
    ],
    terms: [
      { term: { en: 'Privilege group (group leader)', he: 'קבוצת הרשאות (ראש קבוצה)' }, meaning: { en: 'A user, often made-up, whose privileges are copied to every user linked to it.', he: 'משתמש, לרוב פיקטיבי, שההרשאות שלו מועתקות לכל המשתמשים שמקושרים אליו.' } },
      { term: { en: 'Privilege Explorer', he: 'סייר הרשאות' }, meaning: { en: 'A tree that follows the menu, where each form, report and action gets a privilege level.', he: 'עץ שמקביל לתפריט, ובו כל מסך, דוח ופעולה מקבלים רמת הרשאה.' } },
      { term: { en: 'Read-only / No Access', he: 'קריאה בלבד / חסום' }, meaning: { en: 'Read-only: the user can look but not change. No Access: the item does not appear in the menu at all.', he: 'קריאה בלבד: המשתמש רואה אבל לא יכול לשנות. חסום: הפריט לא מופיע בתפריט בכלל.' } },
    ],
  },
  bpm: {
    meaning: q(
      'Documents move through statuses (draft, approved, final…) and business rules can block a change or trigger actions. A stuck or skipped status usually means a rule or the status flow was changed, or a required condition is not met.',
      'מסמכים עוברים בין סטטוסים (טיוטה, מאושר, סופי…) וחוקים עסקיים יכולים לחסום שינוי או להפעיל פעולות. סטטוס תקוע או מדולג בדרך כלל אומר שחוק או תרשים הסטטוסים שונו, או שתנאי נדרש לא מתקיים.',
    ),
    why: {
      en: 'Each document type has its own status chart. A document can move only along an arrow (path) to the next status, and a rule on that path can allow only certain users. Time-based rules work only while the scheduler (TTS) is running.',
      he: 'לכל סוג מסמך יש תרשים סטטוסים משלו. מסמך יכול לעבור רק לאורך חץ (מעבר) לסטטוס הבא, וחוק על המעבר יכול להתיר אותו רק למשתמשים מסוימים. חוקים תלויי-זמן עובדים רק כשהמתזמן (TTS) פועל.',
    },
    reproduce: [
      q('Take one document of the same type and move it to the same status.', 'קח מסמך אחד מאותו סוג והעבר אותו לאותו סטטוס.'),
      q('For a time-based rule, note when it should have run and check the status history.', 'בחוק מבוסס זמן, רשום מתי היה אמור לרוץ ובדוק את היסטוריית הסטטוסים.'),
    ],
    questions: [
      q('Which document type and which status or rule is involved?', 'באיזה סוג מסמך ובאיזה סטטוס או חוק מדובר?'),
      q('Is the rule time-based or triggered by a status change?', 'האם החוק מבוסס זמן או מופעל משינוי סטטוס?'),
      q('Did anyone change the status flow (BPM chart) or business rules for this document recently?', 'האם מישהו שינה לאחרונה את תרשים הסטטוסים (BPM) או את החוקים העסקיים של המסמך הזה?'),
    ],
    checks: [
      { ...q('Open the affected document and look at its status history (status changes): who changed it, when, and to what.', 'פתח את המסמך שנפגע והסתכל בהיסטוריית הסטטוסים שלו (שינויי סטטוס): מי שינה, מתי ולאיזה סטטוס.'), where: { en: 'The History button on the right of the document, Statuses tab (from 23.1); in older versions the History of Statuses sub-level', he: 'כפתור History בצד ימין של המסמך, לשונית Statuses (מגרסה 23.1); בגרסאות ישנות מסך הבן History of Statuses' }, expect: { en: 'A line for each status change, with the user and the date.', he: 'שורה לכל שינוי סטטוס, עם המשתמש והתאריך.' } },
      { ...q('Try the same status change on a similar document; write down the exact message if it is blocked.', 'נסה את אותו שינוי סטטוס במסמך דומה; אם הוא נחסם, רשום את ההודעה המדויקת.'), expect: { en: 'If a message appears, its title may show a rule number (from 23.0); write it down, it tells which rule blocked the change.', he: 'אם מופיעה הודעה, בכותרת שלה עשוי להופיע מספר חוק (מגרסה 23.0); רשום אותו, הוא מראה איזה חוק חסם את השינוי.' } },
      { ...q('Open the status flow chart for this document type (BPM) and check the move from the current status to the wanted one is allowed for this user.', 'פתח את תרשים הסטטוסים (BPM) של סוג המסמך ובדוק שהמעבר מהסטטוס הנוכחי לסטטוס הרצוי מותר למשתמש הזה.'), where: { en: 'Open the document, then its BPM flow chart (for sales orders: BPM Flow Chart-Sales Orders)', he: 'פותחים את המסמך ואז את התרשים לניהול תהליכים שלו (להזמנות לקוח: BPM Flow Chart-Sales Orders)' }, expect: { en: 'An arrow goes from the current status to the wanted one. A red circle on the arrow means an "Allow status change" rule: click the arrow, then Set rules, to see who may make the move.', he: 'יש חץ מהסטטוס הנוכחי לסטטוס הרצוי. עיגול אדום על החץ אומר שיש חוק „לאפשר מעבר סטטוס”: לחץ על החץ ואז על הגדרות חוקים כדי לראות מי מורשה לבצע את המעבר.' } },
    ],
    terms: [
      { term: { en: 'Status', he: 'סטטוס' }, meaning: { en: 'The stage a document is in, such as Draft or Confirmed.', he: 'השלב שבו המסמך נמצא, למשל טיוטה או מאושר.' } },
      { term: { en: 'BPM chart', he: 'תרשים BPM' }, meaning: { en: 'The picture of a document type’s statuses and the arrows (paths) allowed between them.', he: 'התרשים של הסטטוסים של סוג מסמך והחצים (המעברים) המותרים ביניהם.' } },
      { term: { en: 'Path', he: 'מעבר' }, meaning: { en: 'An arrow between two statuses: a document may move from one to the other.', he: 'חץ בין שני סטטוסים: מותר להעביר מסמך מאחד לשני.' } },
      { term: { en: 'Rule', he: 'חוק' }, meaning: { en: 'An automatic "when… then…" action on a status or path, such as sending an email or allowing only some users to make the change.', he: 'פעולה אוטומטית מסוג „אם… אז…” על סטטוס או מעבר, למשל שליחת מייל או התרת המעבר רק למשתמשים מסוימים.' } },
    ],
  },
  interfaces: {
    meaning: q(
      'A load (interface) brings data in from a file, Excel or another system. When only some lines fail, the problem is almost always in those lines’ data (a date, a code, a closed period), not in the load itself.',
      'ממשק טעינה מכניס נתונים מקובץ, מאקסל או ממערכת אחרת. כשרק חלק מהשורות נכשלות, הבעיה כמעט תמיד בנתונים של השורות האלה (תאריך, קוד, תקופה סגורה), ולא בטעינה עצמה.',
    ),
    why: {
      en: 'A load runs the same checks as a person typing the data into the screen, so a line with a wrong code or date is rejected. The errors do not pop up: they go to the Load Errors report.',
      he: 'טעינה מפעילה את אותן בדיקות כמו אדם שמקליד את הנתונים במסך, ולכן שורה עם קוד או תאריך שגויים נדחית. השגיאות לא קופצות על המסך: הן נכתבות לדו"ח Load Errors.',
    },
    reproduce: [
      q("Run the same load with the customer's file in a test company.", 'הרץ את אותה טעינה עם הקובץ של הלקוח בחברת ניסיון.'),
      q('Reduce the file to the single failing line.', 'צמצם את הקובץ לשורה הבודדת שנכשלת.'),
    ],
    questions: [
      q('Which interface (form load) and which file? Can you send a sample file?', 'איזה ממשק טעינה ואיזה קובץ? אפשר לשלוח קובץ לדוגמה?'),
      { ...q('What error appears in the interface error report?', 'איזו שגיאה מופיעה בדוח שגיאות הטעינה?'), askedFor: 'error' },
      q('Did the file layout change (columns, date format, Excel version) since it last worked?', 'האם מבנה הקובץ השתנה (עמודות, פורמט תאריך, גרסת אקסל) מאז הפעם האחרונה שעבד?'),
    ],
    checks: [
      { ...q('Open the load’s error report (the interface error report) and copy the exact error of the first failing line.', 'פתח את דוח השגיאות של הטעינה (דוח שגיאות ממשק) והעתק את השגיאה המדויקת של השורה הראשונה שנכשלה.'), where: { en: 'The Load Errors report, usually on the same menu as the load', he: 'הדו"ח Load Errors, לרוב באותו תפריט של הטעינה' }, expect: { en: 'One line per failed record with its message, for example a part number not found. The person who ran the load must open it: each user sees only their own load’s messages.', he: 'שורה לכל רשומה שנכשלה עם ההודעה שלה, למשל מספר פריט שלא נמצא. מי שהריץ את הטעינה צריך לפתוח את הדו"ח: כל משתמש רואה רק את ההודעות של הטעינה שלו.' } },
      { ...q('Look at that line in the file: check dates, codes (customer, part, account) and that the date is not in a closed period.', 'הסתכל על השורה הזו בקובץ: בדוק תאריכים, קודים (לקוח, פריט, חשבון) ושהתאריך לא בתקופה סגורה.'), expect: { en: 'The value named in the error is missing in Priority or written differently. For dates, a day above 12 (for example the 25th) shows at once if day and month are swapped.', he: 'הערך שמוזכר בשגיאה לא קיים ב-Priority או כתוב אחרת. בתאריכים, יום גדול מ-12 (למשל ה-25) מראה מיד אם היום והחודש התחלפו.' } },
      { ...q('Run the load again with only that line, so you see one clear error instead of many.', 'הרץ את הטעינה שוב עם השורה הזו בלבד, כדי לראות שגיאה אחת ברורה במקום הרבה.'), where: { en: 'The same load the customer ran, or Load Data on the Form Load (EDI) menu (System Management > Database Interface)', he: 'אותה טעינה שהלקוח הריץ, או Load Data בתפריט Form Load (EDI) ‏(System Management > Database Interface)' }, expect: { en: 'Either one clear message in Load Errors, or the record appears in the target screen.', he: 'או הודעה אחת ברורה ב-Load Errors, או שהרשומה מופיעה במסך היעד.' } },
    ],
    terms: [
      { term: { en: 'Interface (form load)', he: 'ממשק טעינה' }, meaning: { en: 'A mapping that brings records from a file into a Priority screen, as if someone typed them.', he: 'מיפוי שמכניס רשומות מקובץ למסך ב-Priority, כאילו מישהו הקליד אותן.' } },
      { term: { en: 'Load Errors report', he: 'הדו"ח Load Errors' }, meaning: { en: 'The report that lists the lines a load rejected and why.', he: 'הדו"ח שמציג את השורות שהטעינה דחתה ואת הסיבה.' } },
      { term: { en: 'Reload', he: 'Reload' }, meaning: { en: 'Running the load again for only the lines that did not load yet, so nothing is created twice.', he: 'הרצה חוזרת של הטעינה רק לשורות שעוד לא נטענו, כך ששום דבר לא נוצר פעמיים.' } },
    ],
  },
  installation: {
    meaning: q(
      'This is about the server side: installing or changing the application server, client or certificates. These need the customer’s IT person, and the exact installer or Windows error decides the next step.',
      'מדובר בצד השרת: התקנה או שינוי של שרת האפליקציה, הלקוח או תעודות. לרוב נדרש איש ה-IT של הלקוח, והשגיאה המדויקת של ההתקנה או של Windows קובעת את הצעד הבא.',
    ),
    why: {
      en: 'Usually something on the server or the PC changed or is missing: a Windows update, an expired or untrusted SSL certificate, a stopped Windows service, or an install run without Windows administrator rights.',
      he: 'בדרך כלל משהו בשרת או במחשב השתנה או חסר: עדכון Windows, תעודת SSL שפג תוקפה או שהמחשב לא סומך עליה, שירות Windows שנעצר, או התקנה שהורצה בלי הרשאות מנהל ב-Windows.',
    },
    reproduce: [
      q('Repeat the failing step on the server and capture the full error and the Windows event log entry.', 'חזור על השלב שנכשל בשרת ותעד את השגיאה המלאה ואת הרשומה ביומן האירועים של Windows.'),
    ],
    questions: [
      q('What exactly was being installed or changed (application server, client software (workstation), SSL certificate)?', 'מה בדיוק הותקן או שונה (שרת אפליקציה, תוכנת הקליינט (עמדה), תעודת SSL)?'),
      q('What does the installer or the Windows event log show?', 'מה מציגה תוכנת ההתקנה או יומן האירועים של Windows?'),
      q('Who is the IT contact with access to the server, and when can they join a session?', 'מי איש ה-IT עם גישה לשרת, ומתי אפשר להתחבר איתו לשיחה מרחוק?'),
    ],
    checks: [
      q('Ask the IT person for a screenshot of the full installer error, not just the last line.', 'בקש מאיש ה-IT צילום מסך של שגיאת ההתקנה המלאה, לא רק השורה האחרונה.'),
      { ...q('On the server, open Windows "Event Viewer" → Windows Logs → Application, and note the errors from the same time.', 'בשרת, פתח את „Event Viewer” של Windows ← Windows Logs ← Application, ורשום את השגיאות מאותה שעה.'), where: { en: 'Windows Event Viewer on the server (not inside Priority)', he: 'Event Viewer של Windows בשרת (לא בתוך Priority)' }, expect: { en: 'Entries of level Error at the time of the failure; copy their source and full text.', he: 'רשומות ברמת Error בזמן הכישלון; העתק את המקור ואת הטקסט המלא שלהן.' } },
      q('Check whether a Windows update, certificate renewal or server move happened just before.', 'בדוק אם ממש לפני כן היה עדכון Windows, חידוש תעודה או העברת שרת.'),
    ],
    terms: [
      { term: { en: 'Application server', he: 'שרת אפליקציה' }, meaning: { en: 'The server (IIS) that delivers Priority to browsers.', he: 'השרת (IIS) שמגיש את Priority לדפדפנים.' } },
      { term: { en: 'SSL certificate', he: 'תעודת SSL' }, meaning: { en: 'The file that lets browsers trust the Priority address. If it expired or is not trusted on a PC, the browser shows a security warning.', he: 'הקובץ שמאפשר לדפדפן לסמוך על הכתובת של Priority. אם פג תוקפו או שהמחשב לא סומך עליו, הדפדפן מציג אזהרת אבטחה.' } },
      { term: { en: 'Event Viewer', he: 'Event Viewer' }, meaning: { en: 'The Windows log of errors and events on a computer or server.', he: 'היומן של Windows שמתעד שגיאות ואירועים במחשב או בשרת.' } },
    ],
  },
  database: {
    meaning: q(
      'The error comes from the database under Priority (SQL Server or Oracle). The exact error code tells what happened: a lock, a full disk, a broken table after a restore, and so on.',
      'השגיאה מגיעה ממסד הנתונים שמתחת ל-Priority (SQL Server או Oracle). קוד השגיאה המדויק אומר מה קרה: נעילה, דיסק מלא, טבלה פגומה אחרי שחזור וכדומה.',
    ),
    why: {
      en: 'The message comes from the database, not from Priority’s own checks. Usually something changed on the database server (a restore, a server move, a full disk), or one screen or program has a broken database step.',
      he: 'ההודעה מגיעה ממסד הנתונים, ולא מהבדיקות של Priority עצמה. בדרך כלל משהו השתנה בשרת מסד הנתונים (שחזור, העברת שרת, דיסק מלא), או שבמסך או בתוכנית אחת יש שלב תקול מול מסד הנתונים.',
    },
    reproduce: [
      q('Repeat the same action and capture the full SQL/Oracle error text.', 'חזור על אותה פעולה ותעד את טקסט שגיאת ה-SQL/Oracle המלא.'),
    ],
    questions: [
      q('What is the exact SQL/Oracle error code?', 'מהו קוד השגיאה המדויק של SQL/Oracle?'),
      q('Was there a recent restore, server move or SQL change?', 'האם היה לאחרונה שחזור, העברת שרת או שינוי ב-SQL?'),
      q('Does it happen in one form or report only, or everywhere?', 'האם זה קורה רק במסך או בדוח אחד, או בכל מקום?'),
    ],
    checks: [
      q('Copy the full error text exactly (codes like 80040e14 or ORA-…); it is the main clue.', 'העתק את טקסט השגיאה המלא בדיוק (קודים כמו 80040e14 או ORA-…); זה הרמז העיקרי.'),
      { ...q('Check whether it happens in one form or report only: try a different screen with the same user.', 'בדוק אם זה קורה רק במסך או דוח אחד: נסה מסך אחר עם אותו משתמש.'), expect: { en: 'Only one screen fails: the problem is in that screen or report (ask whether it was customized). Every screen fails: the problem is the database server itself.', he: 'רק מסך אחד נכשל: הבעיה במסך או בדוח הזה (שאל אם בוצעו בו התאמות). כל המסכים נכשלים: הבעיה בשרת מסד הנתונים עצמו.' } },
      q('Ask IT whether the database server disk is full or a restore or move happened recently.', 'שאל את ה-IT אם הדיסק של שרת מסד הנתונים מלא, או אם היה שחזור או העברה לאחרונה.'),
    ],
    terms: [
      { term: { en: 'SQL Server / Oracle', he: 'SQL Server / Oracle' }, meaning: { en: 'The database software that stores Priority’s data under the hood.', he: 'תוכנת מסד הנתונים ששומרת את הנתונים של Priority מאחורי הקלעים.' } },
      { term: { en: 'Restore', he: 'שחזור' }, meaning: { en: 'Bringing the database back from a backup copy.', he: 'החזרת מסד הנתונים מעותק גיבוי.' } },
      { term: { en: 'Error code', he: 'קוד שגיאה' }, meaning: { en: 'The number in the database message (for example 80040e14 or ORA-…) that tells what went wrong.', he: 'המספר בהודעת מסד הנתונים (למשל 80040e14 או ORA-…) שמראה מה השתבש.' } },
    ],
  },
  licensing: {
    meaning: q(
      'Priority counts users against the licences bought. "Too many users" when few are working usually means old sessions that did not close, or a different licence type (mobile, API) being used up.',
      'Priority סופרת משתמשים מול הרישיונות שנרכשו. הודעה על יותר מדי משתמשים כשמעטים עובדים בדרך כלל אומרת שיש חיבורים ישנים שלא נסגרו, או שנגמר סוג רישיון אחר (מובייל, API).',
    ),
    why: {
      en: 'The licence sets how many users and which modules (Mobile, WMS, API) the company may use. A licence message means a limit was reached, or the flags on the users do not match what the licence covers.',
      he: 'הרישיון קובע כמה משתמשים ואילו מודולים (מובייל, WMS, ‏API) החברה רשאית להפעיל. הודעת רישיון אומרת שהגיעו למגבלה, או שהסימונים על המשתמשים לא תואמים למה שהרישיון כולל.',
    },
    reproduce: [
      q('Log in when the same number of users are connected and capture the exact message.', 'התחבר כשאותו מספר משתמשים מחוברים ותעד את ההודעה המדויקת.'),
    ],
    questions: [
      q('What is the exact licence message, and how many users were connected at the time?', 'מהי הודעת הרישיון המדויקת, וכמה משתמשים היו מחוברים באותו זמן?'),
      q('Is it a named-user, concurrent or API licence issue?', 'האם מדובר ברישיון שמי, רישיון בו-זמני או רישיון API?'),
      q('Were licences bought or changed recently, and was the new licence file applied?', 'האם נרכשו או שונו רישיונות לאחרונה, והאם קובץ הרישיון החדש הוטען?'),
    ],
    checks: [
      q('Search the menu for the list of logged-in users and count who is really connected right now.', 'חפש בתפריט את רשימת המשתמשים המחוברים וספור מי באמת מחובר עכשיו.'),
      q('Look for old sessions (users who closed the browser without logging out) and ask them to log out properly.', 'חפש חיבורים ישנים (משתמשים שסגרו את הדפדפן בלי להתנתק) ובקש מהם להתנתק כראוי.'),
      { ...q('Check whether mobile or API users are also counted, and which licence type ran out.', 'בדוק אם גם משתמשי מובייל או API נספרים, ואיזה סוג רישיון נגמר.'), where: { en: 'User Permissions form (System Management > System Maintenance > Users > User Permissions): the App-Only License and Priority Mobile flags', he: 'מסך הרשאות מערכת למשתמש ‏(System Management > System Maintenance > Users > User Permissions): הסימונים App-Only License ו-Priority Mobile' }, expect: { en: 'The number of users marked App-Only License matches the application users in the licence (checked from 24.0), and a user’s Priority Mobile field is Yes only if Mobile is in the licence.', he: 'מספר המשתמשים שמסומנים App-Only License תואם למספר משתמשי האפליקציה ברישיון (נבדק מגרסה 24.0), והשדה Priority Mobile מסומן Yes רק אם מובייל כלול ברישיון.' } },
    ],
    terms: [
      { term: { en: 'Licence', he: 'רישיון' }, meaning: { en: 'What the company bought from Priority: how many users, and which modules such as Mobile, WMS or API.', he: 'מה שהחברה רכשה מ-Priority: כמה משתמשים, ואילו מודולים כמו מובייל, WMS או API.' } },
      { term: { en: 'API licence', he: 'רישיון API' }, meaning: { en: 'Covers other systems that connect to Priority (a website, Power BI). From 25.1 all API users share one transaction pool based on the licence.', he: 'מכסה מערכות אחרות שמתחברות ל-Priority (אתר, Power BI). מגרסה 25.1 כל משתמשי ה-API חולקים מאגר פעולות אחד לפי הרישיון.' } },
      { term: { en: 'Mobile licence', he: 'רישיון מובייל' }, meaning: { en: 'A user gets Priority Mobile only if Mobile is in the licence and the user’s Priority Mobile field is Yes.', he: 'משתמש מקבל Priority Mobile רק אם מובייל כלול ברישיון והשדה Priority Mobile שלו מסומן Yes.' } },
    ],
  },
  performance: {
    meaning: q(
      'Something takes much longer than before. Usually it is one heavy report or procedure run over too much data (a wide date range), not the whole system.',
      'משהו לוקח הרבה יותר זמן מבעבר. בדרך כלל זה דוח או פרוצדורה אחת כבדה שמורצת על יותר מדי נתונים (טווח תאריכים רחב), ולא כל המערכת.',
    ),
    why: {
      en: 'A report reads every record that matches its parameters, so a wide input (all customers, all years) means a huge amount of data to read. A custom report can also be slow even with small input if it was not written efficiently.',
      he: 'דוח קורא כל רשומה שמתאימה לפרמטרים שלו, ולכן קלט רחב (כל הלקוחות, כל השנים) אומר כמות עצומה של נתונים לקרוא. דוח מותאם יכול להיות איטי גם עם קלט קטן, אם הוא לא נכתב ביעילות.',
    },
    reproduce: [
      q('Run the same form or report with the same parameters and time it.', 'הרץ את אותו מסך או דוח עם אותם פרמטרים ומדוד את הזמן.'),
      q('Repeat with a smaller date range or fewer records and compare.', 'חזור עם טווח תאריכים קטן יותר או פחות רשומות, והשווה.'),
    ],
    questions: [
      q('Which form, report or procedure is slow, and how long does it take?', 'איזה מסך, דוח או פרוצדורה איטיים, וכמה זמן זה לוקח?'),
      q('Since when, and is it slow for everyone or one user?', 'ממתי, והאם זה איטי לכולם או למשתמש אחד?'),
      q('Which parameters do you run it with (dates, all years, all customers)?', 'עם אילו פרמטרים אתם מריצים (תאריכים, כל השנים, כל הלקוחות)?'),
    ],
    checks: [
      {
        ...q('Run the same report or screen yourself with the customer’s parameters and time it with a stopwatch.', 'הרץ בעצמך את אותו דוח או מסך עם הפרמטרים של הלקוח ומדוד את הזמן בשעון עצר.'),
        expect: {
          en: 'A time in seconds or minutes to compare against. If it stops with a time-limit message instead of finishing, the system constants TIMEOUTPROC (programs, from 24.1) or MAXREPTIME (reports, from 25.1) stopped it: ask the system manager.',
          he: 'זמן בשניות או בדקות להשוואה. אם הוא נעצר עם הודעה על מגבלת זמן במקום להסתיים, עצרו אותו קבועי המערכת TIMEOUTPROC (תוכניות, מגרסה 24.1) או MAXREPTIME (דוחות, מגרסה 25.1): פנה למנהל המערכת.',
        },
      },
      {
        ...q('Run it again with a short date range (one month); if it is fast, the data range is the cause.', 'הרץ שוב עם טווח תאריכים קצר (חודש אחד); אם זה מהיר, היקף הנתונים הוא הסיבה.'),
        expect: {
          en: 'Fast: advise the customer to narrow the input. Still slow with small input: if the report is custom (its name often starts with a four-letter customer prefix), pass it to the developer to check its optimisation.',
          he: 'מהיר: המלץ ללקוח לצמצם את הקלט. עדיין איטי עם קלט קטן: אם הדוח מותאם (השם שלו לרוב מתחיל בקידומת של ארבע אותיות), העבר אותו למפתח לבדיקת אופטימיזציה.',
        },
      },
      {
        ...q('Check whether other screens are slow too at the same time; if only one is, it is that report, not the server.', 'בדוק אם גם מסכים אחרים איטיים באותו זמן; אם רק אחד, הבעיה בדוח הזה ולא בשרת.'),
        expect: {
          en: 'Only this report is slow: it is the report. Everything in Priority is slow, or only for one user: it may be the server or the network, so pass it to IT.',
          he: 'רק הדוח הזה איטי: הבעיה בדוח. כל Priority איטית, או רק אצל משתמש אחד: ייתכן שזו בעיית שרת או רשת, ולכן העבר ל-IT.',
        },
      },
    ],
    terms: [
      { term: { en: 'Parameters (input)', he: 'פרמטרים (קלט)' }, meaning: { en: 'The values you fill in before a report runs, such as dates, customers or items. The wider they are, the more data the report reads.', he: 'הערכים שממלאים לפני שהדוח רץ, כמו תאריכים, לקוחות או פריטים. ככל שהם רחבים יותר, הדוח קורא יותר נתונים.' } },
      { term: { en: 'Procedure', he: 'פרוצדורה' }, meaning: { en: 'A Priority program that runs a series of steps, for example a calculation or an update of many records.', he: 'תוכנית ב-Priority שמריצה סדרת שלבים, למשל חישוב או עדכון של הרבה רשומות.' } },
      { term: { en: 'Custom report', he: 'דוח מותאם' }, meaning: { en: 'A report built for this customer by a partner or developer, not standard Priority. Its speed depends on how it was written.', he: 'דוח שנבנה עבור הלקוח הזה על ידי שותף או מפתח, ולא דוח סטנדרטי של Priority. המהירות שלו תלויה באופן שבו נכתב.' } },
      { term: { en: 'System constant', he: 'קבוע מערכת' }, meaning: { en: 'A system-wide setting the system manager controls. TIMEOUTPROC and MAXREPTIME set how long programs and reports may run.', he: 'הגדרה כללית למערכת שמנהל המערכת שולט בה. TIMEOUTPROC ו-MAXREPTIME קובעים כמה זמן תוכניות ודוחות רשאים לרוץ.' } },
    ],
  },
  upgrades: {
    meaning: q(
      'Something stopped working after a version upgrade or cumulative update (CU). Often a fix (CU) is missing, or customised screens, reports or procedures need adjusting to the new version.',
      'משהו הפסיק לעבוד אחרי שדרוג גרסה או עדכון מצטבר (CU). לעתים קרובות חסר עדכון (CU), או שמסכים, דוחות או פרוצדורות מותאמים צריכים התאמה לגרסה החדשה.',
    ),
    why: {
      en: 'Each version can change how existing things behave, and the release notes mark those changes. Screens or reports built for the customer can rely on something that changed or was removed, so they need the developer.',
      he: 'כל גרסה יכולה לשנות את ההתנהגות של דברים קיימים, ותיעוד השינויים (release notes) מסמן את השינויים האלה. מסכים או דוחות שנבנו עבור הלקוח יכולים להסתמך על משהו שהשתנה או הוסר, ולכן צריך את המפתח.',
    },
    reproduce: [
      q('On the upgraded version, repeat the action that stopped working and note the exact step where it fails.', 'בגרסה המשודרגת, חזור על הפעולה שהפסיקה לעבוד ורשום באיזה שלב בדיוק היא נכשלת.'),
    ],
    questions: [
      q('From which version to which version, and was the latest CU applied after the upgrade?', 'מאיזו גרסה לאיזו גרסה, והאם הותקן ה-CU העדכני אחרי השדרוג?'),
      q('What stopped working after the upgrade?', 'מה הפסיק לעבוד אחרי השדרוג?'),
      q('Is the broken screen, report or procedure a customised one (made for you) or standard Priority?', 'האם המסך, הדוח או הפרוצדורה שנפגעו מותאמים אישית (נבנו עבורכם) או סטנדרטיים של Priority?'),
    ],
    checks: [
      {
        ...q('Ask for the exact version shown in Help → About (or the version line on the login screen) before and after.', 'בקש את הגרסה המדויקת שמופיעה ב„עזרה ← אודות” (או בשורת הגרסה במסך הכניסה) לפני ואחרי.'),
        where: { en: 'Help > About Priority', he: 'תפריט העזרה > אודות Priority' },
        expect: {
          en: 'Two version numbers, such as 24.1 before and 25.1 after. On-premises, also ask for the BIN version (for example 22.1.21).',
          he: 'שני מספרי גרסה, למשל 24.1 לפני ו-25.1 אחרי. בהתקנה מקומית, בקש גם את גרסת ה-BIN (למשל 22.1.21).',
        },
      },
      {
        ...q('Check whether the broken screen or report is customised: its name usually starts with the customer’s prefix.', 'בדוק אם המסך או הדוח שנפגע מותאם אישית: השם שלו בדרך כלל מתחיל בקידומת של הלקוח.'),
        expect: {
          en: 'Customised: it goes to the partner or developer, with both version numbers and the release-note reference. Standard Priority: continue with the release notes.',
          he: 'מותאם: זה עובר לשותף או למפתח, עם שני מספרי הגרסה וההפניה לתיעוד השינויים. סטנדרטי של Priority: המשך לתיעוד השינויים.',
        },
      },
      {
        ...q('Look up the release notes of the new version for this area, and confirm the latest CU is installed.', 'חפש בהערות הגרסה של הגרסה החדשה את התחום הזה, וודא שה-CU העדכני מותקן.'),
        where: {
          en: 'Priority’s release notes, one file per version: cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf (_H for Hebrew)',
          he: 'תיעוד השינויים של Priority, קובץ לכל גרסה: cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf (_E לאנגלית)',
        },
        expect: {
          en: 'Read every version between the old and the new one. Look first for items marked as changed behaviour and the "Important notes for upgrading" section; also search the Removed Entities list for the screen or report name.',
          he: 'קרא כל גרסה שבין הישנה לחדשה. חפש קודם פריטים עם סימון "משנה התנהגות" ואת פרק "הערות חשובות הנוגעות לשדרוג"; חפש גם את שם המסך או הדוח ברשימת Removed Entities.',
        },
      },
    ],
    terms: [
      { term: { en: 'CU (cumulative update)', he: 'CU (עדכון מצטבר)' }, meaning: { en: 'A package of fixes for a version, installed after the version itself.', he: 'חבילת תיקונים לגרסה, שמותקנת אחרי הגרסה עצמה.' } },
      { term: { en: 'Release notes', he: 'תיעוד שינויים (release notes)' }, meaning: { en: 'Priority’s document for each version listing what is new and what behaves differently.', he: 'המסמך של Priority לכל גרסה, שמפרט מה חדש ומה מתנהג אחרת.' } },
      { term: { en: 'Changed behaviour', he: 'משנה התנהגות' }, meaning: { en: 'A mark in the release notes for changes that apply immediately with the upgrade. Check these first.', he: 'סימון בתיעוד השינויים לשינויים שחלים מיד עם השדרוג. את אלה בודקים קודם.' } },
      { term: { en: 'Customised (private development)', he: 'מותאם (פיתוח פרטי)' }, meaning: { en: 'A screen, report or program built for one customer by a partner or developer. After an upgrade, the developer checks and fixes it.', he: 'מסך, דוח או תוכנית שנבנו ללקוח אחד על ידי שותף או מפתח. אחרי שדרוג, המפתח בודק ומתקן אותם.' } },
      { term: { en: 'BIN version', he: 'גרסת BIN' }, meaning: { en: 'The version of Priority’s program files, which can be updated separately from the version number.', he: 'הגרסה של קובצי התוכנה של Priority, שאפשר לעדכן בנפרד ממספר הגרסה.' } },
    ],
  },
  login: {
    meaning: q(
      'The user cannot get into Priority. Usually it is a wrong or expired password, a locked user after several failed tries, or a single sign-on (SSO) setting.',
      'המשתמש לא מצליח להיכנס ל-Priority. בדרך כלל מדובר בסיסמה שגויה או שפג תוקפה, במשתמש שננעל אחרי כמה ניסיונות כושלים, או בהגדרת כניסה אחידה (SSO).',
    ),
    why: {
      en: 'Priority lets a user in only when the user is active and the password follows the company’s password policy, which can make passwords expire after a set number of days. An inactive user cannot log in even with the right password.',
      he: 'Priority מכניסה משתמש רק כשהוא פעיל והסיסמה עומדת במדיניות הסיסמאות של החברה, שיכולה לקבוע שהסיסמה פגה אחרי מספר ימים. משתמש לא פעיל לא יכול להיכנס גם עם הסיסמה הנכונה.',
    },
    reproduce: [
      q('Try to log in with the same user from the same interface (Web or Windows).', 'נסה להתחבר עם אותו משתמש מאותו ממשק (וב או Windows).'),
      qa('otherUser', 'Try with another user and in another browser.', 'נסה עם משתמש אחר ובדפדפן אחר.'),
    ],
    questions: [
      q('What exactly appears when logging in? Web or Windows interface?', 'מה בדיוק מופיע בניסיון ההתחברות? בממשק וב או Windows?'),
      q('Did the user enter a wrong password several times recently? (accounts can be locked after repeated failures)', 'האם המשתמש הקליד סיסמה שגויה מספר פעמים לאחרונה? (חשבון עלול להינעל אחרי ניסיונות כושלים)'),
      q('Does the company log in with SSO (Microsoft / Azure AD) or with a Priority password?', 'האם בחברה נכנסים עם SSO (Microsoft / Azure AD) או עם סיסמת Priority?'),
    ],
    checks: [
      {
        ...q('Open the Users form (search the menu for "Users"), find the user, and check it is active and not locked.', 'פתח את מסך המשתמשים (חפש בתפריט „משתמשים”), מצא את המשתמש, ובדוק שהוא פעיל ולא נעול.'),
        where: {
          en: 'User Permissions form: System Management > System Maintenance > Users > User Permissions, Permissions tab',
          he: 'מסך הרשאות מערכת למשתמש (System Management > System Maintenance > Users > User Permissions), לשונית הרשאות',
        },
        expect: {
          en: 'The user is not flagged Inactive User (some versions show an Active User box instead, which must be checked). Changing the flag is for the customer’s administrator. Whether Priority locks a user after wrong passwords is not documented publicly: check in your environment.',
          he: 'השדה משתמש פעיל מסומן (בחלק מהגרסאות מופיע במקומו Inactive User, שצריך להיות לא מסומן). שינוי הסימון נעשה על ידי מנהל המערכת של הלקוח. האם Priority נועלת משתמש אחרי סיסמאות שגויות לא מתועד באופן ציבורי: בדוק בסביבה שלך.',
        },
      },
      {
        ...q('Ask the user to try once in a private (incognito) browser window, typing the password by hand.', 'בקש מהמשתמש לנסות פעם אחת בחלון גלישה פרטית, ולהקליד את הסיסמה ידנית.'),
        expect: {
          en: 'Works there: the browser on that computer (a saved wrong password or old data) is the cause. Same failure: it is the user or the password; the user can click Forgot Password on the login screen, or the administrator sets a new one with Assign Password.',
          he: 'שם זה עובד: הסיבה בדפדפן במחשב הזה (סיסמה שגויה שמורה או נתונים ישנים). אותו כשל: הבעיה במשתמש או בסיסמה; המשתמש יכול ללחוץ על שכחתי סיסמה במסך הכניסה, או שמנהל המערכת קובע סיסמה חדשה בתוכנית שינוי סיסמאות.',
        },
      },
      {
        ...q('If only some users fail after an SSO change, compare a working user’s login settings with a failing one’s.', 'אם רק חלק מהמשתמשים נכשלים אחרי שינוי SSO, השווה את הגדרות הכניסה של משתמש שעובד לאלה של משתמש שנכשל.'),
        expect: {
          en: 'Look for a difference in the email address or the sign-in method (Google or Microsoft). For cloud users of Priority Accounts, the email the user types must match the email on their employee record in Priority.',
          he: 'חפש הבדל בכתובת המייל או בשיטת הכניסה (Google או Microsoft). במשתמשי ענן של Priority Accounts, המייל שהמשתמש מקליד חייב להיות זהה למייל ברשומת העובד שלו ב-Priority.',
        },
      },
    ],
    terms: [
      { term: { en: 'SSO (single sign-on)', he: 'SSO (כניסה אחידה)' }, meaning: { en: 'Logging in with the company’s Microsoft or Google account instead of a separate Priority password.', he: 'כניסה עם חשבון Microsoft או Google של החברה, במקום סיסמת Priority נפרדת.' } },
      { term: { en: 'Priority Accounts', he: 'Priority Accounts' }, meaning: { en: 'Priority’s newer sign-in for cloud customers: a Google or Microsoft account plus a code sent by email.', he: 'שיטת הכניסה החדשה של Priority ללקוחות ענן: חשבון Google או Microsoft ועוד קוד שנשלח במייל.' } },
      { term: { en: 'Password policy', he: 'מדיניות סיסמאות' }, meaning: { en: 'The company’s rules for passwords: how many days one stays valid, the minimum length, and whether it must be complex.', he: 'הכללים של החברה לסיסמאות: כמה ימים סיסמה תקפה, אורך מינימלי, והאם היא חייבת להיות מורכבת.' } },
      { term: { en: 'Inactive user', he: 'משתמש לא פעיל' }, meaning: { en: 'A user switched off in User Permissions. It cannot log in, even with the right password.', he: 'משתמש שסומן כלא פעיל במסך הרשאות מערכת למשתמש. הוא לא יכול להיכנס, גם עם הסיסמה הנכונה.' } },
      { term: { en: 'Private (incognito) window', he: 'חלון גלישה פרטית' }, meaning: { en: 'A browser window that ignores saved passwords and stored data, so it shows whether the browser is the cause.', he: 'חלון דפדפן שמתעלם מסיסמאות שמורות ומנתונים שנשמרו, ולכן מראה אם הדפדפן הוא הסיבה.' } },
    ],
  },
  api: {
    meaning: q(
      'Another system talks to Priority through its API. The HTTP code and the response text say why it fails: 400 is Priority refusing the request with a message (bad data, or a user or licence setup), 401 is wrong login details, 403 is no permission, 429 is too many calls too fast, 5xx is an error inside Priority.',
      'מערכת אחרת מדברת עם Priority דרך ה-API. קוד ה-HTTP וטקסט התשובה אומרים למה זה נכשל: 400 Priority דוחה את הבקשה עם הודעה (נתונים שגויים, או הגדרת משתמש או רישיון), 401 פרטי התחברות שגויים, 403 אין הרשאה, 429 יותר מדי בקשות מהר מדי, 5xx שגיאה בתוך Priority.',
    ),
    why: {
      en: 'The API works through Priority’s normal screens, so the same checks and messages a user would see also apply to the integration. A failing call is usually the login details, the API user’s setup, or the data that was sent.',
      he: 'ה-API עובד דרך המסכים הרגילים של Priority, ולכן אותן בדיקות והודעות שמשתמש היה רואה חלות גם על הממשק. קריאה שנכשלת נובעת בדרך כלל מפרטי ההתחברות, מהגדרת משתמש ה-API או מהנתונים שנשלחו.',
    },
    reproduce: [
      q('Repeat the same request (endpoint, method, authentication) in a tool like Postman and capture the status and response body.', 'חזור על אותה בקשה (endpoint, שיטה, אימות) בכלי כמו Postman ותעד את הסטטוס ואת גוף התשובה.'),
    ],
    questions: [
      q('Which endpoint and which authentication (basic, PAT, OAuth)?', 'איזה endpoint ואיזה אימות (basic, PAT, OAuth)?'),
      qa('error', 'What HTTP status and response text does one failing call return?', 'איזה סטטוס HTTP וטקסט תשובה מחזירה קריאה אחת שנכשלה?'),
      q('Is the user defined as an API user with an API licence?', 'האם המשתמש מוגדר כמשתמש API עם רישיון API?'),
      q('Did the API user’s password or token change, or did call volume grow recently?', 'האם הסיסמה או הטוקן של משתמש ה-API השתנו, או שכמות הבקשות גדלה לאחרונה?'),
    ],
    checks: [
      {
        ...qa('error', 'Ask the developer for the exact HTTP status code and the response text of one failing call.', 'בקש מהמפתח את קוד ה-HTTP המדויק ואת טקסט התשובה של קריאה אחת שנכשלה.'),
        expect: {
          en: 'A number (such as 400, 401 or 429) and the full response text. For a 400 the text is usually Priority’s own message: doing the same action by hand in the same screen with the same values usually shows it too. Real passwords or tokens must never be pasted into the ticket.',
          he: 'מספר (למשל 400, 401 או 429) ואת טקסט התשובה המלא. ב-400 הטקסט הוא בדרך כלל הודעה של Priority עצמה: ביצוע אותה פעולה ידנית באותו מסך עם אותם ערכים בדרך כלל מציג אותה גם כן. אסור להדביק בקריאה סיסמאות או טוקנים אמיתיים.',
        },
      },
      {
        ...q('In the Users form, open the API user and check it is active, not locked, and has an API licence.', 'במסך המשתמשים, פתח את משתמש ה-API ובדוק שהוא פעיל, לא נעול, ויש לו רישיון API.'),
        where: {
          en: 'Personnel File form, API User Name field (for a token: the REST Interface Access Tokens form)',
          he: 'מסך Personnel File, השדה API User Name (לטוקן: מסך REST Interface Access Tokens)',
        },
        expect: {
          en: 'The integration logs in with the API User Name, which is different from the normal login name. When the login works, a simple call to serviceRoot/GetLoginName returns that user name.',
          he: 'הממשק מתחבר עם ה-API User Name, שהוא שונה משם הכניסה הרגיל. כשההתחברות עובדת, קריאה פשוטה ל-serviceRoot/GetLoginName מחזירה את שם המשתמש הזה.',
        },
      },
      {
        ...q('If it is 429 or many 401s in a row, ask them to slow down and retry with a pause, and to move from basic auth to a personal access token (PAT).', 'אם זה 429 או הרבה 401 ברצף, בקש מהם להאט ולנסות שוב עם השהיה, ולעבור מאימות basic לטוקן אישי (PAT).'),
        expect: {
          en: 'Two things give 429: too many calls (in the cloud, up to 100 calls a minute) or a login lock (from 26.1, 3 failed logins in 10 minutes lock the user for 30 minutes, even with the right password). After the password or token is fixed in the other system, wait 30 minutes before retrying.',
          he: 'שני דברים מחזירים 429: יותר מדי קריאות (בענן, עד 100 קריאות בדקה) או נעילת כניסה (מגרסה 26.1, 3 כניסות כושלות בתוך 10 דקות נועלות את המשתמש ל-30 דקות, גם עם הסיסמה הנכונה). אחרי שהסיסמה או הטוקן תוקנו במערכת השנייה, חכה 30 דקות לפני ניסיון חוזר.',
        },
      },
    ],
    terms: [
      { term: { en: 'HTTP status code', he: 'קוד סטטוס HTTP' }, meaning: { en: 'The number every API answer starts with: 200/201 means it worked, 4xx means the request was refused, 5xx means an error on the server.', he: 'המספר שכל תשובת API מתחילה בו: 200/201 אומר שזה עבד, 4xx אומר שהבקשה נדחתה, 5xx אומר שגיאה בשרת.' } },
      { term: { en: 'API user / API User Name', he: 'משתמש API / API User Name' }, meaning: { en: 'The Priority user an integration logs in with. It must be defined as an API user, and its API User Name is set in the Personnel File form.', he: 'משתמש Priority שהממשק מתחבר איתו. הוא חייב להיות מוגדר כמשתמש API, וה-API User Name שלו נקבע במסך Personnel File.' } },
      { term: { en: 'Basic authentication', he: 'אימות Basic' }, meaning: { en: 'Logging in with a user name and password on every call. Priority marks it as deprecated.', he: 'התחברות עם שם משתמש וסיסמה בכל קריאה. Priority הגדירה אותה כמיושנת.' } },
      { term: { en: 'PAT (personal access token)', he: 'PAT (טוקן אישי)' }, meaning: { en: 'A token an administrator creates in the REST Interface Access Tokens form, used instead of a password.', he: 'אסימון שמנהל יוצר במסך REST Interface Access Tokens, ומשמש במקום סיסמה.' } },
      { term: { en: '429 (too many requests)', he: '429 (יותר מדי בקשות)' }, meaning: { en: 'Priority’s answer when calls come too fast, or while the API user is locked after failed logins.', he: 'התשובה של Priority כשהקריאות מגיעות מהר מדי, או כשמשתמש ה-API נעול אחרי כניסות כושלות.' } },
    ],
  },
  backup: {
    meaning: q(
      'Backups run outside Priority, on the database server. A failed backup is usually space, permissions or the backup job’s settings, and the backup log shows which.',
      'גיבויים רצים מחוץ ל-Priority, על שרת מסד הנתונים. גיבוי שנכשל הוא בדרך כלל בגלל מקום, הרשאות או הגדרות משימת הגיבוי, ויומן הגיבוי מראה מה מהם.',
    ),
    why: {
      en: 'Priority does not make the backup itself: a backup job on the database server does, under a user of its own. When the disk fills up or that user loses access, the job fails even though Priority works normally.',
      he: 'Priority לא מבצעת את הגיבוי בעצמה: משימת גיבוי על שרת מסד הנתונים מבצעת אותו, תחת משתמש משלה. כשהדיסק מתמלא או שהמשתמש הזה מאבד גישה, המשימה נכשלת למרות ש-Priority עובדת כרגיל.',
    },
    reproduce: [
      q('Run the backup manually and capture its log.', 'הרץ את הגיבוי ידנית ותעד את היומן שלו.'),
    ],
    questions: [
      q('Which backup method, and what does the backup log show?', 'באיזו שיטת גיבוי, ומה מציג יומן הגיבוי?'),
      q('When did the last successful backup finish?', 'מתי הסתיים הגיבוי המוצלח האחרון?'),
    ],
    checks: [
      {
        ...q('Ask IT for the backup log of the last failed run and the last successful one.', 'בקש מה-IT את יומן הגיבוי של הריצה האחרונה שנכשלה ושל האחרונה שהצליחה.'),
        expect: {
          en: 'The failed run’s log usually names the reason (space, access, settings). The date of the last successful run tells how long there has been no backup.',
          he: 'היומן של הריצה שנכשלה בדרך כלל מציין את הסיבה (מקום, גישה, הגדרות). התאריך של הריצה המוצלחת האחרונה מראה כמה זמן אין גיבוי.',
        },
      },
      q('Check there is enough free disk space where the backup is written.', 'ודא שיש מספיק מקום פנוי בדיסק שאליו נכתב הגיבוי.'),
      q('Confirm the backup job still runs as a user with access to the database and the backup folder.', 'ודא שמשימת הגיבוי עדיין רצה תחת משתמש עם גישה למסד הנתונים ולתיקיית הגיבוי.'),
    ],
    terms: [
      { term: { en: 'Database server', he: 'שרת מסד הנתונים' }, meaning: { en: 'The computer that stores Priority’s data. Backups run there, outside Priority.', he: 'המחשב ששומר את הנתונים של Priority. הגיבויים רצים שם, מחוץ ל-Priority.' } },
      { term: { en: 'Backup job', he: 'משימת גיבוי' }, meaning: { en: 'The scheduled task on the server that copies the database to a backup file. IT owns it.', he: 'המשימה המתוזמנת בשרת שמעתיקה את מסד הנתונים לקובץ גיבוי. היא באחריות ה-IT.' } },
      { term: { en: 'Backup log', he: 'יומן גיבוי' }, meaning: { en: 'The record each backup run writes: when it ran, whether it succeeded, and the error if it failed.', he: 'הרישום שכל ריצת גיבוי כותבת: מתי רצה, אם הצליחה, ומה השגיאה אם נכשלה.' } },
    ],
  },
  tax_authority: {
    meaning: q(
      'Invoices above the threshold need an allocation number from the Israel Tax Authority. Failures usually mean the connection (authorisation) to the Tax Authority expired, or a detail on the invoice is not accepted.',
      'חשבוניות מעל הסף צריכות מספר הקצאה מרשות המסים. כשלים בדרך כלל אומרים שהחיבור (ההרשאה) לרשות המסים פג תוקף, או שפרט בחשבונית לא מתקבל.',
    ),
    why: {
      en: 'The link to the Tax Authority must be renewed every three months, and an authorised employee has to complete a process on the Tax Authority site. When the link expires or that process was not finished, requests are refused; a customer without a VAT file number also blocks the number.',
      he: 'את הקישור לרשות המסים חובה לחדש כל שלושה חודשים, ועובד מוסמך צריך להשלים תהליך באתר רשות המסים. כשהקישור פג או שהתהליך לא הושלם, הבקשות נדחות; גם לקוח בלי מספר תיק במע"מ חוסם את קבלת המספר.',
    },
    reproduce: [
      q('Request an allocation number for one test invoice and note the exact error code.', 'בקש מספר הקצאה עבור חשבונית ניסיון אחת ורשום את קוד השגיאה המדויק.'),
    ],
    questions: [
      q('What is the exact error code from the Tax Authority (e.g. 401, 406)?', 'מהו קוד השגיאה המדויק מרשות המסים (למשל 401, 406)?'),
      q('When was the connection to the Tax Authority last authorised (the token must be renewed periodically)?', 'מתי אושר לאחרונה החיבור לרשות המסים (יש לחדש את ההרשאה מדי פעם)?'),
      q('Does it fail for every invoice above the threshold, or only some customers?', 'האם זה נכשל בכל חשבונית מעל הסף, או רק אצל חלק מהלקוחות?'),
    ],
    checks: [
      {
        ...q('Write down the exact error code returned for one invoice.', 'רשום את קוד השגיאה המדויק שחזר עבור חשבונית אחת.'),
        expect: {
          en: '400 or 401: a connection problem with Priority Connect or a login problem at the Tax Authority. 5XX: a communication problem with Priority Connect or the Tax Authority. 406: the certification process was not completed.',
          he: '400 או 401: בעיית חיבור ל-Priority Connect או בעיית הזדהות מול רשות המסים. 5XX: בעיית תקשורת עם Priority Connect או עם רשות המסים. 406: תהליך ההסמכה לא הסתיים.',
        },
      },
      {
        ...q('Check when the Tax Authority connection was last authorised; if it is old, the person who connected it should re-authorise it.', 'בדוק מתי אושר לאחרונה החיבור לרשות המסים; אם זה מזמן, מי שחיבר אותו צריך לאשר אותו מחדש.'),
        where: {
          en: 'Check: the Check Token Expiry-Tax Authority program (from 25.0). Renew: Set Up Link to Tax Authority(IL), under Financials > General Ledger > Financial Statements > Taxes > Web Interfaces-Tax Authorities(IL)',
          he: 'בדיקה: התוכנית בדיקת תוקף טוקן רשות המסים (מגרסה 25.0). חידוש: אתחול קישור לרשויות המס בישראל, בנתיב כספים > הנהלת חשבונות > דו"חות כספיים > מיסים > ממשקים מקוונים לרשויות המס בישראל',
        },
        expect: {
          en: 'The check shows the exact expiry date. To renew, the authorised employee logs in to the Tax Authority site and enters the code sent by SMS or email; marking Receive Reminders sends a reminder before the next expiry.',
          he: 'הבדיקה מציגה את תאריך התפוגה המדויק. לחידוש, העובד המוסמך מתחבר לאתר רשות המסים ומקליד את הקוד שנשלח ב-SMS או במייל; סימון קבלת תזכורות שולח תזכורת לפני התפוגה הבאה.',
        },
      },
      {
        ...q('Compare a failing invoice with one that got a number: customer tax ID, amount, date.', 'השווה חשבונית שנכשלה לחשבונית שקיבלה מספר: מספר עוסק של הלקוח, סכום, תאריך.'),
        where: { en: 'Customers form: VAT File No. and Type of Tax File fields', he: 'מסך Customers: השדות VAT File No. ו-Type of Tax File' },
        expect: {
          en: 'VAT File No. is filled in, and a business customer has 2 or 3 in Type of Tax File. Once the number is received, it shows in the invoice’s Tax Authorities ID field.',
          he: 'השדה VAT File No. מלא, ולקוח עסקי מסומן 2 או 3 ב-Type of Tax File. אחרי שהמספר מתקבל, הוא מופיע בשדה מזהה רשויות המס בחשבונית.',
        },
      },
    ],
    terms: [
      { term: { en: 'Allocation number', he: 'מספר הקצאה' }, meaning: { en: 'A number the Israel Tax Authority gives an invoice so the customer can deduct the VAT. In Priority it is in the invoice’s Tax Authorities ID field.', he: 'מספר שרשות המסים נותנת לחשבונית כדי שהלקוח יוכל לקזז מע"מ. ב-Priority הוא מופיע בשדה מזהה רשויות המס בחשבונית.' } },
      { term: { en: 'Threshold', he: 'סף' }, meaning: { en: 'The amount before VAT above which an invoice needs an allocation number. It is set in AmountRequiringApp in Financial Constants and follows the Tax Authority’s publications.', he: 'הסכום לפני מע"מ שמעליו חשבונית צריכה מספר הקצאה. הוא מוגדר ב-AmountRequiringApp בקבועי כספים ומתעדכן לפי פרסומי רשות המסים.' } },
      { term: { en: 'Tax Authority connection (token)', he: 'החיבור לרשות המסים (טוקן)' }, meaning: { en: 'The authorisation that lets Priority ask the Tax Authority for numbers. It expires and must be renewed every three months.', he: 'ההרשאה שמאפשרת ל-Priority לבקש מספרים מרשות המסים. היא פגה וחובה לחדש אותה כל שלושה חודשים.' } },
      { term: { en: 'Priority Connect', he: 'Priority Connect' }, meaning: { en: 'The Priority service that links the company to the Tax Authority. On-premises sites need an application server connected to it.', he: 'השירות של Priority שמחבר את החברה לרשות המסים. בהתקנה מקומית צריך שרת אפליקציה מחובר אליו.' } },
    ],
  },
  mobile: {
    meaning: q(
      'The problem is in the Priority phone app or an applet. It is usually the app version, the device, or the applet’s settings, so the same action on another phone tells a lot.',
      'הבעיה באפליקציית Priority לטלפון או ביישומון. בדרך כלל מדובר בגרסת האפליקציה, במכשיר או בהגדרות היישומון, ולכן אותה פעולה בטלפון אחר מלמדת הרבה.',
    ),
    why: {
      en: 'The phone app uses the same Priority user as the web interface, so comparing the two shows whether the app is the cause. A user gets Priority Mobile only if Mobile is in the licence and the user’s Priority Mobile field is Yes.',
      he: 'אפליקציית הטלפון משתמשת באותו משתמש Priority כמו ממשק הווב, ולכן השוואה בין השניים מראה אם האפליקציה היא הסיבה. משתמש מקבל Priority Mobile רק אם Mobile כלול ברישיון והשדה Priority Mobile של המשתמש הוא Yes.',
    },
    reproduce: [
      qa('otherMachine', 'Repeat on the same device and app version, then on another device.', 'חזור על הפעולה באותו מכשיר ובאותה גרסת אפליקציה, ואז במכשיר אחר.'),
    ],
    questions: [
      q('Which app or applet, which device (Android / iPhone) and which version?', 'איזו אפליקציה או יישומון, איזה מכשיר (Android / iPhone) ואיזו גרסה?'),
      q('Does the same action work in the web interface for the same user?', 'האם אותה פעולה עובדת בממשק הווב (בדפדפן) לאותו משתמש?'),
    ],
    checks: [
      q('Ask for the app version (in the app’s settings or About) and the phone model.', 'בקש את גרסת האפליקציה (בהגדרות או ב„אודות” של האפליקציה) ואת דגם הטלפון.'),
      q('Have the user log out of the app, log in again, and retry.', 'בקש מהמשתמש להתנתק מהאפליקציה, להתחבר מחדש ולנסות שוב.'),
      {
        ...q('Try the same action in the web interface with the same user; if it works there, the problem is in the app or applet.', 'נסה את אותה פעולה בממשק הווב (בדפדפן) עם אותו משתמש; אם שם זה עובד, הבעיה באפליקציה או ביישומון.'),
        expect: {
          en: 'Works in the web: the app, the device or the applet is the cause. Fails in the web too: it is the data or the user’s setup, not the phone, so continue as for any Priority problem.',
          he: 'עובד בווב: הסיבה באפליקציה, במכשיר או ביישומון. נכשל גם בווב: הבעיה בנתונים או בהגדרות המשתמש, לא בטלפון, ולכן ממשיכים כמו בכל בעיה ב-Priority.',
        },
      },
    ],
    terms: [
      { term: { en: 'Applet', he: 'יישומון' }, meaning: { en: 'A small screen in the Priority phone app made for one task.', he: 'מסך קטן באפליקציית Priority לטלפון, שנבנה למשימה אחת.' } },
      { term: { en: 'Web interface', he: 'ממשק הווב' }, meaning: { en: 'Priority opened in a browser. The same user and data as in the app, so it is a good comparison.', he: 'Priority שנפתחת בדפדפן. אותו משתמש ואותם נתונים כמו באפליקציה, ולכן זו השוואה טובה.' } },
      { term: { en: 'Priority Mobile (licence)', he: 'Priority Mobile (רישיון)' }, meaning: { en: 'The right to use the phone app: it must be in the company’s licence and switched on for the user.', he: 'הזכות להשתמש באפליקציה לטלפון: היא חייבת להיות ברישיון של החברה ומופעלת למשתמש.' } },
    ],
  },
  web_interface: {
    meaning: q(
      'The problem is in Priority Web in the browser. A browser update, cached old files, blocked pop-ups or an extension often cause it, so another browser or a private window is the fastest test.',
      'הבעיה ב-Priority Web בדפדפן. עדכון דפדפן, קבצים ישנים במטמון, חלונות קופצים חסומים או תוסף גורמים לזה לעתים קרובות, ולכן דפדפן אחר או חלון פרטי הם הבדיקה המהירה ביותר.',
    ),
    why: {
      en: 'The browser keeps copies of Priority’s files, so after an update old copies, a blocked pop-up or an extension can break one screen while Priority itself is fine. If nobody can open the web interface but the Windows client works, the application server is the usual cause, which is for IT.',
      he: 'הדפדפן שומר עותקים של הקבצים של Priority, ולכן אחרי עדכון, עותקים ישנים, חלון קופץ חסום או תוסף יכולים לשבש מסך אחד בזמן ש-Priority עצמה תקינה. אם אף אחד לא מצליח לפתוח את ממשק הווב אבל ממשק Windows עובד, הסיבה הרגילה היא שרת האפליקציה, וזה עניין ל-IT.',
    },
    reproduce: [
      qa('otherBrowser', 'Repeat in the same browser, then in another browser or a private window.', 'חזור על הפעולה באותו דפדפן, ואז בדפדפן אחר או בחלון פרטי.'),
    ],
    questions: [
      qa('otherBrowser', 'Which browser and version? Does it happen in another browser too?', 'איזה דפדפן ובאיזו גרסה? האם זה קורה גם בדפדפן אחר?'),
      q('Did the browser update recently, or was a new extension installed?', 'האם הדפדפן התעדכן לאחרונה, או שהותקן תוסף חדש?'),
    ],
    checks: [
      {
        ...q('Ask the user to open Priority in a private (incognito) window: Ctrl+Shift+N in Chrome/Edge.', 'בקש מהמשתמש לפתוח את Priority בחלון גלישה פרטית: Ctrl+Shift+N בכרום/אדג׳.'),
        expect: {
          en: 'Works there: the browser’s stored files or an extension are the cause. Fails there too: try another browser, then another computer; if it fails everywhere, it is not the browser.',
          he: 'שם זה עובד: הסיבה בקבצים השמורים בדפדפן או בתוסף. נכשל גם שם: נסה דפדפן אחר, ואז מחשב אחר; אם זה נכשל בכל מקום, הבעיה לא בדפדפן.',
        },
      },
      {
        ...q('If it works there, clear the browser cache (Ctrl+Shift+Delete → cached images and files) and retry.', 'אם שם זה עובד, נקה את המטמון של הדפדפן (Ctrl+Shift+Delete ← תמונות וקבצים שמורים) ונסה שוב.'),
        expect: {
          en: 'After clearing, close the browser, open it again and log in: the screen should now work as it did in the private window.',
          he: 'אחרי הניקוי, סגור את הדפדפן, פתח אותו שוב והתחבר: המסך אמור לעבוד כמו בחלון הפרטי.',
        },
      },
      {
        ...q('Check that pop-ups are allowed for the Priority site (the icon at the right of the address bar).', 'ודא שחלונות קופצים מותרים לאתר של Priority (הסמל בצד שורת הכתובת).'),
        where: {
          en: 'In Chrome: the Pop-up blocked icon in the address bar > Always allow pop-ups and redirects from [site] > Done',
          he: 'ב-Chrome: סמל Pop-up blocked בשורת הכתובת > Always allow pop-ups and redirects from [site] > Done',
        },
        expect: {
          en: 'The blocked pop-up icon no longer appears, and repeating the action opens the window that did not open before.',
          he: 'סמל החלון הקופץ החסום כבר לא מופיע, וחזרה על הפעולה פותחת את החלון שלא נפתח קודם.',
        },
      },
    ],
    terms: [
      { term: { en: 'Priority Web', he: 'Priority Web' }, meaning: { en: 'Priority opened in a browser, as opposed to the Windows client installed on the computer. Both use the same data.', he: 'Priority שנפתחת בדפדפן, לעומת ממשק Windows שמותקן במחשב. שניהם עובדים על אותם נתונים.' } },
      { term: { en: 'Cache', he: 'מטמון' }, meaning: { en: 'Copies of website files the browser keeps to load faster. Old copies can break a page after an update.', he: 'עותקים של קובצי אתרים שהדפדפן שומר כדי לטעון מהר יותר. עותקים ישנים יכולים לשבש דף אחרי עדכון.' } },
      { term: { en: 'Private (incognito) window', he: 'חלון גלישה פרטית' }, meaning: { en: 'A browser window without the stored files and usually without extensions, so it shows whether they are the cause.', he: 'חלון דפדפן בלי הקבצים השמורים ובדרך כלל בלי תוספים, ולכן הוא מראה אם הם הסיבה.' } },
      { term: { en: 'Pop-up', he: 'חלון קופץ' }, meaning: { en: 'A new window a site opens. Browsers block them unless the site is allowed.', he: 'חלון חדש שאתר פותח. דפדפנים חוסמים אותם אלא אם האתר מותר.' } },
      { term: { en: 'Extension', he: 'תוסף' }, meaning: { en: 'An add-on installed in the browser (ad blocker, password manager). Some interfere with sites.', he: 'רכיב נוסף שמותקן בדפדפן (חוסם פרסומות, מנהל סיסמאות). חלקם מפריעים לאתרים.' } },
    ],
  },
  reports: {
    meaning: q(
      'A report shows wrong, missing or doubled numbers. Usually it is the parameters (dates, filters), a document that was not finalised, or a recent change in setup, not a bug.',
      'דוח מציג מספרים שגויים, חסרים או כפולים. בדרך כלל הסיבה היא הפרמטרים (תאריכים, מסננים), מסמך שעדיין לא סופי (טיוטה), או שינוי הגדרות לאחרונה, ולא באג.',
    ),
    why: {
      en: 'A report only shows what its input lets through and what the user may see. Since version 22.1, data permissions also limit the input, so two users can get different results with the same values.',
      he: 'דוח מציג רק את מה שהקלט שלו מאפשר ואת מה שהמשתמש רשאי לראות. מגרסה 22.1 הרשאות הנתונים חלות גם על הקלט, ולכן שני משתמשים יכולים לקבל תוצאות שונות עם אותם ערכים.',
    },
    reproduce: [
      q('Run the report with the same parameters, then with a minimal date range.', 'הרץ את הדוח עם אותם פרמטרים, ואז עם טווח תאריכים מינימלי.'),
    ],
    questions: [
      q('Which report, which parameters, and what result did you expect?', 'איזה דוח, עם אילו פרמטרים, ואיזו תוצאה ציפיתם לקבל?'),
      q('Can you give one example (a customer, item or invoice) where the number is wrong, and what it should be?', 'אפשר דוגמה אחת (לקוח, פריט או חשבונית) שבה המספר שגוי, ומה הוא אמור להיות?'),
    ],
    checks: [
      {
        ...q('Ask for a screenshot of the report’s parameter screen, then run it yourself with exactly the same values.', 'בקש צילום מסך של מסך הפרמטרים של הדוח, והרץ אותו בעצמך עם אותם ערכים בדיוק.'),
        where: { en: 'The report’s input (parameters) window, which opens before the report runs.', he: 'חלון הקלט (הפרמטרים) של הדוח, שנפתח לפני שהדוח רץ.' },
        expect: {
          en: 'You get the same result as the customer. If you see data and the user does not, it is most likely the user’s permissions (data permissions, or the branch they work in), not the report.',
          he: 'מתקבלת אותה תוצאה כמו אצל הלקוח. אם אצלך יש נתונים ואצל המשתמש אין, סביר שזו שאלה של ההרשאות של המשתמש (הרשאות נתונים, או הסניף שהוא עובד בו), ולא של הדוח.',
        },
      },
      {
        ...q('Pick one wrong line and open the source document: is it final (not a draft) and inside the dates?', 'בחר שורה אחת שגויה ופתח את מסמך המקור: האם הוא סופי (לא טיוטה) ובתוך טווח התאריכים?'),
        expect: {
          en: 'A document still in draft, or dated outside the range, is the likely reason for that line. If it is final and inside the dates, look at the other filters and the permissions.',
          he: 'מסמך שעדיין בטיוטה, או שהתאריך שלו מחוץ לטווח, הוא כנראה הסיבה לשורה הזו. אם הוא סופי ובתוך התאריכים, בדוק את שאר המסננים ואת ההרשאות.',
        },
      },
      {
        ...q('Compare with another place that shows the same number (e.g. the customer or item ledger) to see which one is right.', 'השווה למקום אחר שמציג את אותו מספר (למשל כרטסת לקוח או פריט) כדי לראות איזה מהם נכון.'),
        expect: {
          en: 'If the other place is right and a standard report is wrong with normal input, escalate to Priority with the version, the input and screenshots. A custom report goes to whoever built it.',
          he: 'אם המקום האחר נכון ודוח סטנדרטי שגוי עם קלט רגיל, העבר ל-Priority עם הגרסה, הקלט וצילומי מסך. דוח מותאם עובר למי שבנה אותו.',
        },
      },
    ],
    terms: [
      { term: { en: 'Parameters (input)', he: 'פרמטרים (קלט)' }, meaning: { en: 'The values filled in before a report runs, such as a date range or a customer.', he: 'הערכים שממלאים לפני שהדוח רץ, למשל טווח תאריכים או לקוח.' } },
      { term: { en: 'Draft (not final)', he: 'טיוטה (לא סופי)' }, meaning: { en: 'A document that was saved but not finalised yet.', he: 'מסמך שנשמר אבל עדיין לא הפך לסופי.' } },
      { term: { en: 'Data permissions', he: 'הרשאות נתונים' }, meaning: { en: 'Limits on which records a user may see, for example by branch. Since version 22.1 they also apply to report input.', he: 'הגבלות על הרשומות שמשתמש רשאי לראות, למשל לפי סניף. מגרסה 22.1 הן חלות גם על הקלט לדוחות.' } },
      { term: { en: 'Ledger', he: 'כרטסת' }, meaning: { en: 'The list of all movements for one customer or item, with the running balance.', he: 'רשימת כל התנועות של לקוח או פריט אחד, עם היתרה המצטברת.' } },
    ],
  },
  hardware_cloud: {
    meaning: q(
      'The problem is in the environment Priority runs on (cloud, server, network) rather than in Priority’s screens. Exact times help match it to server logs.',
      'הבעיה בסביבה ש-Priority רצה עליה (ענן, שרת, רשת) ולא במסכים של Priority. שעות מדויקות עוזרות להתאים ליומני השרת.',
    ),
    why: {
      en: 'Every user works through the same server and network. When one of them is slow or down, many users or a whole office are hit at the same time, and nothing on the user’s own screen explains it.',
      he: 'כל המשתמשים עובדים דרך אותו שרת ואותה רשת. כשאחד מהם איטי או לא זמין, משתמשים רבים או משרד שלם נפגעים באותו זמן, ושום דבר במסך של המשתמש לא מסביר את זה.',
    },
    reproduce: [
      q('Repeat the action and note the exact time and error, to match the server logs.', 'חזור על הפעולה ורשום את השעה והשגיאה המדויקות, כדי להתאים ליומני השרת.'),
    ],
    questions: [
      q('Is this Priority Cloud or your own server? What changed in the environment?', 'האם זה Priority בענן או שרת שלכם? מה השתנה בסביבה?'),
      q('Is it all users at all sites, or one office or network?', 'האם זה כל המשתמשים בכל האתרים, או משרד או רשת אחת?'),
    ],
    checks: [
      {
        ...q('Write down the exact times it happened; they are needed to look at the server logs.', 'רשום את השעות המדויקות שבהן זה קרה; צריך אותן כדי לבדוק את יומני השרת.'),
        expect: {
          en: 'A short list: date, exact time, user and site for each time it happened. With it, whoever runs the server can find the matching lines in the logs.',
          he: 'רשימה קצרה: תאריך, שעה מדויקת, משתמש ואתר לכל פעם שזה קרה. איתה, מי שמנהל את השרת יכול למצוא את השורות המתאימות ביומנים.',
        },
      },
      {
        ...q('Check whether it is all users or one office: ask a user at another site to try.', 'בדוק אם זה כל המשתמשים או משרד אחד: בקש ממשתמש באתר אחר לנסות.'),
        expect: {
          en: 'If the other site works normally, look at the affected office’s network or internet. If everyone is affected, it is the server or the cloud.',
          he: 'אם באתר האחר הכול עובד כרגיל, בדוק את הרשת או האינטרנט במשרד שנפגע. אם כולם נפגעים, הבעיה בשרת או בענן.',
        },
      },
      q('For Priority Cloud, check the Priority status/maintenance announcements for that time.', 'ב-Priority בענן, בדוק אם הייתה הודעת תחזוקה או תקלה של Priority באותה שעה.'),
    ],
    terms: [
      { term: { en: 'Priority Cloud', he: 'Priority בענן' }, meaning: { en: 'Priority hosted by Priority Software, not on the customer’s own server.', he: 'Priority שמאוחסנת אצל Priority Software, ולא על שרת של הלקוח.' } },
      { term: { en: 'Server logs', he: 'יומני השרת' }, meaning: { en: 'Files where the server records what happened and when; exact times are needed to find the right lines.', he: 'קבצים שבהם השרת רושם מה קרה ומתי; צריך שעות מדויקות כדי למצוא את השורות הנכונות.' } },
      { term: { en: 'Network', he: 'רשת' }, meaning: { en: 'The connection between the users’ computers and the Priority server: the office network and the internet.', he: 'החיבור בין המחשבים של המשתמשים לשרת של Priority: הרשת המשרדית והאינטרנט.' } },
    ],
  },
  payments: {
    meaning: q(
      'Payments and bank files go between Priority and an outside party (SHVA, the bank, Masav). The outside party’s error or reference number usually says exactly what was rejected.',
      'תשלומים וקבצי בנק עוברים בין Priority לגורם חיצוני (שב"א, הבנק, מס"ב). השגיאה או מספר האסמכתא של הגורם החיצוני בדרך כלל אומרים בדיוק מה נדחה.',
    ),
    why: {
      en: 'Priority prepares the payment or the file, but the outside party decides whether to accept it. So the answer is usually in their error or reference number, not in Priority’s screens.',
      he: 'Priority מכינה את התשלום או את הקובץ, אבל הגורם החיצוני מחליט אם לקבל אותו. לכן התשובה נמצאת בדרך כלל בשגיאה או במספר האסמכתא שלו, ולא במסכים של Priority.',
    },
    reproduce: [
      q('Repeat the transmission or payment for one record and note the reference number.', 'חזור על השידור או התשלום עבור רשומה אחת ורשום את מספר האסמכתא.'),
    ],
    questions: [
      q('Which payment or bank interface, and what is the exact error or reference number?', 'איזה ממשק תשלום או בנק, ומהי השגיאה או מספר האסמכתא המדויקים?'),
      q('Does it fail for every payment or only some (one bank, one card type)?', 'האם זה נכשל בכל תשלום או רק בחלק (בנק אחד, סוג כרטיס אחד)?'),
    ],
    checks: [
      {
        ...q('Write down the exact error or reference number from SHVA or the bank for one failed payment.', 'רשום את השגיאה או מספר האסמכתא המדויקים משב"א או מהבנק עבור תשלום אחד שנכשל.'),
        expect: {
          en: 'One failed payment with its exact error or reference number, date and amount, ready to look up with SHVA or the bank.',
          he: 'תשלום אחד שנכשל, עם השגיאה או מספר האסמכתא המדויקים, התאריך והסכום, מוכן לבדיקה מול שב"א או הבנק.',
        },
      },
      {
        ...q('Compare a failed payment with one that went through: bank, account details, amount, date.', 'השווה תשלום שנכשל לתשלום שעבר: בנק, פרטי חשבון, סכום, תאריך.'),
        expect: {
          en: 'The detail that differs (bank, account, amount or date) is usually the one that was rejected. If nothing differs, the cause is more likely on the outside party’s side.',
          he: 'הפרט ששונה (בנק, חשבון, סכום או תאריך) הוא בדרך כלל זה שנדחה. אם אין שום הבדל, סביר יותר שהסיבה אצל הגורם החיצוני.',
        },
      },
      q('Ask whether the bank or SHVA changed anything recently (terminal, file format, certificate).', 'שאל אם הבנק או שב"א שינו משהו לאחרונה (מסוף, פורמט קובץ, תעודה).'),
    ],
    terms: [
      { term: { en: 'SHVA', he: 'שב"א' }, meaning: { en: 'The Israeli company that passes credit card transactions between businesses and the card companies.', he: 'החברה הישראלית שמעבירה עסקאות כרטיסי אשראי בין בתי העסק לחברות האשראי.' } },
      { term: { en: 'Masav', he: 'מס"ב' }, meaning: { en: 'The Israeli banks’ clearing centre for payments sent as a file, such as salaries and supplier payments.', he: 'מרכז הסליקה של הבנקים בישראל לתשלומים שנשלחים בקובץ, כמו משכורות ותשלומים לספקים.' } },
      { term: { en: 'Reference number', he: 'מספר אסמכתא' }, meaning: { en: 'The number the outside party gives a transaction; with it they can find the transaction on their side.', he: 'המספר שהגורם החיצוני נותן לפעולה; בעזרתו הוא יכול למצוא את הפעולה אצלו.' } },
    ],
  },
  form_design: {
    meaning: q(
      'The user wants to change how a screen looks (move, hide or add fields and columns). Whether they may do it depends on their design privileges, and the screen itself may be locked for design; designing a printed document is a different privilege.',
      'המשתמש רוצה לשנות איך מסך נראה (להזיז, להסתיר או להוסיף שדות ועמודות). האם מותר למשתמש לעשות זאת תלוי בהרשאות העיצוב שלו, וייתכן שהמסך עצמו נעול לעיצוב; עיצוב מסמך מודפס הוא הרשאה אחרת.',
    ),
    why: {
      en: 'Design rights are extra system rights given to each user separately, and designing printouts is a different right from designing screens. A changed right only takes effect after the user leaves Priority and enters again.',
      he: 'הרשאות עיצוב הן הרשאות מערכת נוספות שניתנות לכל משתמש בנפרד, ועיצוב הדפסות הוא הרשאה אחרת מעיצוב מסכים. הרשאה ששונתה נכנסת לתוקף רק אחרי שהמשתמש יוצא מ-Priority ונכנס שוב.',
    },
    reproduce: [
      q('Log in as the affected user (or ask them to share their screen) and open the same screen, e.g. the customer card.', 'התחבר כמשתמש שנתקל בבעיה (או בקש ממנו לשתף מסך) ופתח את אותו מסך, למשל כרטיס הלקוח.'),
      q('Try the exact design action they want (move, hide or add a field) and write down what happens: the option is missing, greyed out, or shows a message.', 'נסה את פעולת העיצוב המדויקת שהמשתמש רוצה (להזיז, להסתיר או להוסיף שדה) ורשום מה קורה: האפשרות חסרה, אפורה, או שמופיעה הודעה.'),
      qa('otherUser', 'Do the same on the same screen as a user who can design screens, and compare.', 'עשה את אותו הדבר באותו מסך כמשתמש שכן מצליח לעצב מסכים, והשווה.'),
    ],
    questions: [
      q('Which screen, and what exactly do you want to change on it (move, hide or add a field)?', 'באיזה מסך, ומה בדיוק אתם רוצים לשנות בו (להזיז, להסתיר או להוסיף שדה)?'),
      q('What happens when you try: is the design option missing, greyed out, or is there a message?', 'מה קורה כשמנסים: אפשרות העיצוב לא מופיעה, אפורה, או שמופיעה הודעה?'),
      qa('otherUser', 'Can another user design this screen? Can this user design other screens?', 'האם משתמש אחר מצליח לעצב את המסך הזה? האם המשתמש הזה מצליח לעצב מסכים אחרים?'),
      q('Did the user log out and back in after the privileges were changed?', 'האם המשתמש התנתק והתחבר מחדש אחרי שההרשאות שונו?'),
    ],
    checks: [
      {
        ...q('Open the user’s system privileges (the screen where "עיצוב מערכת" / "עיצוב מסמכים" are ticked) and confirm the right one is ticked: document design is for printouts, not for screens. (The names may differ in your version.)', 'פתח את הרשאות המערכת של המשתמש (המסך שבו מסומנים „עיצוב מערכת” / „עיצוב מסמכים”) וודא שהאפשרות הנכונה מסומנת: עיצוב מסמכים מיועד להדפסות ולא למסכים. (השמות עשויים להיות שונים בגרסה שלך.)'),
        where: { en: 'User Permissions form: System Management > System Maintenance > Users > User Permissions', he: 'המסך הרשאות מערכת למשתמש (User Permissions): System Management > System Maintenance > Users > User Permissions' },
        expect: {
          en: 'The user’s line has the screen-design right ticked. If only Document Design is ticked, the user can design printouts (the Design option in a document printout) but not screens.',
          he: 'בשורה של המשתמש מסומנת הרשאת עיצוב המסכים. אם מסומן רק Document Design (עיצוב מסמכים), המשתמש יכול לעצב הדפסות (האפשרות Design בהדפסת מסמך) אבל לא מסכים.',
        },
      },
      {
        ...q('Check whether the user belongs to a privilege group, and whether the group’s settings apply instead of the personal ones.', 'בדוק אם המשתמש משויך לקבוצת הרשאות, והאם ההגדרות של הקבוצה חלות במקום ההגדרות האישיות.'),
        where: { en: 'Users form (System Management > System Maintenance > Users > Users), the Privilege Grp Leader field', he: 'המסך משתמשי מערכת (Users), ‏System Management > System Maintenance > Users > Users, השדה הרשאות לפי (Privilege Grp Leader)' },
        expect: {
          en: 'The field shows the group leader the user inherits privileges from; an empty field means the user is a group leader. Compare with a user who can design screens.',
          he: 'השדה מציג את ראש הקבוצה שהמשתמש יורש ממנו הרשאות; שדה ריק אומר שהמשתמש הוא בעצמו ראש קבוצה. השווה למשתמש שכן מצליח לעצב מסכים.',
        },
      },
      {
        ...q('Ask the user to log out and back in, then try once on a simple screen and once on the customer card, to see if it is one screen or all of them.', 'בקש מהמשתמש להתנתק ולהתחבר מחדש, ואז לנסות פעם במסך פשוט ופעם בכרטיס הלקוח, כדי לראות אם זה מסך אחד או כולם.'),
        expect: {
          en: 'If every screen refuses, it is still the user’s rights. If only one screen refuses, that screen itself is the limit.',
          he: 'אם כל המסכים מסרבים, זו עדיין שאלה של הרשאות המשתמש. אם רק מסך אחד מסרב, המגבלה במסך עצמו.',
        },
      },
    ],
    terms: [
      { term: { en: 'System privileges (User Permissions)', he: 'הרשאות מערכת (User Permissions)' }, meaning: { en: 'Extra rights set per user, such as designing or managing privileges.', he: 'הרשאות נוספות שמוגדרות לכל משתמש בנפרד, כמו עיצוב או ניהול הרשאות.' } },
      { term: { en: 'Document design', he: 'עיצוב מסמכים' }, meaning: { en: 'The right to design printed documents and Word templates, not screens.', he: 'ההרשאה לעצב מסמכים מודפסים ותבניות Word, ולא מסכים.' } },
      { term: { en: 'Privilege group (group leader)', he: 'קבוצת הרשאות (ראש קבוצה)' }, meaning: { en: 'A user whose privileges are copied to every user linked to it.', he: 'משתמש שההרשאות שלו מועתקות לכל המשתמשים שמקושרים אליו.' } },
    ],
  },
  procedures: {
    meaning: q(
      'A procedure is a Priority program that does work in steps (closing a period, building a report, updating data). When one fails, its own message and the parameters it was run with usually say why.',
      'פרוצדורה היא תוכנית ב-Priority שמבצעת עבודה בשלבים (סגירת תקופה, הפקת דוח, עדכון נתונים). כשהיא נכשלת, ההודעה שלה והפרמטרים שאיתם הורצה בדרך כלל מסבירים למה.',
    ),
    why: {
      en: 'A procedure works only on the records its input matches and the user may see (since version 22.1, data permissions also limit the input). Most failures are the input, the user’s permissions, a message nobody read, or a bug in a custom procedure.',
      he: 'פרוצדורה עובדת רק על הרשומות שהקלט שלה מתאים להן ושהמשתמש רשאי לראות (מגרסה 22.1 הרשאות הנתונים חלות גם על הקלט). רוב הכשלים הם הקלט, ההרשאות של המשתמש, הודעה שאף אחד לא קרא, או באג בפרוצדורה מותאמת.',
    },
    reproduce: [
      q('Run the same procedure with the same parameters as the same user, and write down the step where it stops and the exact message.', 'הרץ את אותה פרוצדורה עם אותם פרמטרים כאותו משתמש, ורשום באיזה שלב היא נעצרת ואת ההודעה המדויקת.'),
      q('Run it again with a smaller range (one month, one item) and compare.', 'הרץ שוב עם טווח קטן יותר (חודש אחד, פריט אחד) והשווה.'),
    ],
    questions: [
      q('Which procedure, with which parameters, and at which step does it stop?', 'איזו פרוצדורה, עם אילו פרמטרים, ובאיזה שלב היא נעצרת?'),
      q('Is it a standard Priority procedure or one built for you?', 'האם זו פרוצדורה סטנדרטית של Priority או כזו שנבנתה עבורכם?'),
      q('Did it work before? What changed since then (upgrade, data, settings)?', 'האם היא עבדה בעבר? מה השתנה מאז (שדרוג, נתונים, הגדרות)?'),
    ],
    checks: [
      {
        ...q('Ask for a screenshot of the parameters screen and of the message at the end.', 'בקש צילום מסך של מסך הפרמטרים ושל ההודעה בסוף.'),
        where: { en: 'The input (parameters) screen that opens when the procedure is run from the menu.', he: 'מסך הקלט (הפרמטרים) שנפתח כשמריצים את הפרוצדורה מהתפריט.' },
        expect: {
          en: 'Two screenshots: the values that were used, and the full text of the message. Often the message itself says what to fix (missing data, wrong status).',
          he: 'שני צילומי מסך: הערכים שהוזנו, והנוסח המלא של ההודעה. לעתים קרובות ההודעה עצמה אומרת מה לתקן (נתון חסר, סטטוס שגוי).',
        },
      },
      {
        ...q('Run it yourself with the same parameters, then with a smaller range, and see whether the message changes.', 'הרץ בעצמך עם אותם פרמטרים, ואז עם טווח קטן יותר, ובדוק אם ההודעה משתנה.'),
        expect: {
          en: 'If it works for you but not for the user, check the user’s data permissions. If it finishes with no message and nothing happens, it may run in the background, or, for a procedure that creates records, the errors are in the Load Errors report.',
          he: 'אם אצלך זה עובד ואצל המשתמש לא, בדוק את הרשאות הנתונים של המשתמש. אם היא מסתיימת בלי הודעה ושום דבר לא קורה, ייתכן שהיא רצה ברקע, או, בפרוצדורה שיוצרת רשומות, שהשגיאות נמצאות בדוח Load Errors.',
        },
      },
      {
        ...q('Check whether the procedure is customised (its name usually starts with the customer’s prefix); if so, whoever built it should look too.', 'בדוק אם הפרוצדורה מותאמת אישית (השם שלה בדרך כלל מתחיל בקידומת של הלקוח); אם כן, גם מי שבנה אותה צריך לבדוק.'),
        expect: {
          en: 'A custom procedure usually has a four-letter prefix. Send its developer the exact name, the input and the message.',
          he: 'לפרוצדורה מותאמת יש בדרך כלל קידומת של ארבע אותיות. שלח למפתח שלה את השם המדויק, את הקלט ואת ההודעה.',
        },
      },
    ],
    terms: [
      { term: { en: 'Procedure', he: 'פרוצדורה' }, meaning: { en: 'A program run from the menu that carries out a set of steps in a fixed order.', he: 'תוכנית שמריצים מהתפריט ומבצעת סדרת צעדים בסדר קבוע.' } },
      { term: { en: 'Parameters (input)', he: 'פרמטרים (קלט)' }, meaning: { en: 'The values the user fills in before the procedure runs, such as dates or customers.', he: 'הערכים שהמשתמש ממלא לפני שהפרוצדורה רצה, כמו תאריכים או לקוחות.' } },
      { term: { en: 'Custom procedure', he: 'פרוצדורה מותאמת' }, meaning: { en: 'A procedure built for this customer, usually by a partner; standard ones cannot be changed, only copied.', he: 'פרוצדורה שנבנתה עבור הלקוח, בדרך כלל על ידי שותף; פרוצדורות סטנדרטיות אי אפשר לשנות, רק להעתיק.' } },
      { term: { en: 'Load Errors', he: 'Load Errors' }, meaning: { en: 'The report that lists lines a procedure could not load; each user sees only the errors of their own run.', he: 'הדוח שמציג שורות שהפרוצדורה לא הצליחה לטעון; כל משתמש רואה רק את השגיאות של ההרצה שלו.' } },
      { term: { en: 'Data permissions', he: 'הרשאות נתונים' }, meaning: { en: 'Limits on which records a user may see; since version 22.1 they also limit the input of programs.', he: 'הגבלות על הרשומות שמשתמש רשאי לראות; מגרסה 22.1 הן מגבילות גם את הקלט של תוכניות.' } },
    ],
  },
  inventory: {
    meaning: q(
      'Stock quantities come from the documents that move goods (goods receipts, delivery notes, transfers, counts). A wrong or negative balance almost always traces back to one of those documents, often one not finalised or with the wrong warehouse.',
      'כמויות המלאי נובעות מהמסמכים שמזיזים סחורה (קבלות סחורה, תעודות משלוח, העברות, ספירות). יתרה שגויה או שלילית כמעט תמיד מגיעה ממסמך כזה, לעתים קרובות מסמך שעדיין לא סופי או עם מחסן שגוי.',
    ),
    why: {
      en: 'Most stock problems are a document that was not finished (a receipt still pending, a count prepared before later movements) or a control that blocks a move on purpose. For example, from version 23.1 companies with online perpetual inventory cannot record a move that makes a warehouse go negative.',
      he: 'רוב בעיות המלאי הן מסמך שלא הושלם (קבלת סחורה שעדיין ממתינה, ספירה שהוכנה לפני תנועות מאוחרות יותר) או בקרה שחוסמת תנועה בכוונה. למשל, מגרסה 23.1 חברות שעובדות עם מלאי תמידי אונליין לא יכולות לרשום תנועה שתביא מחסן ליתרה שלילית.',
    },
    reproduce: [
      q('Open the item’s stock movements (item ledger) for the warehouse in question and find where the balance stops matching.', 'פתח את תנועות המלאי של הפריט (כרטסת פריט) במחסן הרלוונטי ומצא מאיפה היתרה מפסיקה להתאים.'),
      q('Open the document at that point and check its status, warehouse and quantity.', 'פתח את המסמך שבנקודה הזו ובדוק את הסטטוס, המחסן והכמות שלו.'),
    ],
    questions: [
      q('Which item, which warehouse, and what quantity do you expect versus what you see?', 'איזה פריט, באיזה מחסן, ואיזו כמות אתם מצפים לראות לעומת מה שמופיע?'),
      q('Was there a stock count, transfer or goods receipt for this item recently?', 'האם הייתה לאחרונה ספירה, העברה או קבלת סחורה של הפריט הזה?'),
    ],
    checks: [
      {
        ...q('Pick one item and write down the expected and the shown quantity, per warehouse.', 'בחר פריט אחד ורשום את הכמות הצפויה ואת הכמות המוצגת, לפי מחסן.'),
        expect: {
          en: 'A short table: item, warehouse, expected quantity, shown quantity. The warehouse where the two differ is where to look.',
          he: 'טבלה קצרה: פריט, מחסן, כמות צפויה, כמות מוצגת. המחסן שבו שתי הכמויות שונות הוא המקום לחפש בו.',
        },
      },
      {
        ...q('Look through that item’s recent documents for one still in draft or not finalised.', 'עבור על המסמכים האחרונים של הפריט וחפש מסמך שעדיין בטיוטה או לא סופי.'),
        expect: {
          en: 'A receipt or transfer still pending explains stock that seems missing. Finalise it first, then check the balance again.',
          he: 'קבלת סחורה או העברה שעדיין ממתינה מסבירה מלאי שנראה חסר. קודם הופכים אותה לסופית, ואז בודקים שוב את היתרה.',
        },
      },
      {
        ...q('Check the warehouse on each recent document; goods put in the wrong warehouse look like missing stock.', 'בדוק את המחסן בכל אחד מהמסמכים האחרונים; סחורה שנרשמה במחסן הלא נכון נראית כמו מלאי חסר.'),
        expect: {
          en: 'If a document went to another warehouse, the stock is there, not lost; it is moved with a proper inventory transfer.',
          he: 'אם מסמך נרשם למחסן אחר, המלאי נמצא שם ולא נעלם; מעבירים אותו בתנועת העברה מסודרת.',
        },
      },
    ],
    terms: [
      { term: { en: 'Goods receipt (GRV)', he: 'קבלת סחורה (GRV)' }, meaning: { en: 'The document that records goods arriving from a vendor.', he: 'התעודה שרושמת סחורה שהגיעה מספק.' } },
      { term: { en: 'Item ledger', he: 'כרטסת פריט' }, meaning: { en: 'The list of an item’s stock movements, with the balance after each one.', he: 'רשימת תנועות המלאי של פריט, עם היתרה אחרי כל תנועה.' } },
      { term: { en: 'Stock count', he: 'ספירת מלאי' }, meaning: { en: 'A count of the real stock, compared with the quantity Priority calculated.', he: 'ספירה של המלאי בפועל, שמושווית לכמות ש-Priority חישבה.' } },
      { term: { en: 'Finalised', he: 'סופי' }, meaning: { en: 'A document that was completed; until then it does not count as a done movement.', he: 'מסמך שהושלם; עד אז הוא לא נחשב תנועה שבוצעה.' } },
      { term: { en: 'Perpetual inventory', he: 'מלאי תמידי' }, meaning: { en: 'Posting stock movements to the accounts, so a stock problem can also show up in finance.', he: 'רישום תנועות המלאי בהנהלת החשבונות, כך שבעיית מלאי יכולה להופיע גם בכספים.' } },
    ],
  },
  invoicing: {
    meaning: q(
      'An invoice shows the wrong price, discount or VAT. The price usually comes from a price list, a customer-specific price or a discount rule, so the question is which one Priority picked and why.',
      'חשבונית מציגה מחיר, הנחה או מע"מ שגויים. המחיר מגיע בדרך כלל ממחירון, ממחיר ייחודי ללקוח או מכלל הנחה, ולכן השאלה היא איזה מהם Priority בחרה ולמה.',
    ),
    why: {
      en: 'A line’s price comes from a setting (price list, customer price or discount), and the VAT rate depends on the date. So either a setting is wrong or out of date, or the line was changed by hand.',
      he: 'המחיר בשורה מגיע מהגדרה (מחירון, מחיר ללקוח או הנחה), ושיעור המע"מ תלוי בתאריך. לכן או שהגדרה שגויה או לא מעודכנת, או שהשורה שונתה ידנית.',
    },
    reproduce: [
      q('Open {doc}, pick one line with the wrong amount, and note the item, quantity, price, discount and VAT.', 'פתח את {doc}, בחר שורה אחת עם סכום שגוי, ורשום פריט, כמות, מחיר, הנחה ומע"מ.'),
      q('Create a test document for the same customer and item and see which price comes in.', 'צור מסמך ניסיון לאותו לקוח ואותו פריט ובדוק איזה מחיר נכנס.'),
    ],
    questions: [
      q('Which document, which line, and what amount did you expect?', 'איזה מסמך, איזו שורה, ואיזה סכום ציפיתם?'),
      q('Does the customer have a special price list or discount? Did prices change recently?', 'האם ללקוח יש מחירון או הנחה מיוחדים? האם המחירים השתנו לאחרונה?'),
    ],
    checks: [
      {
        ...q('Write down for one line: item, quantity, unit price, discount and VAT, and what each should be.', 'רשום לשורה אחת: פריט, כמות, מחיר יחידה, הנחה ומע"מ, ומה כל אחד מהם אמור להיות.'),
        expect: {
          en: 'One line where you can point at the exact field that is wrong: price, discount or VAT. That field decides what to check next.',
          he: 'שורה אחת שבה אפשר להצביע על השדה המדויק שגוי: מחיר, הנחה או מע"מ. השדה הזה קובע מה בודקים הלאה.',
        },
      },
      q('Check the customer’s price list and the item’s price on the document date.', 'בדוק את המחירון של הלקוח ואת מחיר הפריט בתאריך המסמך.'),
      {
        ...q('Create the same line in a new test document; if the price is right there, something on the original document was changed by hand.', 'צור את אותה שורה במסמך ניסיון חדש; אם שם המחיר נכון, משהו במסמך המקורי שונה ידנית.'),
        expect: {
          en: 'If the new line is also wrong, the setup is the cause: send the partner the document number, customer, item and the price expected.',
          he: 'אם גם בשורה החדשה המחיר שגוי, הסיבה בהגדרות: שלח לשותף את מספר המסמך, הלקוח, הפריט והמחיר שציפו לו.',
        },
      },
    ],
    terms: [
      { term: { en: 'Price list', he: 'מחירון' }, meaning: { en: 'A list of item prices that can be linked to customers.', he: 'רשימת מחירי פריטים שאפשר לשייך ללקוחות.' } },
      { term: { en: 'VAT', he: 'מע"מ' }, meaning: { en: 'The tax added to the price; its rate is set by date, so an old date can bring an old rate.', he: 'המס שמתווסף למחיר; השיעור שלו נקבע לפי תאריך, ולכן תאריך ישן יכול להביא שיעור ישן.' } },
      { term: { en: 'Test document', he: 'מסמך ניסיון' }, meaning: { en: 'A new document made only to see which price Priority brings in; do not finalise it.', he: 'מסמך חדש שנוצר רק כדי לראות איזה מחיר Priority מביאה; אל תהפוך אותו לסופי.' } },
    ],
  },
  browser_extension: {
    meaning: q(
      'Some Priority features (for example Analytics, or opening files from the web interface) need a helper: the Priority Web Extension in the browser, or the Priority Plug-in on the computer. When it will not install, the browser’s own rules or the company’s IT policy are the usual cause, not Priority’s data.',
      'חלק מהיכולות של Priority (למשל Analytics, או פתיחת קבצים מממשק הווב) צריכות רכיב עזר: התוסף Priority Web Extension בדפדפן, או Priority Plug-in במחשב. כשהוא לא מותקן, הסיבה הרגילה היא הכללים של הדפדפן עצמו או מדיניות ה-IT בארגון, ולא הנתונים ב-Priority.',
    ),
    why: {
      en: 'The browser decides which extensions may run, and the company’s IT can add its own rules on top. So the same Priority site can work on one computer and fail on another with a different browser version or policy.',
      he: 'הדפדפן מחליט אילו תוספים מותר להפעיל, וה-IT בארגון יכול להוסיף כללים משלו. לכן אותו אתר Priority יכול לעבוד במחשב אחד ולהיכשל במחשב אחר עם גרסת דפדפן או מדיניות שונה.',
    },
    reproduce: [
      q('On the customer’s computer, open the same browser, note its exact version, and start the extension install from the same place the customer used.', 'במחשב של הלקוח, פתח את אותו דפדפן, רשום את הגרסה המדויקת שלו, והתחל את התקנת התוסף מאותו מקום שהלקוח השתמש בו.'),
      q('Copy the exact text of any warning the browser shows.', 'העתק את הנוסח המדויק של כל אזהרה שהדפדפן מציג.'),
      qa('otherMachine', 'Repeat on a computer where it works and compare browser version, extension version and policies.', 'חזור על הפעולה במחשב שבו זה עובד והשווה גרסת דפדפן, גרסת תוסף ומדיניות.'),
    ],
    questions: [
      q('Exactly which browser versions (edge://version, chrome://version)? Is the browser managed by your IT (company policy)?', 'אילו גרסאות דפדפן בדיוק (edge://version, chrome://version)? האם הדפדפן מנוהל על ידי ה-IT שלכם (מדיניות ארגונית)?'),
      q('Where do you install the Web Extension from (the browser’s store, a link from Priority, a file)? Can you send a screenshot of the full warning?', 'מאיפה מתקינים את ה-Web Extension (חנות התוספים של הדפדפן, קישור מתוך Priority, קובץ)? אפשר צילום מסך של האזהרה המלאה?'),
      qa('otherMachine', 'Does it install on another computer in your company?', 'האם התוסף מותקן בהצלחה במחשב אחר בארגון?'),
      qa('plugin', 'Is the Priority Plug-in installed and working on the same computer?', 'האם Priority Plug-in מותקן ועובד באותו מחשב?'),
    ],
    checks: [
      {
        ...q('Write down the exact browser and version (type edge://version or chrome://version in the address bar) and the exact warning text.', 'רשום את הדפדפן והגרסה המדויקים (הקלד edge://version או chrome://version בשורת הכתובת) ואת נוסח האזהרה המדויק.'),
        where: { en: 'The browser’s address bar: edge://version in Edge, chrome://version in Chrome.', he: 'שורת הכתובת של הדפדפן: edge://version באדג׳, chrome://version בכרום.' },
        expect: {
          en: 'A page whose first line shows the browser name and its full version number. Copy that line together with the warning text.',
          he: 'דף שבשורה הראשונה שלו מופיעים שם הדפדפן ומספר הגרסה המלא. העתק את השורה הזו יחד עם נוסח האזהרה.',
        },
      },
      q('Likely, verify: Chrome and Edge have been phasing out older "Manifest V2" extensions, which shows warnings like "no longer meets standards / may be removed soon". Check the Priority release notes for the current Web Extension version and the Priority version it needs.', 'סביר, יש לוודא: Chrome ו-Edge מוציאים משימוש בהדרגה תוספים ישנים מסוג „Manifest V2”, וזה מציג אזהרות כמו „no longer meets standards / may be removed soon”. בדוק בהערות הגרסה של Priority מהי הגרסה העדכנית של ה-Web Extension ואיזו גרסת Priority היא דורשת.'),
      {
        ...q('Ask IT whether a company policy blocks or limits extensions (type edge://policy or chrome://policy), and try once in a new browser profile.', 'שאל את ה-IT אם מדיניות ארגונית חוסמת או מגבילה תוספים (הקלד edge://policy או chrome://policy), ונסה פעם אחת בפרופיל דפדפן חדש.'),
        where: { en: 'The browser’s address bar: edge://policy in Edge, chrome://policy in Chrome.', he: 'שורת הכתובת של הדפדפן: edge://policy באדג׳, chrome://policy בכרום.' },
        expect: {
          en: 'A list of the rules IT has set. If any of them mention extensions, IT has to allow the Priority extension. If the page says no policies are set, the company policy is not the cause.',
          he: 'רשימה של הכללים שה-IT הגדיר. אם אחד מהם עוסק בתוספים (extensions), ה-IT צריך לאשר את התוסף של Priority. אם בדף כתוב שאין מדיניות מוגדרת, המדיניות הארגונית אינה הסיבה.',
        },
      },
    ],
    terms: [
      { term: { en: 'Priority Web Extension', he: 'Priority Web Extension' }, meaning: { en: 'An add-on installed in the browser that some Priority web features need.', he: 'תוסף שמותקן בדפדפן ושחלק מהיכולות של Priority בווב צריכות אותו.' } },
      { term: { en: 'Priority Plug-in', he: 'Priority Plug-in' }, meaning: { en: 'A small program installed on the computer itself, not in the browser.', he: 'תוכנה קטנה שמותקנת במחשב עצמו, ולא בדפדפן.' } },
      { term: { en: 'Manifest V2', he: 'Manifest V2' }, meaning: { en: 'An older format of browser extensions that Chrome and Edge have been phasing out.', he: 'פורמט ישן של תוספי דפדפן ש-Chrome ו-Edge מוציאים משימוש בהדרגה.' } },
      { term: { en: 'Company policy', he: 'מדיניות ארגונית' }, meaning: { en: 'Rules IT pushes to the browser, for example which extensions may be installed.', he: 'כללים שה-IT מחיל על הדפדפן, למשל אילו תוספים מותר להתקין.' } },
      { term: { en: 'Browser profile', he: 'פרופיל דפדפן' }, meaning: { en: 'A separate set of settings and extensions in the same browser; a new one starts clean.', he: 'סט נפרד של הגדרות ותוספים באותו דפדפן; פרופיל חדש מתחיל נקי.' } },
    ],
  },
  office_export: {
    meaning: q(
      'Priority hands data to Excel (or Word) installed on the same computer. When that breaks, or Priority closes while exporting, the cause is usually that computer’s Office installation, its version or bitness, or a very large export, not the data itself.',
      'Priority מעבירה נתונים לאקסל (או ל-Word) שמותקן באותו מחשב. כשזה נכשל, או ש-Priority נסגרת בזמן הייצוא, הסיבה היא בדרך כלל התקנת ה-Office במחשב הזה, הגרסה או ה-32/64 ביט שלה, או ייצוא גדול מאוד, ולא הנתונים עצמם.',
    ),
    why: {
      en: 'The export depends on the Office installed on that computer. So when it fails on one computer and works on another, the difference is usually that computer’s Office or the size of the export.',
      he: 'הייצוא תלוי ב-Office שמותקן באותו מחשב. לכן כשהוא נכשל במחשב אחד ועובד במחשב אחר, ההבדל הוא בדרך כלל ה-Office של המחשב הזה או גודל הייצוא.',
    },
    reproduce: [
      q('Export the same screen to Excel as the same user, with the same filter, and note how many rows it has.', 'ייצא את אותו מסך לאקסל כאותו משתמש, עם אותו סינון, ורשום כמה שורות יש בו.'),
      qa('otherMachine', 'Repeat the same export on another workstation with the same user.', 'חזור על אותו ייצוא בעמדה אחרת עם אותו משתמש.'),
      qa('otherUser', 'Repeat the same export with another user on the same workstation.', 'חזור על אותו ייצוא עם משתמש אחר באותה עמדה.'),
    ],
    questions: [
      q('From which screen did you export, and roughly how many rows?', 'מאיזה מסך ייצאתם, ובערך כמה שורות?'),
      q('Which Office and Windows versions are on that computer, 32-bit or 64-bit?', 'אילו גרסאות Office ו-Windows יש במחשב הזה, 32 או 64 ביט?'),
      qa('otherMachine', 'Does it happen on other computers or for other users too?', 'האם זה קורה גם במחשבים אחרים או אצל משתמשים אחרים?'),
    ],
    checks: [
      {
        ...q('Ask for the exact Office and Windows version and bitness (in Excel: File → Account → About Excel).', 'בקש את גרסת ה-Office וה-Windows המדויקות וה-32/64 ביט (באקסל: קובץ ← חשבון ← אודות Excel).'),
        where: { en: 'In Excel: File → Account → About Excel.', he: 'באקסל: קובץ ← חשבון ← אודות Excel.' },
        expect: {
          en: 'A window with the Excel version and build; the end of that line says 32-bit or 64-bit.',
          he: 'חלון עם הגרסה וה-Build של אקסל; בסוף השורה כתוב 32-bit או 64-bit.',
        },
      },
      {
        ...q('Try a smaller export (filter to fewer rows); if that works, the size of the export is the trigger.', 'נסה ייצוא קטן יותר (סנן לפחות שורות); אם זה עובד, גודל הייצוא הוא הגורם.'),
        expect: {
          en: 'Small export works, full one fails: the number of rows is the trigger, so export in parts or narrow the filter.',
          he: 'ייצוא קטן עובד והמלא נכשל: מספר השורות הוא הגורם, ולכן מייצאים בחלקים או מצמצמים את הסינון.',
        },
      },
      {
        ...q('Compare with a computer where the export works: Office version and bitness, and whether Excel opens normally on its own.', 'השווה למחשב שבו הייצוא עובד: גרסת Office ו-32/64 ביט, והאם אקסל נפתח כרגיל בפני עצמו.'),
        expect: {
          en: 'A different Office version or bitness is the likely cause. If Excel does not open normally even on its own, it is an Office problem for IT.',
          he: 'גרסת Office או 32/64 ביט שונים הם הסיבה הסבירה. אם אקסל לא נפתח כרגיל גם בפני עצמו, זו בעיית Office שעוברת ל-IT.',
        },
      },
    ],
    terms: [
      { term: { en: '32-bit / 64-bit (bitness)', he: '32/64 ביט' }, meaning: { en: 'The two editions of Office; which one is installed can matter when another program hands it data.', he: 'שתי המהדורות של Office; איזו מהן מותקנת יכול להשפיע כשתוכנה אחרת מעבירה אליה נתונים.' } },
      { term: { en: 'Workstation', he: 'עמדה' }, meaning: { en: 'The user’s computer, where Priority and Office run.', he: 'המחשב של המשתמש, שבו רצים Priority ו-Office.' } },
      { term: { en: 'Filter', he: 'סינון' }, meaning: { en: 'Conditions that limit which rows the screen shows, and so which rows are exported.', he: 'תנאים שמגבילים אילו שורות המסך מציג, ולכן אילו שורות מיוצאות.' } },
    ],
  },
  other: {
    meaning: q('The area is not clear yet. Start with the exact steps and the exact message; they usually point to the area.', 'התחום עדיין לא ברור. התחל מהצעדים המדויקים ומההודעה המדויקת; בדרך כלל הם מצביעים על התחום.'),
    reproduce: [],
    questions: [],
    checks: [],
  },
}

/**
 * Works in the Windows client, not in Web: the browser checks of web_interface do not apply. Replaces its
 * meaning, why, terms, checks and reproduce steps (the parity steps come from the failure shape).
 */
const PARITY: Pick<Entry, 'meaning' | 'why' | 'terms' | 'checks' | 'reproduce'> = {
  meaning: q(
    'The same thing works in the Windows client but not in the Web interface. The two clients do not always support a feature the same way; if it also happens on a standard install, it is most likely Priority’s own behaviour, to escalate, not a setting at the customer.',
    'אותה פעולה עובדת בממשק Windows אבל לא בממשק ה-Web. שני הממשקים לא תמיד תומכים ביכולת באותה צורה; אם זה קורה גם בהתקנה סטנדרטית, סביר שזו התנהגות של Priority עצמה, שיש להעביר ל-Priority, ולא הגדרה אצל הלקוח.',
  ),
  why: {
    en: 'Both clients use the same data, but some features are web-only, some menu names differ, and custom programs must follow special rules to work in the browser.',
    he: 'שני הממשקים עובדים על אותם נתונים, אבל חלק מהיכולות קיימות רק בווב, חלק משמות התפריטים שונים, ותוכניות מותאמות צריכות לעמוד בכללים מיוחדים כדי לעבוד בדפדפן.',
  },
  reproduce: [],
  checks: [
    {
      ...q('Run the same flow in Windows and in Web side by side, and write down the exact step where Web differs.', 'בצע את אותו תהליך ב-Windows וב-Web זה לצד זה, ורשום את השלב המדויק שבו ה-Web שונה.'),
      expect: {
        en: 'One exact step, with the program or screen name and a screenshot of each interface. A custom (customer-made) program that fails only in Web goes to the partner or developer, not to Priority.',
        he: 'שלב מדויק אחד, עם שם התוכנית או המסך וצילום מסך מכל ממשק. תוכנית מותאמת (שנבנתה ללקוח) שנכשלת רק ב-Web עוברת לשותף או למפתח, לא ל-Priority.',
      },
    },
    {
      ...q('Check this version’s release notes for Web-interface limitations or changes in this feature (verify; do not assume).', 'בדוק בהערות הגרסה של הגרסה הזו אם יש מגבלות או שינויים בממשק ה-Web ביכולת הזו (יש לוודא, לא להניח).'),
      where: {
        en: 'Priority’s release notes for the version: cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf (_H for Hebrew)',
        he: 'תיעוד השינויים של Priority לגרסה: cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf (_E לאנגלית)',
      },
      expect: {
        en: 'Known examples: the Automations Hub is web-only; running an entity is the Tools menu in Windows but Run > Run Entity (Advanced) in the web; from 24.0, colour themes are not supported in the web.',
        he: 'דוגמאות ידועות: Automations Hub קיים רק בווב; הרצת ישות היא בתפריט Tools ב-Windows אבל Run > Run Entity (Advanced) בווב; מגרסה 24.0 ערכות צבע לא נתמכות בווב.',
      },
    },
    q('If it also happens on a standard install or demo company, prepare an escalation to Priority: version, exact steps, expected vs actual, and a recording.', 'אם זה קורה גם בהתקנה סטנדרטית או בחברת הדגמה, הכן פנייה ל-Priority: גרסה, שלבים מדויקים, תוצאה צפויה מול בפועל, והקלטה.'),
  ],
  terms: [
    { term: { en: 'Windows client', he: 'ממשק Windows' }, meaning: { en: 'The older Priority program installed on the computer. Same data as the web interface, but some features work differently.', he: 'תוכנת Priority הוותיקה שמותקנת במחשב. אותם נתונים כמו בממשק הווב, אבל חלק מהיכולות עובדות אחרת.' } },
    { term: { en: 'Web interface', he: 'ממשק ה-Web' }, meaning: { en: 'Priority opened in a browser, through the application server.', he: 'Priority שנפתחת בדפדפן, דרך שרת האפליקציה.' } },
    { term: { en: 'Release notes', he: 'הערות גרסה (release notes)' }, meaning: { en: 'Priority’s document for each version listing what is new and what behaves differently.', he: 'המסמך של Priority לכל גרסה, שמפרט מה חדש ומה מתנהג אחרת.' } },
    { term: { en: 'Demo company', he: 'חברת הדגמה' }, meaning: { en: 'A standard company without the customer’s settings or custom work. If the problem happens there too, it is most likely Priority’s own behaviour.', he: 'חברה סטנדרטית בלי ההגדרות או הפיתוחים של הלקוח. אם הבעיה קורית גם שם, סביר שזו התנהגות של Priority עצמה.' } },
  ],
}

/**
 * An API call refused for the calling user's licence type ("API cannot be run under the licence type of the
 * current user"). Priority knew the user; the user is not licensed for the API. A setup question for the
 * system manager, not a seat count (Licensing) and not a data error.
 */
const API_LICENCE: Entry = {
  meaning: q(
    'Priority refused the API call because of the licence type of the user the integration logs in with: Priority knows the user, but that user is not licensed to use the API. It is a user or licence setup question, not a data error or a bug in the integration.',
    'Priority דחתה את קריאת ה-API בגלל סוג הרישיון של המשתמש שהממשק מתחבר איתו: המשתמש מוכר ל-Priority, אבל אין לו רישיון לשימוש ב-API. זו שאלה של הגדרת משתמש או רישיון, לא שגיאת נתונים ולא באג בממשק.',
  ),
  why: {
    en: 'Users that connect through the API must be defined as API users, and API use comes from the licence: per application when the integration sends X-App-Id / X-App-Key, otherwise the generic API licence. When the integration logs in with a user outside that setup, the call is refused with this message; an HTTP 400 only says it was refused, the message says why.',
    he: 'משתמשים שמתחברים דרך ה-API חייבים להיות מוגדרים כמשתמשי API, והשימוש ב-API מגיע מהרישיון: לפי אפליקציה כשהממשק שולח X-App-Id / X-App-Key, ואחרת רישיון ה-API הכללי. כשהממשק מתחבר עם משתמש שלא נכלל בהגדרה הזו, הקריאה נדחית עם ההודעה הזו; HTTP 400 רק אומר שהיא נדחתה, וההודעה אומרת למה.',
  },
  reproduce: [
    q('Send one simple call (for example serviceRoot/GetLoginName) with the same login as the integration, and note the status and the full response text.', 'שלח קריאה פשוטה אחת (למשל serviceRoot/GetLoginName) עם אותם פרטי התחברות של הממשק, ורשום את הסטטוס ואת טקסט התשובה המלא.'),
  ],
  questions: [
    q('Which Priority user does the integration log in with (API User Name or a personal access token), and was it created for the integration or is it a person’s user?', 'עם איזה משתמש Priority הממשק מתחבר (API User Name או טוקן אישי), והאם הוא נפתח במיוחד לממשק או שזה משתמש של עובד?'),
    q('Did it ever work with this user? If yes, what changed (user replaced, licence changed, a new integration or app added)?', 'האם זה עבד פעם עם המשתמש הזה? אם כן, מה השתנה (הוחלף משתמש, שונה רישיון, נוסף ממשק או אפליקציה חדשה)?'),
    q('Does the integration send X-App-Id / X-App-Key headers (a per-application licence)?', 'האם הממשק שולח כותרות X-App-Id / X-App-Key (רישיון לפי אפליקציה)?'),
  ],
  checks: [
    {
      ...q('Find the user the integration logs in with: for Basic authentication it is the API User Name in the Personnel File form; for a token, the user that owns it in REST Interface Access Tokens.', 'מצא את המשתמש שהממשק מתחבר איתו: באימות Basic זה ה-API User Name במסך Personnel File (כרטיס עובד); בטוקן, המשתמש שהטוקן שייך לו במסך REST Interface Access Tokens.'),
      where: { en: 'Personnel File form, API User Name field; for a token: REST Interface Access Tokens form', he: 'מסך Personnel File (כרטיס עובד), שדה API User Name; בטוקן: מסך REST Interface Access Tokens' },
      expect: { en: 'One Priority user: the one the integration really logs in with (not necessarily a person’s normal login name).', he: 'משתמש Priority אחד: זה שהממשק באמת מתחבר איתו (לא בהכרח שם הכניסה הרגיל של עובד).' },
    },
    {
      ...q('Ask the system manager to check that this user is defined as an API user and that its licence type allows the API; compare with a user whose API calls work.', 'בקש ממנהל המערכת לבדוק שהמשתמש הזה מוגדר כמשתמש API ושסוג הרישיון שלו מאפשר API; השווה למשתמש שקריאות ה-API שלו עובדות.'),
      expect: { en: 'A difference from the working user (not an API user, or a licence type without the API). Once fixed, a simple call such as serviceRoot/GetLoginName returns the user name instead of the licence message.', he: 'הבדל לעומת המשתמש שעובד (לא מוגדר כמשתמש API, או סוג רישיון בלי API). אחרי התיקון, קריאה פשוטה כמו serviceRoot/GetLoginName מחזירה את שם המשתמש במקום הודעת הרישיון.' },
    },
    {
      ...q('If the setup looks right, or more API licences are needed, the system manager contacts Priority Customer Relations: licence questions go there.', 'אם ההגדרה נראית תקינה, או שנדרשים רישיונות API נוספים, מנהל המערכת פונה לקשרי לקוחות של Priority: שאלות רישיון מטופלות שם.'),
      expect: { en: 'Customer Relations confirms what the licence includes for this user, or arranges the API licence.', he: 'קשרי לקוחות מאשרים מה כלול ברישיון עבור המשתמש הזה, או מסדירים את רישיון ה-API.' },
    },
  ],
  terms: [
    {
      term: { en: 'API', he: 'API' },
      meaning: { en: 'The way another system (a website, a BI tool, a CRM) reads and writes Priority data automatically, without a person typing it.', he: 'הדרך שבה מערכת אחרת (אתר, כלי BI, CRM) קוראת וכותבת נתונים ב-Priority באופן אוטומטי, בלי שאדם מקליד אותם.' },
    },
    {
      term: { en: 'PAT (personal access token)', he: 'PAT (טוקן אישי)' },
      meaning: { en: 'A token an administrator creates in the REST Interface Access Tokens form, used instead of a password. It belongs to one Priority user.', he: 'טוקן שמנהל יוצר במסך REST Interface Access Tokens, ומשמש במקום סיסמה. הוא שייך למשתמש Priority אחד.' },
    },
    {
      term: { en: 'API User Name', he: 'API User Name' },
      meaning: { en: 'The name an integration logs in with under Basic authentication, set in the Personnel File form; it is different from the normal login name. Users that connect through the API must be defined as API users.', he: 'השם שהממשק מתחבר איתו באימות Basic, שמוגדר במסך Personnel File; הוא שונה משם הכניסה הרגיל. משתמשים שמתחברים דרך ה-API חייבים להיות מוגדרים כמשתמשי API.' },
    },
    {
      term: { en: 'X-App-Id / X-App-Key', he: 'X-App-Id / X-App-Key' },
      meaning: { en: 'Headers an integration can send for per-application licensing. Without them, the call uses the generic API licence.', he: 'כותרות (headers) שממשק יכול לשלוח לרישוי לפי אפליקציה. בלעדיהן, הקריאה משתמשת ברישוי ה-API הכללי.' },
    },
    {
      term: { en: 'HTTP 400', he: 'HTTP 400' },
      meaning: { en: 'The status number the other system shows when Priority refuses the request as it was sent. The number alone does not say why: the response text carries Priority’s own message.', he: 'מספר הסטטוס שהמערכת האחרת מציגה כש-Priority דוחה את הבקשה כפי שנשלחה. המספר לבד לא אומר למה: טקסט התשובה מכיל את ההודעה של Priority עצמה.' },
    },
  ],
}

const API_LICENCE_MESSAGE = /licen[cs]e|רי?שיון/i

/**
 * The playbooks for these areas, in order. An API call refused for the user's licence type gets its own
 * playbook and drops Licensing (seat counts, old sessions), which does not apply to it.
 */
export function entriesFor(categories: TaxonomyKey[], facts: TicketFacts | undefined): Entry[] {
  const apiLicence = categories.includes('api') && Boolean(facts?.messages.some((m) => /api/i.test(m) && API_LICENCE_MESSAGE.test(m)))
  return categories
    .filter((c) => !(apiLicence && c === 'licensing'))
    .map((c) =>
      c === 'api' && apiLicence
        ? API_LICENCE
        : // The browser cause of web_interface does not explain a Windows/Web difference: drop its `why`.
          c === 'web_interface' && facts?.shape === 'client_parity'
          ? { ...GUIDANCE[c], why: undefined, ...PARITY }
          : GUIDANCE[c],
    )
}

// An integration's calls do not go through the web or Windows client: that question does not apply.
const NO_CLIENT_QUESTION: TaxonomyKey[] = ['api']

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
  // A new install that never worked: "since when / what changed" does not apply.
  if (facts.shape === 'install_failure') known.add(3)
  if (facts.scope) known.add(4)
  return known
}

/** Whether the ticket already answers an item marked with `askedFor`. */
export function isCovered(askedFor: AskedFor | undefined, facts: TicketFacts | undefined): boolean {
  if (!askedFor || !facts) return false
  if (askedFor === 'error') return facts.messages.length > 0 || facts.codes.length > 0 || Boolean(facts.errorHint)
  return facts.covered.includes(askedFor)
}

/** A first check with, when the playbook gives them, where it is in Priority and what the reader should see. */
export type CheckDetail = { text: string; where: string | null; expect: string | null }

export type Guidance = {
  meaning: string | null
  /** The usual underlying cause in simple words (primary area only); null when the playbook has none. */
  why: string | null
  reproduce: string[]
  questions: string[]
  checks: string[]
  /** The same checks, in the same order, with their optional `where` / `expect`. */
  checkDetails: CheckDetail[]
  terms: { term: string; meaning: string }[]
}

const MAX_TERMS = 8

/**
 * The names a term can appear under in the text: its label in both languages, the part in brackets and the
 * part before it ("PAT (personal access token)"), and each side of "A / B".
 */
function termNames(term: Term): string[] {
  return [term.term.en, term.term.he]
    .flatMap((label) => [label, ...label.split(/\s*\/\s*/), ...(label.match(/^(.*?)\s*\((.+)\)$/)?.slice(1) ?? [])])
    .map((n) => n.trim())
    .filter((n) => n.length > 1)
}

/** The items in order, keeping the first of each key. */
function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => !seen.has(key(item)) && Boolean(seen.add(key(item))))
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Whether `name` appears in `text` as a whole word or phrase (Hebrew-safe: no \b, which is ASCII-only). */
function mentions(text: string, name: string): boolean {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escape(name)}(?![\\p{L}\\p{N}])`, 'iu').test(text)
}

export function getGuidance(categories: TaxonomyKey[], locale: 'he' | 'en', facts?: TicketFacts): Guidance {
  const entries = entriesFor(categories, facts)
  const answered = alreadyAnswered(facts)
  if (categories[0] && NO_CLIENT_QUESTION.includes(categories[0])) answered.add(1)
  const open = (t: Text) => !isCovered(t.askedFor, facts)
  // Keep room for the two basic questions (version/deployment, interface) whatever the area.
  const specific = [
    ...new Set(
      entries
        .flatMap((e) => e.questions)
        .filter(open)
        .map((t) => t[locale]),
    ),
  ].slice(0, MAX_QUESTIONS - 2)
  // The ticket's own "missing details" list is the plan: ask exactly that, nothing that could contradict it.
  // When it already reproduces on a standard install, the next step is Priority, not the customer.
  const questions = facts?.missingInfo.length
    ? facts.missingInfo
    : facts?.reproducedOnStandard
      ? []
      : [...specific, ...GENERIC.filter((_, i) => !answered.has(i)).map((t) => t[locale])]
  // The primary area's first checks come first; a secondary area only fills what is left.
  const checkDetails = uniqueBy(
    entries
      .flatMap((e) => e.checks)
      .filter(open)
      .map((t) => ({ text: t[locale], where: t.where?.[locale] ?? null, expect: t.expect?.[locale] ?? null })),
    (c) => c.text,
  ).slice(0, MAX_CHECKS)
  const checks = checkDetails.map((c) => c.text)
  const reproduce = [...entries.flatMap((e) => e.reproduce), ...GENERIC_REPRODUCE].filter(open).map((t) => t[locale])
  const meaning = entries[0]?.meaning[locale] ?? null
  const why = entries[0]?.why?.[locale] ?? null
  const finalQuestions = [...new Set(questions)].slice(0, MAX_QUESTIONS)
  // Only the terms the reader actually meets in what is shown, the primary area's first.
  const shown = [meaning, why, ...finalQuestions, ...checkDetails.flatMap((c) => [c.text, c.where, c.expect])].filter(Boolean).join('\n')
  const terms = uniqueBy(
    entries
      .flatMap((e) => e.terms ?? [])
      .filter((term) => termNames(term).some((name) => mentions(shown, name)))
      .map((term) => ({ term: term.term[locale], meaning: term.meaning[locale] })),
    (t) => t.term.toLowerCase(),
  ).slice(0, MAX_TERMS)
  return {
    meaning,
    why,
    reproduce: [...new Set(reproduce)].slice(0, MAX_REPRODUCE),
    questions: finalQuestions,
    checks,
    checkDetails,
    terms,
  }
}
