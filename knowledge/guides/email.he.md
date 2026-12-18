---
title: שליחת דואר מפריוריטי: מדריך לפתרון תקלות
area: email
language: he
category: Email
interface: any
---

# שליחת דואר מפריוריטי: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
פריוריטי יכולה לשלוח דואר למשתמשי פריוריטי אחרים, וגם ללקוחות, ספקים ולידים, למשל כשמשתמש שולח חשבונית במייל מחלון ההדפסה. כל משתמש מחבר את פריוריטי לדואר באחת משלוש דרכים: Gmail/Office 365 (דרך Priority Connect), תוכנת Outlook המותקנת במחשב, או שרת דואר כללי (SMTP) שנקרא "שרתים אחרים". דואר מתוזמן ואוטומטי (משימות TTS, חוקי BPM, תוכניות) נשלח על ידי משתמש המערכת tabula, שיש לו חשבון דואר משלו. רוב הקריאות בתחום מסתכמות בשאלות: איזו שיטה מוגדרת, האם ספק הדואר שינה את הכללים שלו, והאם הבעיה אצל משתמש אחד או בדואר האוטומטי.

## מונחי מפתח
- **הגדרות דואר (Mail Options)**: תוכנית ההגדרה שנפתחת מתפריט האפשרויות > **דואר** > **הגדרות דואר**, שבה כל משתמש בוחר שיטת דואר.
- **Gmail/Office 365**: חיבור ישיר ל-Gmail או ל-Microsoft 365 בטכנולוגיית OAuth2 (התחברות מאובטחת שלא שומרת את הסיסמה). דורש Priority Connect.
- **Priority Connect**: רישום לשירות הענן של פריוריטי. חיבור OAuth2 מחייב להירשם אליו. התוכנית במסך Companies נקראת Register with Priority Connect (שם שהשתנה בגרסה 22.0).
- **שיטת Outlook**: פריוריטי עובדת מול Outlook המותקן במחשב. מחייב את **הפלאגאין של פריוריטי**.
- **שרתים אחרים (SMTP)**: חיבור כללי לכל שרת דואר עם שם משתמש וסיסמה.
- **שרתי דואר (MAILSERVERS)**: המסך שבו מגדירים את שם השרת, כתובת שרת הדואר, הדומיין, פורט SMTP ו-SSL/TLS.
- **לשלוח דואר ניסיון**: אפשרות בכל אחת משיטות ההגדרה ששולחת הודעת בדיקה כדי לוודא שהחיבור עובד.
- **לרשום דואר כמשימה / MAILCRM**: אפשרות שרושמת כל מייל ללקוח או לספק כמשימה. קבוע המערכת MAILCRM שולט בה לקבוצות או לכל המשתמשים.
- **tabula**: משתמש המערכת שמריץ משימות מתוזמנות (TTS, מתזמן המשימות).
- **SMTP AUTH / אימות בסיסי (basic authentication)**: שליחת דואר עם שם משתמש וסיסמה רגילים. מיקרוסופט מבטלת את זה ב-Microsoft 365.

## בעיות נפוצות

### 1. הדואר הפסיק לעבוד אחרי שמישהו "הגדיר דואר מחדש"
**תסמינים:** הדואר עבד, ואז מישהו הריץ הגדרת דואר (למשל ניסה Outlook), ועכשיו הדואר כבר לא יוצא דרך החשבון הקודם.
**סיבה סבירה:** הגדרה של דואר מחדש מחליפה את ההגדרה הקודמת. הדוגמה במסמך ההפעלה: אם מגדירים דואר עם Outlook אחרי הגדרת Gmail, הגדרות ה-Gmail נמחקות והמיילים יישלחו רק דרך Outlook.
**בדיקה ותיקון:**
1. שאלו באיזו שיטה המשתמש רוצה לעבוד: Gmail/Office 365, Outlook או שרתים אחרים.
2. הריצו שוב את ההגדרה של אותה שיטה מתפריט האפשרויות > **דואר** > **הגדרות דואר** (ראו בעיות 2, 3 ו-4).
3. בסוף, סמנו **לשלוח דואר ניסיון**.
**איך לוודא שזה תוקן:** הודעת הניסיון מגיעה, וגם מסמך אמיתי שנשלח במייל מגיע.
**מקורות:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [הגדרות דואר (הוראות הפעלה 22.1, עברית)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_H.html)

### 2. החיבור ל-Gmail / Office 365 נכשל או לא הושלם
**תסמינים:** המשתמש לא מצליח לסיים את ההגדרה של Gmail/Office 365, או שמיילים מחשבון Gmail/Microsoft 365 נכשלים.
**סיבה סבירה:** החברה לא רשומה ל-Priority Connect, המשתמש לא היה מחובר לתיבת הדואר בדפדפן, או שהאישור בדפדפן לא ניתן.
**בדיקה ותיקון:**
1. ודאו שהחברה רשומה ל-**Priority Connect**. חיבור OAuth2 מחייב זאת.
2. בקשו מהמשתמש להתחבר קודם ל-Gmail או ל-Office 365 באותה תחנה.
3. בפריוריטי: מתפריט האפשרויות > **דואר** > **הגדרות דואר > Gmail/Office 365 > הגדרות דואר**. בחרו את ספק הדואר ולחצו **אישור**.
4. תיפתח לשונית בדפדפן שמבקשת לאשר לפריוריטי גישה לתיבת המייל. המשתמש צריך לאשר. כשמופיעה הודעת OK, חוזרים לפריוריטי.
5. בחלון ההגדרה סמנו **לשלוח דואר ניסיון** ולחצו **אישור**.
6. רקע: ב-3 באוקטובר 2022 גוגל שינתה את הכללים שלה. מגרסה 22.1 פריוריטי שינתה את אופן החיבור לגוגל והוסיפה תמיכה ב-Microsoft 365. שם התוכנית שונה מ-"Mail Options for Gmail" ל-"Setup Email - Gmail/Office 365". הגדרה ישנה עם קוד גישה של גוגל (כמו במדריך 18.1) כבר לא רלוונטית.
7. **לא מאומת — בדקו בסביבה שלכם:** אם דף ההרשאה של מיקרוסופט אומר שנדרש אישור מנהל, כנראה שמנהל Microsoft 365 של הלקוח צריך לאשר את אפליקציית פריוריטי. פנו ל-IT של הלקוח.
**איך לוודא שזה תוקן:** הודעת הניסיון מגיעה לתיבת הדואר המחוברת.
**מקורות:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [הגדרות דואר (הוראות הפעלה 22.1, עברית)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_H.html)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 22.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 3. אפשרות Outlook חסרה, או שהמייל לא נפתח ב-Outlook
**תסמינים:** אין אפשרות Outlook בתפריט הדואר, או ששום דבר לא נפתח ב-Outlook בזמן שליחה.
**סיבה סבירה:** הפלאגאין של פריוריטי לא מותקן במחשב הזה, או שהמשתמש עבר ל-Outlook החדש.
**בדיקה ותיקון:**
1. מסמך ההפעלה אומר שהפלאגאין של פריוריטי חייב להיות מותקן בתחנה, ובלעדיו האפשרות להשתמש ב-Outlook לא תופיע בתפריט. בקשו מה-IT להתקין אותו במחשב הזה (מחשב חדש, התקנה מחדש של Office או משתמש Windows אחר הם טריגרים נפוצים — **לא מאומת — בדקו בסביבה שלכם**).
2. נתיב ההגדרה: מתפריט האפשרויות > **דואר** > **הגדרות דואר > Outlook > הגדרות דואר**. בחרו את אפשרויות הבדיקה ולחצו **אישור**.
3. אם רוצים שמיילים מפריוריטי ייפתחו בפריוריטי ולא ב-Outlook, סמנו **עבודה במסך משלוח דואר**.
4. אם Outlook מציג הודעות אבטחה כששולחים להרבה נמענים, סמנו **ללא הצגת הודעות Outlook**.
5. **Outlook החדש:** מגרסה 25.1 פריוריטי תומכת ב-Outlook החדש של מיקרוסופט. הריצו את התוכנית **איתחול הגדרות Outlook**. אחרי זה, בכל מקום שבו המייל היה נפתח אוטומטית ב-Outlook המקומי, קובץ המייל יורד למחשב והמשתמש צריך לפתוח אותו ידנית כדי לערוך ולשלוח. הסבירו זאת למשתמש כדי שלא יחשוב שזו תקלה.
**איך לוודא שזה תוקן:** אפשרות Outlook מופיעה, ושליחת מסמך פותחת (או מורידה) את ההודעה.
**מקורות:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [הגדרות דואר (הוראות הפעלה 22.1, עברית)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_H.html)
- [Priority 25.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Priority 25.1 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 4. הגדרת "שרתים אחרים" (SMTP): הודעת הניסיון נכשלת
**תסמינים:** המשתמש הגדיר שרת SMTP והודעת הניסיון נכשלת, או שהדואר אף פעם לא מגיע.
**סיבה סבירה:** ערך שגוי במסך שרתי דואר או בהגדרת שרתים אחרים: כתובת, פורט, SSL/TLS, שם משתמש או סיסמה.
**בדיקה ותיקון:**
1. פתחו את המסך **שרתי דואר**. בדקו את **שרת דואר** (השם), **כתובת שרת דואר**, **דומיין** (אם נחוץ) ו-**פורט SMTP**. מסמך ההפעלה אומר שהמידע הזה צריך להגיע מספק השרת. סמנו את התיבות **SSL** ו-**TLS**.
2. מתפריט האפשרויות > **דואר** > **הגדרות דואר > שרתים אחרים**. בחרו את השרת משלב 1 ומלאו שם משתמש, סיסמה וכתובת מייל של חשבון הדואר.
3. סמנו **לשלוח דואר ניסיון** ולחצו **אישור**. רשמו את הודעת השגיאה המדויקת, אם יש.
4. אם הספק הוא Microsoft 365, ההגדרות של מיקרוסופט לשליחה מסוג זה: שרת `smtp.office365.com` (לא כתובת IP), פורט 587 (מומלץ) או 25, TLS פעיל (TLS 1.2 או 1.3). מיקרוסופט מציינת שהתקן או אפליקציה שעובדים כברירת מחדל עם פורט 465 לא תומכים ב-TLS הנדרש ל-Microsoft 365.
5. אם כתובת השולח שונה מחשבון ההתחברות, מיקרוסופט דורשת הרשאת **Send As**, אחרת מתקבלת השגיאה `5.7.60 ... Client doesn't have permissions to send as this sender`.
**איך לוודא שזה תוקן:** הודעת הניסיון מגיעה.
**מקורות:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [הגדרות דואר (הוראות הפעלה 22.1, עברית)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_H.html)
- [How to set up a multifunction device or application to send email using Microsoft 365 or Office 365 (Microsoft)](https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365)

### 5. שליחה דרך SMTP של Microsoft 365 הפסיקה: "535 5.7.139 Authentication unsuccessful"
**תסמינים:** דואר דרך שרתים אחרים עם תיבת Microsoft 365 עבד הרבה זמן ואז הפסיק, לרוב עם `535 5.7.139 Authentication unsuccessful` וסיבה כמו "basic authentication is disabled" או "the user credentials were incorrect".
**סיבה סבירה:** מיקרוסופט מבטלת את SMTP AUTH עם אימות בסיסי (שם משתמש וסיסמה). לוח הזמנים של מיקרוסופט: ללא שינוי עד דצמבר 2026; **בסוף דצמבר 2026** האימות הבסיסי ל-SMTP AUTH מושבת כברירת מחדל ב-tenants קיימים (מנהלים עדיין יכולים להפעיל אותו מחדש); ב-tenants חדשים שייפתחו אחרי דצמבר 2026 הוא לא יהיה זמין כברירת מחדל; מועד ההסרה הסופי יפורסם במחצית השנייה של 2027. בנוסף, אם "security defaults" של מיקרוסופט פעילים, SMTP AUTH כבר מושבת.
**בדיקה ותיקון:**
1. קודם כל שללו סיסמה שגויה או שהשתנתה. הנוסח "the user credentials were incorrect" מצביע על כך.
2. בקשו ממנהל Microsoft 365 של הלקוח לבדוק ב-Microsoft 365 admin center: **Users** > **Active users** > המשתמש השולח > **Mail** > **Manage email apps** > ש-**Authenticated SMTP** מסומן. אפשר לכבות SMTP AUTH לכל הארגון ולהפעיל אותו לתיבה מסוימת.
3. שאלו את המנהל אם security defaults פעילים, ואם מדיניות האימות חוסמת אימות בסיסי ל-SMTP. כל אחד מהם חוסם SMTP AUTH גם כשההגדרה של התיבה פעילה.
4. פתרון לטווח ארוך: להעביר את המשתמש לשיטת **Gmail/Office 365** (OAuth2 דרך Priority Connect, בעיה 2). מיקרוסופט ממליצה על OAuth (אימות מודרני).
5. **לא מאומת — בדקו בסביבה שלכם:** האם הגדרת שרתים אחרים בפריוריטי יכולה לעבוד עם OAuth במקום סיסמה. מסמך ההפעלה מראה רק שדות שם משתמש וסיסמה. בדקו מול פריוריטי לפני שמבטיחים ללקוח.
**איך לוודא שזה תוקן:** דואר הניסיון מצליח, והדואר ממשיך לעבוד גם אחרי השינוי אצל מיקרוסופט.
**מקורות:**
- [Updated Exchange Online SMTP AUTH Basic Authentication Deprecation Timeline (Microsoft)](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)
- [Enable or disable SMTP AUTH in Exchange Online (Microsoft)](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/authenticated-client-smtp-submission)
- [535 5.7.139 Authentication unsuccessful (Microsoft Q&A, תשובות קהילה)](https://learn.microsoft.com/en-us/answers/questions/512954/535-5-7-139-authentication-unsuccessful)
- [How to set up a multifunction device or application to send email using Microsoft 365 or Office 365 (Microsoft)](https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365)
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)

### 6. Gmail דרך SMTP עם סיסמת אפליקציה הפסיק לעבוד
**תסמינים:** חשבון Gmail שהוגדר דרך שרתים אחרים עם סיסמת אפליקציה (App Password) נכשל פתאום.
**סיבה סבירה:** מסמך ההפעלה מזכיר סיסמאות לאפליקציות כחלופה ל-OAuth עבור Gmail/Office 365. לפי גוגל, סיסמאות אפליקציה עובדות רק כשאימות דו-שלבי פעיל, וגוגל מבטלת אותן כשמשנים את סיסמת החשבון. ייתכן גם שהאפשרות לא זמינה בחשבונות עבודה או לימודים, בחשבונות עם אימות דו-שלבי באמצעות מפתחות אבטחה בלבד, או עם Advanced Protection.
**בדיקה ותיקון:**
1. שאלו אם סיסמת גוגל שונתה לאחרונה. אם כן, צרו סיסמת אפליקציה חדשה והזינו אותה בהגדרת שרתים אחרים.
2. עדיף: לעבור לשיטת Gmail/Office 365 (בעיה 2).
**איך לוודא שזה תוקן:** דואר הניסיון מצליח.
**מקורות:**
- [Sign in with app passwords (Google Account Help)](https://support.google.com/accounts/answer/185833)
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)

### 7. דואר מתוזמן (TTS) או אוטומטי (BPM / תוכנית) לא נשלח
**תסמינים:** משתמש מצליח לשלוח דואר ידנית, אבל דוחות מתוזמנים, חוקי BPM ששולחים מייל או התראות מערכת לא יוצאים.
**סיבה סבירה:** דואר אוטומטי נשלח על ידי המערכת, ולא דרך הגדרת הדואר של המשתמש. אצל לקוחות ענן, מיילים מתוזמנים מה-TTS צריכים חשבון אימייל מוגדר עבור **tabula**.
**בדיקה ותיקון:**
1. ענן: מגרסה 24.1, כשמשתמש מאסטר מגדיר חשבון אימייל, הוא יכול להגדיר גם חשבון אימייל ל-tabula ואת שם השולח. מגרסה 25.1 משתמש עם הרשאות קבוצת tabula יכול להגדיר את חשבון האימייל של tabula. ודאו שהחשבון קיים ועובר בדיקה.
2. בדקו את הנמענים. תוכניות ששולחות דואר (MAILMSG) שולחות למשתמשי פריוריטי או לכתובות אימייל, ויכולות להשתמש בקבוצות של פריוריטי. ודאו שלמשתמשים בקבוצה יש כתובות אימייל.
3. להתראות מערכת במייל (מגרסה 24.0), המשתמש צריך את התיבה System Notifications במסך User Permissions, והתוכנית System Notifications צריכה לרוץ (ידנית או ב-TTS).
4. מגרסה 24.1 חוק BPM יכול לשלוח להרבה נמענים בבת אחת. אם רק חלק מהנמענים מקבלים, בדקו את רשימת הנמענים בחוק.
5. **לא מאומת — בדקו בסביבה שלכם:** איך מוגדר דואר tabula אצל לקוחות שאינם בענן (מסמכי הגרסה מתארים רק ענן), והאם שירות ה-TTS רץ.
**איך לוודא שזה תוקן:** מריצים את המשימה המתוזמנת או מפעילים את חוק ה-BPM על רשומת בדיקה ובודקים שהמייל מגיע.
**מקורות:**
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority 25.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Priority 25.1 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Sending an Email from a Program (Priority SDK)](https://prioritysoftware.github.io/sdk/Send-Mail)

### 8. מיילים נרשמים (או לא נרשמים) כמשימות
**תסמינים:** מיילים שנשלחו לא מופיעים ביומן המשימות, או שהלקוח לא רוצה שיופיעו שם.
**סיבה סבירה:** האפשרות **לרשום דואר כמשימה**, שנשלטת על ידי קבוע המערכת MAILCRM.
**בדיקה ותיקון:**
1. בהגדרת הדואר של המשתמש (Gmail/Office 365 או Outlook) בדקו את **לרשום דואר כמשימה** (ב-Outlook: **רשום דואר כמשימות לקוח/ספק**). כל מייל ללקוח או לספק נרשם כמשימה שאפשר לשלוף במסך **יומן משימות**.
2. אם האפשרות חסומה או קבועה, מנהל המערכת יכול לשנות את הקבוע **MAILCRM** לכל המשתמשים או לקבוצות נבחרות.
**איך לוודא שזה תוקן:** שולחים מייל ניסיון לאיש קשר של לקוח ובודקים ביומן המשימות.
**מקורות:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [הגדרות דואר (הוראות הפעלה 22.1, עברית)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_H.html)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 9. דואר פנימי של פריוריטי לא מגיע לתיבת הדואר הרגילה של המשתמש
**תסמינים:** משתמש לא רואה הודעות פנימיות של פריוריטי ב-Outlook או ב-Gmail.
**סיבה סבירה:** הדואר הפנימי מוגדר להישאר רק בתיבת הדואר של פריוריטי, או שחסרה כתובת אימייל לעובד.
**בדיקה ותיקון:** (לפי מדריך 18.1; בדקו את השמות בגרסה שלכם)
1. משתמש משאבי אנוש: בתיק העובד (Personnel File), בלשונית Address & Phone, בדקו את העמודה E-mail.
2. מנהל המערכת: במסך User Permissions (System Management > System Maintenance > Users), הגדירו את Redirect E-mail: ריק = תיבת פריוריטי בלבד, **E** = הפניית הדואר הפנימי לתיבה החיצונית, **B** = לשתיהן.
3. מגרסה 25.0, משתמש חדש חייב כתובת אימייל אצל העובד המקושר אליו.
**איך לוודא שזה תוקן:** שולחים הודעה פנימית בפריוריטי ובודקים את התיבה החיצונית.
**מקורות:**
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

## מה לשאול את הלקוח
- איזו שיטת דואר מוגדרת למשתמש: Gmail/Office 365, Outlook או שרתים אחרים? מתי הוגדרה לאחרונה, ועל ידי מי?
- איזה סוג דואר נכשל: מסמך שמשתמש שלח, משימה מתוזמנת (TTS), חוק BPM, או דואר פנימי של פריוריטי?
- משתמש אחד או כולם? האם זה עבד פעם?
- הודעת השגיאה המדויקת (תשובת ה-SMTP המלאה, למשל `535 5.7.139 ...`) וצילום מסך.
- גרסת פריוריטי, ממשק Web או Windows, ענן או התקנה מקומית.
- ספק הדואר (Microsoft 365, Gmail, אחר), והאם ה-IT שינה משהו: סיסמה, MFA, security defaults, מחשב חדש, Outlook החדש.
- מה התוצאה של **לשלוח דואר ניסיון** עכשיו.

## מתי להסלים
- **ל-IT של הלקוח / מנהל Microsoft 365 או Google:** שגיאות אימות (`5.7.139`, `5.7.60`), security defaults, Authenticated SMTP לתיבה, אישור מנהל ל-OAuth, בעיות פורט/חומת אש, התקנת הפלאגאין ל-Outlook. לצרף: נוסח השגיאה המלא, שם התיבה (בלי סיסמה), שעת הניסיון.
- **לשותף / מפתח הפריוריטי של הלקוח:** חוקי BPM, תוכניות מותאמות ששולחות דואר (MAILMSG), משימות TTS. לצרף: שם החוק או התוכנית, רשומת בדיקה, שעה.
- **לתמיכה של פריוריטי:** בעיות רישום ל-Priority Connect, הגדרת OAuth שנכשלת בפריוריטי אחרי שה-IT אישר שהצד של מיקרוסופט/גוגל תקין, בעיות בחשבון הדואר של tabula בענן. לצרף: גרסה, שיטה, צילומי מסך של כל שלב, תוצאת דואר הניסיון.

## מקורות
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [הגדרות דואר (הוראות הפעלה 22.1, עברית)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_H.html)
- [Sending an Email from a Program (Priority SDK)](https://prioritysoftware.github.io/sdk/Send-Mail)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 22.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority 25.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Priority 25.1 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Updated Exchange Online SMTP AUTH Basic Authentication Deprecation Timeline (Microsoft)](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)
- [Enable or disable SMTP AUTH in Exchange Online (Microsoft)](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/authenticated-client-smtp-submission)
- [How to set up a multifunction device or application to send email using Microsoft 365 or Office 365 (Microsoft)](https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365)
- [535 5.7.139 Authentication unsuccessful (Microsoft Q&A, תשובות קהילה)](https://learn.microsoft.com/en-us/answers/questions/512954/535-5-7-139-authentication-unsuccessful)
- [Sign in with app passwords (Google Account Help)](https://support.google.com/accounts/answer/185833)
