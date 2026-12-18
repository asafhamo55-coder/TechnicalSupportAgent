---
title: ממשקי REST API ו-OData: מדריך לפתרון תקלות
area: rest-odata
language: he
category: REST API & OData
interface: any
---

# ממשקי REST API ו-OData: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
**אינטגרציה** (ממשק) היא מערכת אחרת (חנות אונליין, כלי BI, CRM) שקוראת או כותבת נתונים בפריוריטי באופן אוטומטי, בלי שאדם מקליד. ה-**REST API** של פריוריטי מאפשר למערכות האלה לדבר עם פריוריטי דרך האינטרנט בתקן **OData**. ה-API עובד דרך המסכים הרגילים של פריוריטי, ולכן אותן בדיקות והודעות שגיאה שמשתמש היה רואה חלות גם על האינטגרציה. כשאינטגרציה נכשלת, המערכת השנייה בדרך כלל מציגה מספר סטטוס HTTP (כמו 404 או 429) ולפעמים הודעה של פריוריטי. המדריך עוזר להבין את המספרים האלה ולאסוף את הפרטים הנכונים.

## מונחי מפתח
- **REST API / OData**: הדרך שבה אפליקציות חיצוניות קוראות וכותבות נתוני מסכים בפריוריטי דרך HTTP. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **Service root (כתובת בסיס)**: כתובת הבסיס של ה-API להתקנה ולחברה. מבנה לדוגמה: `https://www.example.com/odata/Priority/tabula.ini,3/test/` כאשר `tabula.ini` הוא קובץ ההגדרות של ההתקנה, `,3` הוא קוד שפה אופציונלי (3 = אנגלית אמריקאית), והחלק הבא הוא החברה. ([Requesting Data](https://prioritysoftware.github.io/restapi/request/))
- **משתמש API / API User Name**: משתמשים שמתחברים דרך ה-REST API חייבים להיות מוגדרים כ-"API USERS". שם המשתמש נקבע בשדה API User Name במסך Personnel File, והוא שונה משם הכניסה הרגיל. ([Before you Begin](https://prioritysoftware.github.io/general), [Authenticating](https://prioritysoftware.github.io/restapi/authenticate/))
- **Personal Access Token (PAT)**: אסימון שמנהל יוצר במסך REST Interface Access Tokens ומשמש במקום סיסמה. ([Authenticating](https://prioritysoftware.github.io/restapi/authenticate/))
- **Application ID / App Key (X-App-Id, X-App-Key)**: כותרות (headers) לרישוי לפי אפליקציה. בלעדיהן הבקשה משתמשת ברישוי API כללי. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **טרנזקציית API**: כל הוספה או עדכון של רשומה במסך נספרים כטרנזקציה אחת. נמכרות בחבילות של 10,000 שמתחדשות כל חודש. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **Limited Access/API Forms**: המסך שבו מנהל חושף מסכים עליונים ל-API. מסכי בן נכללים אוטומטית. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **Webhook**: פריוריטי שולח הודעה לאפליקציה אחרת כשמשהו קורה (למשל שינוי סטטוס), מוגדר דרך BPM. ([Webhooks](https://prioritysoftware.github.io/webhooks))
- **OIDC**: שיטת כניסה חדשה יותר (OpenID Connect) עם אסימונים קצרי חיים, שפריוריטי עובר אליה. ([OIDC Authentication Migration](https://prioritysoftware.github.io/OIDC_Authentication_Migration))

## בעיות נפוצות

### 1. שגיאה 401 Unauthorized / "אין גישה" מיד
**תסמינים:** כל קריאה נכשלת מיד. המערכת השנייה מציגה 401 או "unauthorized".
**סיבה סבירה:** פרטי הכניסה חסרים או שגויים. במונחי HTTP כלליים, 401 אומר שהלקוח צריך להזדהות ([MDN: HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)). דף ה-REST API של פריוריטי לא מפרט את 401, אבל כותב שבקשות בלי כותרת Basic-Authentication נדחות.
**בדיקה ותיקון:**
1. לברר באיזו שיטה משתמשים: Basic (שם משתמש + סיסמה), PAT או OAuth2/OIDC.
2. Basic: שם המשתמש חייב להיות ה-API User Name מהמסך Personnel File, לא שם הכניסה הרגיל.
3. PAT: ה-PAT נכנס בשדה שם המשתמש והמילה `PAT` היא הסיסמה. לבדוק שהאסימון לא נמחק או הוחלף במסך REST Interface Access Tokens.
4. אם גישת **External ID** מופעלת, אי אפשר להשתמש ב-Basic Authentication.
5. לוודא שהמשתמש מוגדר כמשתמש API ויש לו את הרישיון המתאים.
**איך לוודא שזה תוקן:** קריאה פשוטה כמו `serviceRoot/GetLoginName` מחזירה את שם המשתמש.
**מקורות:**
- [Authenticating with the REST API](https://prioritysoftware.github.io/restapi/authenticate/)
- [Before you Begin](https://prioritysoftware.github.io/general)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)

### 2. שגיאה 429 Too Many Requests, או שהאינטגרציה "ננעלה"
**תסמינים:** קריאות עבדו, ואז רבות נכשלות עם 429. או שמשתמש ה-API לא מצליח להתחבר גם עם סיסמה נכונה.
**סיבה סבירה:** שתי סיבות שונות מחזירות 429 בפריוריטי:
- **מדיניות שימוש הוגן (ענן):** עד 100 קריאות בדקה לכל לקוח (tenant), עד 10 בקשות במקביל ועוד 5 בתור, בקשות ארוכות מ-3 דקות נזרקות, וחלון נע של 5,000 בקשות לכל 300 שניות.
- **נעילת כניסה:** 3 ניסיונות כניסה כושלים בתוך 10 דקות נועלים את החשבון ל-30 דקות. בזמן הנעילה גם פרטים נכונים מקבלים 429. (נעילת הכניסה הוצגה בגרסה 26.1.)
**בדיקה ותיקון:**
1. לשאול אם הסיסמה שונתה לאחרונה. אינטגרציה שעדיין משתמשת בסיסמה הישנה תגרום לנעילה.
2. לתקן את הסיסמה / האסימון במערכת השנייה, ואז לחכות 30 דקות.
3. אם זו כמות: לבקש מהמיישם להאט, לשלוח פחות קריאות, או להשתמש בבקשות batch (עד 100 פעולות ל-batch).
**איך לוודא שזה תוקן:** הקריאות מצליחות שוב ונשארות מתחת למגבלות.
**מקורות:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)

### 3. שגיאה 404 Not Found
**תסמינים:** "המסך או הרשומה לא נמצאו".
**סיבה סבירה:** דף ה-API של פריוריטי מגדיר 404 כ-"form or record not found". סיבות אפשריות: טעות בכתובת הבסיס (שם קובץ ה-ini או החברה), המסך לא חשוף ל-API, מפתח הרשומה לא קיים, או שהמסך הוסר בגרסה חדשה.
**בדיקה ותיקון:**
1. להשוות את הכתובת למבנה ה-service root (שרת / `odata/Priority/` / קובץ ini / חברה / מסך). מנהל יכול להפיק את כתובת הבסיס הנכונה בעזרת התוכנית Send Program Activation Link.
2. לבדוק שהמסך מופיע ב-Limited Access/API Forms (מסכים עליונים בלבד; מסכי בן נכללים).
3. לבדוק שהרשומה קיימת בפריוריטי עם אותו מפתח בדיוק.
4. אחרי שדרוג, לבדוק את רשימת [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/). לדוגמה, PORDUSERCODES הוסר בגרסה 22.1.
**איך לוודא שזה תוקן:** `serviceRoot/FORMNAME?$top=1` מחזיר רשומה אחת.
**מקורות:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)

### 4. שגיאה 403 Forbidden, או "אין הרשאה" בשדות מסוימים
**תסמינים:** הכניסה עובדת, אבל קריאה או עדכון של מסך או שדה מסוים נכשלים.
**סיבה סבירה:** במונחי HTTP כלליים, 403 אומר שהזהות ידועה אבל אין לה הרשאת גישה ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)). פריוריטי כותבת שה-API אוכף את הרשאות המשתמש; מגרסה 22.1 משתמשים "cannot update fields they do not have permissions to view/write to". **לא מאומת — בדקו בסביבה שלכם:** קוד הסטטוס המדויק שפריוריטי מחזירה בבעיית הרשאה לא מתועד באופן ציבורי.
**בדיקה ותיקון:**
1. לבדוק את ההרשאות של משתמש ה-API במסך הזה, כמו שבודקים למשתמש רגיל.
2. לבדוק שהמסך חשוף ב-Limited Access/API Forms.
3. לתשומת לב: ה-API לא כפוף להגבלות הרשאות הנתונים של ממשק פריוריטי, ולכן התוצאות יכולות להיות שונות ממה שהמשתמש רואה במסך.
**איך לוודא שזה תוקן:** אותה קריאה מצליחה אחרי תיקון ההרשאות.
**מקורות:**
- [Before you Begin](https://prioritysoftware.github.io/general)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)

### 5. שגיאה 400 Bad Request, או שחוזרת הודעה עסקית של פריוריטי
**תסמינים:** יצירה או עדכון של רשומה נכשלים. בתשובה יש הודעה של פריוריטי, למשל על ערך שגוי.
**סיבה סבירה:** ה-API עוטף את מסכי פריוריטי, ולכן "any errors generated by the screens are included in the response". בדוגמה המתועדת חוזר אלמנט `InterfaceErrors` עם נוסח ההודעה. זו בעיית נתונים ולא בעיה טכנית. סיבה נפוצה נוספת: במספרים עשרוניים חייבים תמיד להשתמש בנקודה (.) כמפריד.
**בדיקה ותיקון:**
1. לבקש את נוסח התשובה המלא, לא רק את המספר.
2. לנסות לבצע את אותה פעולה ידנית באותו מסך בפריוריטי עם אותם ערכים. בדרך כלל תופיע אותה הודעה.
3. לתקן את הנתונים (שדה חובה חסר, קוד שגוי, מסמך סגור) או את המיפוי במערכת השנייה.
**איך לוודא שזה תוקן:** אותה בקשה מחזירה 200/201.
**מקורות:**
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)

### 6. שגיאה 409 Conflict
**תסמינים:** יצירת רשומה נכשלת עם 409.
**סיבה סבירה:** פריוריטי מגדירה 409 כ-POST לרשומה קיימת, כלומר הרשומה כבר קיימת.
**בדיקה ותיקון:**
1. לחפש את הרשומה בפריוריטי לפי המפתח שלה.
2. לבקש מהמיישם לעדכן (PATCH) את הרשומה הקיימת במקום ליצור אותה שוב, או לבדוק כפילויות.
**איך לוודא שזה תוקן:** לא נוצרת כפילות והקריאה מצליחה.
**מקורות:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)

### 7. שגיאה 500 Server error
**תסמינים:** שגיאות 500 אקראיות או חוזרות.
**סיבה סבירה:** שגיאה בצד השרת. יכולה להיות בעיית שרת, חריגת זמן, או תשובות גדולות מאוד (תשובה מוגבלת ל-350MB).
**בדיקה ותיקון:**
1. לרשום את השעה המדויקת, את הכתובת (בלי סיסמאות) ואת הבקשה.
2. לבדוק אם ממשק הוובי של פריוריטי עובד באותו זמן. אם לא, זו בעיית שרת (ראו את המדריך Web vs Windows).
3. אם רק קריאה אחת נכשלת, לנסות בקשה קטנה יותר (`$top`, `$filter`, `$select`).
4. מנהל יכול להפעיל לוגי מעקב (trace); בקשות שנשלחות עם הכותרת `X-App-Trace=1` מייצרות אז לוג.
**איך לוודא שזה תוקן:** הקריאה מצליחה כמה פעמים ברצף.
**מקורות:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)

### 8. חוזרות רק חלק מהרשומות (נתונים חסרים)
**תסמינים:** "הדוח ב-Power BI מציג רק 2,000 שורות".
**סיבה סבירה:** מספר הרשומות המוחזרות מוגבל על ידי קבוע המערכת MAXAPILINES (ברירת מחדל 2,000) מגרסה 25.1, או MAXFORMLINES בגרסאות קודמות.
**בדיקה ותיקון:**
1. לבדוק עם מנהל המערכת את הגרסה ואת ערך הקבוע.
2. לבקש מהמיישם לקרוא את התוצאות בדפים או לסנן לפי תאריך.
**איך לוודא שזה תוקן:** כל הרשומות הצפויות מגיעות.
**מקורות:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 9. הרישיון / הטרנזקציות נגמרו
**תסמינים:** אינטגרציות נעצרות בסוף החודש, או שאינטגרציה אחת "גומרת" את המכסה של אחרת.
**סיבה סבירה:** כל הוספה או עדכון נספרים כטרנזקציה. מגרסה 25.1 כל משתמשי ה-API חולקים מאגר טרנזקציות אחד; בגרסאות קודמות הטרנזקציות חולקו שווה בשווה בין המשתמשים. הדוח API Transaction Count מציג את השימוש; הדוח View License Details מציג את סוג הטרנזקציה של כל מסך.
**בדיקה ותיקון:**
1. להריץ את הדוח API Transaction Count.
2. לבדוק את הגרסה: אחרי שדרוג ל-25.1 כל האינטגרציות חולקות מאגר אחד.
3. לרכישת רישיונות, לפי תיעוד השינויים פונים ל-Customer Relations.
**איך לוודא שזה תוקן:** השימוש בתוך גבולות הרישיון.
**מקורות:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 10. Webhook לא מגיע למערכת השנייה
**תסמינים:** פריוריטי אמור להודיע לאפליקציה אחרת על שינוי סטטוס, ושום דבר לא מגיע.
**סיבה סבירה:** מודול ה-Webhooks לא מותקן, כתובת לא שלמה, אסימון שגוי, או שתנאי חוק ה-BPM לא התקיימו.
**בדיקה ותיקון:**
1. לבדוק ב-System Management > System Maintenance > Periodic Maintenance > BPM Maintenance > Webhook Definitions: הכתובת שלמה (לכתובות ארוכות יש את השדות URL - Cont. מגרסה 26.0).
2. לבדוק שהאסימון באפליקציה המקבלת תואם. הוא נשלח בכותרת `priority-bpm-token`.
3. לבדוק את חוק ה-BPM ("Do the Following" = Webhook) ואת התנאים שלו.
4. מגרסה 26.0, לבדוק את Webhook - Error Log באותו תפריט. השגיאות נשמרות 7 ימים בלבד.
**איך לוודא שזה תוקן:** לבצע את שינוי הסטטוס ולראות שההודעה מגיעה.
**מקורות:**
- [Webhooks](https://prioritysoftware.github.io/webhooks)

### 11. "ה-API עובד בכלל?" (בדיקה בלי מפתח)
**תסמינים:** הלקוח לא בטוח אם הבעיה בפריוריטי או במערכת השנייה.
**סיבה סבירה:** זו לא תקלה; צריך בדיקה פשוטה.
**בדיקה ותיקון:**
1. בדפדפן אפשר לפתוח כתובות GET פשוטות, למשל `serviceRoot/GetPriorityVersion()`, `serviceRoot/GetLoginName`, `serviceRoot/CUSTOMERS?$top=1`. **לא מאומת — בדקו בסביבה שלכם:** האם הדפדפן יציג חלון כניסה תלוי בשיטת האימות של ההתקנה.
2. פריוריטי מספקת אוסף Postman שרץ מול סביבת הדגמה ציבורית, ואפשר לכוון אותו לסביבה שלכם בעזרת משתנים.
3. אף פעם לא להדביק סיסמאות או אסימונים אמיתיים בקריאות שירות או בצילומי מסך.
**איך לוודא שזה תוקן:** אם קריאת הבדיקה עובדת והאינטגרציה נכשלת, הבעיה בהגדרות או בנתונים של המערכת השנייה.
**מקורות:**
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [REST API introduction](https://prioritysoftware.github.io/restapi/)

### 12. שיטת הכניסה משתנה (מ-Basic ל-OIDC)
**תסמינים:** הלקוח שמע שכניסה עם סיסמה לאינטגרציות מסתיימת, או שספק מבקש Client ID / Client Secret.
**סיבה סבירה:** פריוריטי עוברת ל-OIDC. אימות Basic (שם משתמש/סיסמה) הוצא משימוש (deprecated). הדף הציבורי לא מציין תאריך מעבר.
**בדיקה ותיקון:**
1. לקוחות רושמים את האפליקציה: מגרסה 26.0 ב-System Management > System Maintenance > Users > Manage IDs Externally > External Applications; בגרסאות 24.1–25.1 נדרש Add-on מ-Priority Software. שותפים נרשמים דרך Partner Enablement.
2. את ה-Client ID וה-Client Secret שומרים רק בצד השרת.
3. אם אי אפשר לסיים את המעבר ל-OIDC בזמן, פריוריטי מציעה להעביר משתמשים לאימות PAT כשלב ביניים.
**איך לוודא שזה תוקן:** קריאות האינטגרציה מצליחות עם אסימון Bearer.
**מקורות:**
- [OIDC Authentication Migration](https://prioritysoftware.github.io/OIDC_Authentication_Migration)

## מה לשאול את הלקוח
- איזו מערכת חיצונית, ומי בנה את האינטגרציה?
- התשובה המלאה של השגיאה (מספר סטטוס ונוסח) והשעה המדויקת.
- הכתובת שנקראה (בלי סיסמאות או אסימונים) והפעולה (GET, POST, PATCH).
- שיטת אימות: Basic, PAT, OAuth2/OIDC? האם סיסמה או אסימון שונו לאחרונה?
- גרסת פריוריטי, ענן או התקנה מקומית?
- האם זה עבד פעם? מה השתנה (שדרוג, משתמש חדש, מסך חדש, יותר נפח)?
- האם אותה פעולה עובדת ידנית בפריוריטי?

## מתי להסלים
- **למיישם / למפתח:** 400 עם בעיות מיפוי, כפילויות 409, דפדוף ומגבלות, קריאות איטיות או רבות מדי. לצרף בקשה, תשובה ושעה.
- **למנהל המערכת של הלקוח / לשותף:** הגדרת משתמש API, הרשאות, Limited Access/API Forms, אסימונים, MAXAPILINES.
- **לתמיכה של פריוריטי / Customer Relations:** שאלות רישיון וטרנזקציות, שגיאות 500 חוזרות בענן, רישום OIDC וה-Add-on. לצרף גרסה, כתובת בסיס (בלי סודות), שעות ו-trace אם יש.

## מקורות
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Authenticating with the REST API](https://prioritysoftware.github.io/restapi/authenticate/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)
- [Before you Begin](https://prioritysoftware.github.io/general)
- [Webhooks](https://prioritysoftware.github.io/webhooks)
- [OIDC Authentication Migration](https://prioritysoftware.github.io/OIDC_Authentication_Migration)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
