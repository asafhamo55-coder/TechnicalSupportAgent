---
title: הודעות שגיאה ואזהרה: מדריך לפתרון תקלות
area: error-messages
language: he
category: Error messages
interface: any
---

# הודעות שגיאה ואזהרה: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
פריוריטי מציגה הודעות כשמשהו לא תקין או דורש תשומת לב. **שגיאה** עוצרת את הפעולה; **אזהרה** מאפשרת למשתמש להמשיך. רוב ההודעות הן לא "באגים": אלה בדיקות שנכתבו במסכים ובתוכניות של פריוריטי (או בפיתוחים ובחוקים העסקיים של הלקוח) כדי להגן על הנתונים. התפקיד שלכם הוא לקרוא את ההודעה בעיון, לברר מאיפה היא מגיעה (פריוריטי סטנדרטי, פיתוח פרטי, חוק עסקי או טעינת נתונים), ולהעביר לאדם הנכון. חלק מהתהליכים, כמו טעינת נתונים, לא מציגים שגיאות במסך אלא כותבים אותן לדוח כמו **Load Errors**.

## מונחי מפתח
- **הודעת שגיאה (ERRMSG)**: מוצגת כשבדיקה נכשלת; היא עוצרת את הפעולה, והמשתמש לא יכול להמשיך. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **הודעת אזהרה (WRNMSG)**: מוצגת כשבדיקה נכשלת, אבל המשתמש יכול להמשיך אחרי שקרא אותה. מנהל מערכת יכול להפוך כל אזהרה לשגיאה בעזרת ה-Privilege Explorer. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **טריגר**: קטע לוגיקה במסך שרץ כששדה או שורה משתנים או נשמרים. רוב ההודעות במסכים מגיעות מטריגרים. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **מספר הודעה**: לכל הודעה יש מספר; הודעות פרטיות משתמשות במספרים גדולים מ-500. נוסח ההודעות שמור במסכי בן של Form Generator (FORMMSG), במסכי טקסט של טריגרים (TRIGMSG, TRIGCLMSG) או ב-GENMSG. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **הודעות תוכנית**: גם תוכניות (פרוצדורות) מציגות הודעות. PRINTERR מציג שגיאה ועוצר את התוכנית; PRINTCONT ו-WRNMSG נותנים למשתמש לבחור אם להמשיך או לעצור. ([Procedure Message Display](https://prioritysoftware.github.io/sdk/Procedure-Messages))
- **Load Errors (INTERFACEERR)**: הדוח שמציג שגיאות מטעינת נתונים (ממשקי טעינה למסך). ([Executing the Form Load](https://prioritysoftware.github.io/sdk/Execute-FormLoads))
- **קובץ דיבאג (Debug file)**: קובץ שמתעד כל צעד של מסך, תוכנית או ממשק, נוצר עם האפשרות `-trc`. ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools))

## בעיות נפוצות

### 1. המשתמש חסום בגלל הודעה ולא יכול לשמור
**תסמינים:** "מופיעה לי הודעה והיא לא נותנת לי לשמור / להמשיך".
**סיבה סבירה:** בדיקת שגיאה (ERRMSG) נכשלה. שגיאות עוצרות את הפעולה בכוונה; אזהרות מאפשרות להמשיך. אם המשתמש חסום במשהו שפעם היה אזהרה, ייתכן שמנהל המערכת הפך אותו לשגיאה בעזרת ה-Privilege Explorer.
**בדיקה ותיקון:**
1. לבקש את **הנוסח המדויק** וצילום מסך. לרשום את שם המסך ואת השדה שבו היה הסמן.
2. לקרוא את ההודעה כהוראה: בדרך כלל היא אומרת איזה ערך חסר או שגוי. לדוגמה, פורטל המפתחים מציג הודעה "Specify 'N' or 'Y' as the default value..." שחוזרת על ערך לא תקין.
3. אם בהודעה יש קישור לחיץ למסך או לדוח, ללחוץ עליו. בהודעות שגיאה הפניות לישויות הן קישורים לחיצים; באזהרות הן רק כותרת.
4. לנסות עם נתונים נכונים. אם ההודעה עדיין מופיעה, להחליט: התנהגות סטנדרטית של פריוריטי או פיתוח פרטי (ראו בעיה 3).
**איך לוודא שזה תוקן:** הרשומה נשמרת עם הנתונים המתוקנים.
**מקורות:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)

### 2. אזהרה קופצת כל הזמן והמשתמש רוצה להיפטר ממנה
**תסמינים:** "כל פעם שאני שומר מופיעה אזהרה, אני לוחץ אישור וזה נשמר".
**סיבה סבירה:** אזהרה (WRNMSG). היא למידע בלבד; אפשר להמשיך.
**בדיקה ותיקון:**
1. להסביר מה האזהרה בודקת, לפי הנוסח שלה.
2. אם הלקוח רוצה לשנות אותה (להסיר, או להפוך לחוסמת), זו בקשת הגדרה / פיתוח. מנהל מערכת יכול להפוך אזהרות לשגיאות בעזרת ה-Privilege Explorer. הסרת אזהרה מקוד פרטי היא עבודה של מפתח.
3. **לא מאומת — בדקו בסביבה שלכם:** האם האזהרה מגיעה מחוק עסקי שהלקוח הגדיר (Business Rules ב-Automations Hub). לשאול את מנהל המערכת.
**איך לוודא שזה תוקן:** הלקוח מבין את האזהרה, או שהשינוי בוצע על ידי האדם הנכון.
**מקורות:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)

### 3. ההודעה היא של פריוריטי הסטנדרטי או מפיתוח פרטי?
**תסמינים:** הודעה לא מוכרת, לעיתים בסגנון או בשפה אחרים, במסך שיש בו שדות או תוכניות פרטיים.
**סיבה סבירה:** מפתחים מוסיפים הודעות פרטיות עם מספרים גדולים מ-500, באותם מסכי הודעות שבהם נמצאות ההודעות הסטנדרטיות.
**בדיקה ותיקון:**
1. לשאול אם ללקוח יש פיתוחים פרטיים במסך הזה ומתי שונו לאחרונה.
2. לנסות את אותה פעולה בחברת ניסיון, או עם משתמש בלי התהליך הפרטי, אם אפשר.
3. להעביר לשותף / למפתח עם: נוסח ההודעה, מסך, שדה וצעדים. המפתח יכול למצוא את ההודעה לפי המספר שלה ב-FORMMSG/TRIGMSG/TRIGCLMSG או ב-GENMSG.
**איך לוודא שזה תוקן:** המפתח מאשר את המקור ומתקן את הלוגיקה או את נוסח ההודעה.
**מקורות:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)

### 4. נוסח ההודעה נראה שגוי: "There is no message number X for Y form"
**תסמינים:** במקום הודעה רגילה המשתמש רואה טקסט כמו "There is no message number X for Y form (appears in Z trigger)".
**סיבה סבירה:** טריגר מפנה למספר הודעה שאין לו נוסח. תהליך הכנת המסך רושם את זה ב-**Warnings Report**. אם המסך עדיין נטען, המשתמשים רואים את הטקסט הזה במקום ההודעה המתוכננת. בדרך כלל נגרם על ידי פיתוח פרטי.
**בדיקה ותיקון:**
1. להעתיק את הטקסט במדויק; הוא כולל את מספר ההודעה, המסך והטריגר.
2. להעביר למפתח. הוא צריך להוסיף את נוסח ההודעה החסר ולהכין את המסך מחדש.
**איך לוודא שזה תוקן:** מופיע נוסח ההודעה התקין.
**מקורות:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Trigger Errors and Warnings](https://prioritysoftware.github.io/sdk/Trigger-Errors)

### 5. מסך לא נפתח אחרי שינוי (הכנת המסך נכשלת)
**תסמינים:** אחרי שמפתח שינה מסך, הוא לא נפתח, או שהמערכת אומרת שלא ניתן להכין את המסך.
**סיבה סבירה:** "Form preparation will fail if any major trigger errors are encountered", למשל שגיאות תחביר SQL, הפניות למסכים / עמודות / טריגרים שלא קיימים, או ERRMSG/WRNMSG עם מספר הודעה שלא הוגדר למסך.
**בדיקה ותיקון:**
1. לרשום את שם המסך ומתי שונה לאחרונה.
2. להעביר למפתח. מגרסה 25.0 נוספו דוחות חדשים ומסך שגיאות לתוכנית הכנת מסכים, לניתוח שגיאות כאלה.
**איך לוודא שזה תוקן:** המסך נפתח כרגיל.
**מקורות:**
- [Trigger Errors and Warnings](https://prioritysoftware.github.io/sdk/Trigger-Errors)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Release Notes v25.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf)

### 6. טעינת נתונים רצה אבל חסרות רשומות (Load Errors)
**תסמינים:** "הרצתי את הטעינה ורק חלק מהנתונים נכנסו", בלי הודעה ברורה במסך.
**סיבה סבירה:** שורות שנכשלו נכתבות לטבלה ERRMSGS ומוצגות בדוח **Load Errors** (INTERFACEERR). כל משתמש רואה רק הודעות מהטעינה שלו. שורות שנטענו בהצלחה מסומנות LOADED = Y.
**בדיקה ותיקון:**
1. לבקש מהמשתמש שהריץ את הטעינה לפתוח את הדוח **Load Errors** (השגיאות לפי משתמש). הטעינה עצמה מורצת בתוכנית Load Data מהתפריט Form Load (EDI).
2. כל שורה בדוח מציגה את שורת הטעינה שגרמה לשגיאה ואת ההודעה. לתקן את נתוני המקור.
3. להשתמש ב-**Reload**: הוא מריץ מחדש רק רשומות שעדיין לא מסומנות LOADED = Y.
4. לתשומת לב: אם המפתח השתמש באפשרות `-stackerr`, השגיאות נשמרות בטבלה אחרת והדוח Load Errors לא יציג אותן; לשאול את המפתח.
**איך לוודא שזה תוקן:** Load Errors ריק אחרי הטעינה מחדש וכל הרשומות קיימות.
**מקורות:**
- [Executing the Form Load](https://prioritysoftware.github.io/sdk/Execute-FormLoads)

### 7. תוכנית נעצרת עם הודעת שגיאה
**תסמינים:** תוכנית (פרוצדורה) מציגה הודעה ונעצרת, או שואלת "להמשיך?".
**סיבה סבירה:** PRINTERR "causes procedure failure"; PRINTCONT ו-WRNMSG נותנים למשתמש לבחור אם לעצור או להמשיך. מגרסה 25.1 דוחות שזמן ההפקה שלהם עובר את קבוע המערכת MAXREPTIME נעצרים אוטומטית ומתקבלת הודעה מתאימה; בגרסה 24.1 נוסף TIMEOUTPROC להגבלת זמן ריצת תוכניות.
**בדיקה ותיקון:**
1. להעתיק את נוסח ההודעה, את שם התוכנית ואת ערכי הקלט.
2. אם ההודעה קשורה לנתונים (קלט חסר, טווח תאריכים שגוי), לתקן את הקלט ולהריץ שוב.
3. אם היא קשורה לזמן, לצמצם את הקלט או לשאול את מנהל המערכת על MAXREPTIME/TIMEOUTPROC.
**איך לוודא שזה תוקן:** התוכנית מסתיימת.
**מקורות:**
- [Procedure Message Display](https://prioritysoftware.github.io/sdk/Procedure-Messages)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

### 8. שגיאות שלא מוצגות במסך (לוגים)
**תסמינים:** משהו נכשל ברקע (משימה מתוזמנת, Webhook, API) ואף אחד לא ראה הודעה.
**סיבה סבירה:** תהליכי רקע כותבים ללוגים במקום להציג הודעה.
**בדיקה ותיקון:**
1. **Webhooks:** System Management > System Maintenance > Periodic Maintenance > BPM Maintenance > Webhook - Error Log (מגרסה 26.0). השגיאות נשמרות 7 ימים. ([Webhooks](https://prioritysoftware.github.io/webhooks))
2. **קריאות API:** שגיאות מהמסכים חוזרות בתשובה (InterfaceErrors). לבקש מהמיישם את התשובה המלאה. ([Modifying Data](https://prioritysoftware.github.io/restapi/modify/))
3. **לוג שרת:** פריוריטי יכולה לכתוב לוג שמוגדר בפרק `[Log]` בקובץ tabula.ini, עם רמות חומרה מ-debug עד fatal. ה-IT / המפתח מגדירים את זה. ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools))
4. **שאילתות איטיות:** מגרסה 25.1 שאילתות שעוברות את הסף של הקבוע HEAVYQUERY מתועדות במסך שאילתות בתהליך (Queries in Process). ([Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf))
**איך לוודא שזה תוקן:** אין שגיאות חדשות בלוג אחרי התיקון.
**מקורות:**
- [Webhooks](https://prioritysoftware.github.io/webhooks)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 9. המפתח מבקש קובץ דיבאג
**תסמינים:** השותף מבקש "להריץ עם דיבאג" כדי לשחזר.
**סיבה סבירה:** זו לא תקלה; זה הכלי העיקרי לאיתור המקור של שגיאה.
**בדיקה ותיקון:**
1. בממשק החלונות: התפריט Tools; בממשק הוובי: התפריט Run ואז Run Entity (Advanced). מוסיפים לפקודה `-trc <debug_file>`, למשל `FORM_NAME -trc <file>` בוובי.
2. פקודות דיבאג נכשלות כשקבוע המערכת DEBUGRESTRICTED שווה 1, שזו ברירת המחדל בהתקנה חדשה. מנהל המערכת צריך לשנות אותו ל-0 קודם.
3. לשלוח את קובץ הדיבאג למפתח. לא לשנות הגדרות אחרות.
**איך לוודא שזה תוקן:** המפתח מקבל קובץ דיבאג שמיש.
**מקורות:**
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)

## מה לשאול את הלקוח
- נוסח ההודעה **המדויק** (העתק-הדבק, לא הקלדה מחדש) וצילום מסך שבו רואים את כותרת המסך.
- שגיאה (חסום) או אזהרה (אפשר היה להמשיך)?
- איזה מסך / תוכנית, איזה שדה, איזו רשומה (מספר מסמך), איזו פעולה (שמירה, שינוי סטטוס, הדפסה, טעינה)?
- משתמש אחד או כולם? קורה גם ברשומה אחרת?
- ממשק וובי או חלונות? גרסת פריוריטי?
- האם משהו השתנה לאחרונה: שדרוג, פיתוח חדש, חוק עסקי חדש, הרשאות חדשות?
- בטעינות: האם פתחת את הדוח Load Errors עם אותו משתמש שהריץ את הטעינה?

## מתי להסלים
- **לשותף / למפתח:** הודעות פרטיות (מספרים מעל 500 / מסכים פרטיים), טקסטים של "There is no message number...", כשלונות בהכנת מסך, קובצי דיבאג, טעינות עם `-stackerr`. לצרף נוסח מדויק, מסך, צעדים, גרסה וקובץ דיבאג אם יש.
- **למנהל המערכת של הלקוח:** הרשאות, הפיכת אזהרות לשגיאות (Privilege Explorer), קבועים (DEBUGRESTRICTED, MAXREPTIME, TIMEOUTPROC, HEAVYQUERY), חוקים עסקיים.
- **לתמיכה של פריוריטי:** מסך סטנדרטי שנותן שגיאה שלא מתאימה לנתונים, בלי פיתוחים מעורבים. לצרף נוסח, צילומי מסך, צעדים וגרסה.
- **ל-IT:** הגדרת לוג השרת ב-tabula.ini ושגיאות ברמת השרת.

## מקורות
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Trigger Errors and Warnings](https://prioritysoftware.github.io/sdk/Trigger-Errors)
- [Procedure Message Display](https://prioritysoftware.github.io/sdk/Procedure-Messages)
- [Executing the Form Load](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [Webhooks](https://prioritysoftware.github.io/webhooks)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Release Notes v25.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
