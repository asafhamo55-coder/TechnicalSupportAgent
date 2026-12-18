---
title: ממשק הוובי מול ממשק החלונות: מדריך לפתרון תקלות
area: web-vs-windows
language: he
category: Web vs Windows
interface: any
---

# ממשק הוובי מול ממשק החלונות: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
אפשר לעבוד בפריוריטי בשתי דרכים: **ממשק הוובי** (Priority Web, נפתח בדפדפן) ו**ממשק החלונות** (תוכנה שמותקנת על המחשב). המונחים "ממשק הוובי" ו"ממשק החלונות" לקוחים מתיעוד השינויים בעברית ([Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)). שני הממשקים עובדים על אותם נתונים, אבל חלק מהיכולות, התפריטים והטיפול בקבצים שונים. ממשק הוובי עובד דרך **שרת אפליקציה** (IIS ושירותים של פריוריטי). אם השרת או השירותים שלו נפלו, הוובי מפסיק לעבוד וממשק החלונות עדיין יכול לעבוד. הרבה מקרים של "אצלי זה עובד ואצל הלקוח לא" נובעים מההבדל הזה.

## מונחי מפתח
- **ממשק הוובי (Priority Web)**: פריוריטי שנפתח בדפדפן נתמך, בכתובת שהוגדרה בהתקנת שרת האפליקציה. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **ממשק החלונות**: תוכנת פריוריטי המותקנת במחשב. חלק מהפעולות מתייחסות אליו במפורש, למשל לפתוח את פריוריטי כמנהל לפני התקנת שדרוג. ([Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations))
- **שרת אפליקציה (Application server)**: השרת (IIS) שמגיש את פריוריטי לדפדפנים. מותקן בעזרת התוכנית Install Application Server. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **Priority app service ו-Priority Redis**: שני שירותי Windows שנוספים לשרת. שניהם חייבים לרוץ כדי שממשק הוובי יעבוד. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **CDN**: ממשק הוובי נטען מרשת ה-CDN של פריוריטי באינטרנט, אלא אם זה בוטל בעזרת קבוע המערכת REMOTEH5. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **system/mail**: תיקיית הצרופות בשרת. בממשק הוובי המשתמש יכול לעבוד רק עם קבצים שנמצאים בה. ([Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web))
- **Priority Cloud (ענן)**: פריוריטי שמאוחסן אצל Priority Software. יש בו מגבלות נוספות על קבצים לעומת התקנה מקומית. ([Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud))
- **Priority Connect**: שירות ענן של פריוריטי. התוכנית Register with Priority Connect (במסך Companies) יוצרת מזהה ייחודי חיצוני לחברה, שמופיע בקישורים שפריוריטי מייצר, למשל קישור לתשלום חשבונית. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))

## בעיות נפוצות

### 1. ממשק הוובי לא נפתח בכלל, אבל ממשק החלונות עובד
**תסמינים:** הדפדפן מציג שגיאה או דף ריק בכתובת של פריוריטי. משתמשי ממשק החלונות ממשיכים לעבוד.
**סיבה סבירה:** אחד השירותים של שרת האפליקציה עצר, או שיש בעיה ב-IIS.
**בדיקה ותיקון:**
1. לבקש מה-IT לפתוח את רשימת השירותים (Services) בשרת האפליקציה ולוודא ש-**Priority app service** ו-**Priority Redis** רצים. לפי המדריך שניהם חייבים לרוץ.
2. לוודא שלמשתמש שמנסה להתחבר יש הרשאות מלאות בשרת לתיקיות של פריוריטי.
3. לבקש מה-IT לבדוק אם קיים קובץ `tabula.ini` בתיקייה `C:\Users\{username}\AppData\Local\VirtualStore\Windows` (המשתמש שהתקין את שרת האפליקציה). אם קיים, המדריך אומר למחוק אותו.
4. **לא מאומת — בדקו בסביבה שלכם:** אצל לקוחות ענן השרת מנוהל על ידי פריוריטי, ולכן פונים ישר לתמיכה של פריוריטי.
**איך לוודא שזה תוקן:** הבדיקה מהמדריך: להתחבר כמנהל דרך הכתובת ולפתוח מסך כמו Personnel File (תפריט Human Resources), ואחר כך Dashboard (נתיב: Executive Reports > Sales). לחזור על זה כמשתמש רגיל.
**מקורות:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 2. הדפדפן מציג אזהרת תעודה / אבטחה
**תסמינים:** "החיבור אינו פרטי", שגיאת תעודה, או שהאתר חסום רק בחלק מהמחשבים.
**סיבה סבירה:** ברשת פנימית (אינטרנט פנימי) שרת האפליקציה יכול להשתמש בתעודת SSL בחתימה עצמית שלא הותקנה כמהימנה במחשב הזה. לגישה מהאינטרנט המדריך דורש תעודה מרשות תעודות (CA) עם TLS 1.2 ומעלה, שתואמת לרשומת ה-DNS.
**בדיקה ותיקון:**
1. לשאול אם הלקוח עובד ברשת פנימית או דרך האינטרנט.
2. רשת פנימית עם תעודה עצמית: המדריך מתאר התקנת התעודה בכל תחנה תחת Trusted Root Certification Authorities. זו עבודה של ה-IT.
3. אינטרנט: התעודה חייבת להיות מרשות תעודות, TLS 1.2 ומעלה. חידוש תעודה שפגה הוא באחריות ה-IT. **לא מאומת — בדקו בסביבה שלכם:** האם התעודה פשוט פגה.
4. לתשומת לב: אפליקציית Priority Mobile לא עובדת בלי תעודת CA (TLS 1.2 ומעלה), גם ברשת פנימית.
**איך לוודא שזה תוקן:** הכתובת של פריוריטי נפתחת בלי אזהרה במחשב שבו הייתה הבעיה.
**מקורות:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 3. ממשק הוובי לא עובד באתר בלי גישה לאינטרנט (רשת פנימית בלבד)
**תסמינים:** משתמשים ברשת סגורה לא מצליחים לטעון את ממשק הוובי, או שהוא נטען רק חלקית.
**סיבה סבירה:** כברירת מחדל ממשק הוובי נטען מה-CDN של פריוריטי באינטרנט.
**בדיקה ותיקון:**
1. לפי המדריך, באתר שעובד רק ברשת פנימית מבטלים את ה-CDN: פותחים את המסך System Constants (נתיב: System Management > System Maintenance > Constant Forms) ומשנים את הקבוע **REMOTEH5** ל-0 או 2.
2. אחרי שינוי הקבוע צריך להתקין מחדש את שרת האפליקציה. זו עבודה של השותף / ה-IT.
**איך לוודא שזה תוקן:** ממשק הוובי נטען ברשת הסגורה.
**מקורות:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 4. יכולת או תפריט קיימים בממשק אחד ולא בשני
**תסמינים:** "אני לא מוצא את X בדפדפן", או "בהוראות כתוב תפריט Tools ואין לי אותו".
**סיבה סבירה:** חלק מהיכולות קיימות רק בוובי, שמות תפריטים שונים, וחלק מהתוכניות היו רק בממשק החלונות בגרסאות ישנות.
**בדיקה ותיקון:**
1. לשאול באיזה ממשק הלקוח עובד ובאיזו גרסה.
2. הבדלים ידועים ממקורות ציבוריים:
   - הרצת ישות ישירות: בממשק החלונות זה התפריט **Tools**, ובממשק הוובי זה התפריט **Run** ואז **Run Entity (Advanced)**. ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools))
   - ה-Automations Hub (מאקרו, חוקים עסקיים, חוקי מילוי אוטומטי) שוחרר בגרסה 22.0 עם ההערה "Supported in the Web interface, only". ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
   - מגרסה 25.1 אפשר להריץ את התוכנית Run Integrity Checks-SQL Server גם בממשק הוובי בנוסף לממשק החלונות. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf), [בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf))
   - מגרסה 24.0 העיצוב לפי ערכת נושא (color themes) אינו נתמך עוד בממשק הוובי. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf), [בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf))
   - ישות שערך ה-Application שלה באורך 4 תווים ומסתיים ב-0 לא מוצגת בממשק הוובי. ([Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web))
3. אם מסך או תוכנית פרטיים (פיתוח) חסרים רק בוובי, להעביר לשותף / למפתח עם שם הישות.
**איך לוודא שזה תוקן:** הלקוח מוצא את היכולת בממשק שלו, או מבין שהיא לא זמינה בו.
**מקורות:**
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)

### 5. תוכנית פרטית עובדת בממשק החלונות אבל נכשלת או לא עושה כלום בוובי
**תסמינים:** תוכנית פרטית (פיתוח), הדפסת מסמך או כפתור "פתח מסך" עובדים בממשק החלונות, אבל בדפדפן נכשלים, נתקעים או לא עושים כלום.
**סיבה סבירה:** ב-Priority Web יש כללים שהקוד הפרטי חייב לעמוד בהם. פורטל המפתחים מונה כמה: EXECUTE לא יכול להריץ ישויות שדורשות קלט מהמשתמש או מציגות פלט; WINACTIV לא יכול להריץ ישויות משלב טריגר; EXECUTE WINFORM אסור בשלב פרוצדורה לפתיחת מסך; ו-EXECUTE WINACTIV עם `-P` ו-WWWSHOWORDER צריך להיות מוחלף ב-WINHTML. קבצים במחשב של המשתמש צריך להעביר בשלב UPLOAD או DOWNLOAD.
**בדיקה ותיקון:**
1. לרשום את שם התוכנית המדויק ואת הצעדים לשחזור.
2. לוודא שאותם צעדים עובדים בממשק החלונות (אם יש ללקוח).
3. להעביר לשותף / למפתח ולציין את הדף [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web). זה תיקון קוד, לא הגדרת משתמש.
**איך לוודא שזה תוקן:** התוכנית רצה בדפדפן עם אותה תוצאה כמו בממשק החלונות.
**מקורות:**
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)

### 6. צרופות: לא מצליחים לפתוח, להעלות או למצוא קובץ בממשק הוובי
**תסמינים:** קובץ שתוכנית יצרה "חסר", קישור לצרופה לא עושה כלום, או שתוכנית לא מצליחה להשתמש בקובץ שנמצא במחשב של המשתמש.
**סיבה סבירה:** בממשק הוובי המשתמש יכול לעבוד רק עם קבצים בתיקייה **system/mail** (תיקיית הצרופות). קבצים מהמחשב של המשתמש צריך קודם להעלות לשרת. ב-Priority Cloud אי אפשר לשמור קבצים ישירות ל-system/mail או ל-system/sync, ושמות קבצים ב-system/sync חייבים להיות באותיות קטנות.
**בדיקה ותיקון:**
1. לצרופות רגילות משתמשים בכפתור **Attachments** של המסמך (בצד ימין של המסמך מגרסה 23.1). שם אפשר לגרור ולשחרר, לצפות, להוסיף, למחוק, לשנות שם או להוריד קבצים. ([Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf))
2. אם קובץ שתוכנית פרטית יצרה לא נגיש, לומר למפתח שמשתמשי וובי יכולים לגשת רק לקבצים ב-system/mail. ([Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web))
3. לקוחות ענן: אם קובץ שהועלה ב-SFTP ל-system/sync לא נקלט, לבדוק את שמו. פריוריטי מצפה שכל הקבצים והתיקיות שם יהיו באותיות קטנות בלבד. ([Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud))
**איך לוודא שזה תוקן:** הקובץ נפתח מחלון ה-Attachments או שהתוכנית מוצאת אותו.
**מקורות:**
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)
- [Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud)

### 7. הגדרה ראשונה במחשב חדש נכשלת (התקנת לקוח וובי בגרסאות ישנות)
**תסמינים:** הכניסה הראשונה ממחשב חדש נכשלת, או שדף ההתקנה מבקש להתקין משהו ונעצר.
**סיבה סבירה:** לפי מדריך שרת האפליקציה, כדי להתקין את Priority Web במחשב או להריץ אותו בפעם הראשונה צריך להיות מחובר ל-Windows עם חשבון ברמת מנהל. המדריך גם מפרט הרשאות נדרשות: הרשאות מלאות לתיקיית ההתקנה (בדרך כלל `c:\program files\priority`), לתיקייה `%TEMP%` ולמפתח הרישום `HKEY_CURRENT_USER\Software\priority`.
**בדיקה ותיקון:**
1. לבקש מה-IT לבצע את הכניסה הראשונה עם חשבון מנהל של Windows.
2. לבקש מה-IT לבדוק את הרשאות התיקיות והרישום שלמעלה.
3. לוודא שהוגדרה סיסמה למשתמש בפריוריטי. לפי המדריך חייבים להגדיר סיסמה לכל משתמש לפני שהוא יכול להתחבר.
4. **לא מאומת — בדקו בסביבה שלכם:** האם בגרסה של הלקוח עדיין מותקן רכיב מקומי; ייתכן שבגרסאות חדשות הכול רץ בדפדפן.
**איך לוודא שזה תוקן:** המשתמש מתחבר מהמחשב הזה ופותח מסך.
**מקורות:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 8. מייל מפריוריטי נפתח אחרת (Outlook)
**תסמינים:** אחרי מעבר ל-New Outlook של מיקרוסופט, מיילים מתוכניות הדפסה כבר לא נפתחים אוטומטית; במקום זה יורד קובץ.
**סיבה סבירה:** מגרסה 25.1 פריוריטי תומך ב-New Outlook. אחרי הרצת התוכנית Initialize Outlook Definitions, במקומות שבהם המייל נפתח קודם ב-Outlook המקומי, קובץ המייל יורד עכשיו למחשב וצריך לפתוח אותו ידנית, בגלל יכולות מצומצמות של New Outlook.
**בדיקה ותיקון:**
1. לוודא שהלקוח עובד עם New Outlook ובגרסה 25.1 ומעלה.
2. להסביר שהקובץ שיורד הוא התנהגות צפויה. פותחים אותו, עורכים ושולחים.
**איך לוודא שזה תוקן:** המשתמש מצליח לשלוח את המייל מהקובץ שירד.
**מקורות:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. קישורים מכפתור פרטי כבר לא נפתחים בדפדפן
**תסמינים:** פעולה פרטית שפעם פתחה אתר או קובץ לא עושה כלום עכשיו.
**סיבה סבירה:** לפי פורטל המפתחים, SHELLEX רץ עכשיו רק על קבצים בתוך תיקיות פריוריטי ולא פותח יותר כתובות URL בדפדפן, בעקבות מגבלות אבטחה של גרסה 24.1.
**בדיקה ותיקון:**
1. לרשום את שם הכפתור או התוכנית ואת הגרסה של הלקוח.
2. להעביר למפתח עם קישור לרשומה ב-SDK Release Notes.
**איך לוודא שזה תוקן:** הפתרון של המפתח פותח את הקובץ או הקישור הצפוי.
**מקורות:**
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)

## מה לשאול את הלקוח
- ממשק וובי (דפדפן) או ממשק החלונות? הבעיה קורית בשניהם?
- איזה דפדפן ואיזו גרסה? (**לא מאומת — בדקו בסביבה שלכם:** רשימת הדפדפנים הנתמכים הרשמית לא נמצאה במקור ציבורי.)
- גרסת פריוריטי, וענן או התקנה מקומית (On-prem)?
- רשת פנימית בלבד, או דרך האינטרנט?
- משתמש אחד / מחשב אחד, או כולם? זה עובד ממחשב או דפדפן אחר?
- נוסח השגיאה המדויק וצילום מסך, כולל שורת הכתובת של הדפדפן.
- האם משהו השתנה: תעודה חדשה, הפעלה מחדש של השרת, עדכון Windows, שדרוג פריוריטי, מעבר ל-New Outlook?
- בצרופות: שם הקובץ, גודל, ואיפה הקובץ נמצא (במחשב או כבר בפריוריטי)?

## מתי להסלים
- **ל-IT:** שירותים שעצרו (Priority app service, Priority Redis), בעיות IIS, תעודת SSL, הרשאות תיקיות ורישום ב-Windows. לצרף צילום שגיאה ושעת התקלה.
- **לשותף / למפתח:** תוכנית פרטית שמתנהגת שונה בוובי ובחלונות, נתיבי קבצים בקוד פרטי, בעיות SHELLEX/WINACTIV/EXECUTE. לצרף שם תוכנית, צעדים, והתוצאה בכל ממשק.
- **לתמיכה של פריוריטי:** לקוחות ענן שממשק הוובי שלהם לא עובד, או שאלות על התקנה מחדש של שרת האפליקציה (למשל אחרי שינוי REMOTEH5). לצרף גרסה, כתובת (בלי סיסמאות) וצילומי מסך.

## מקורות
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)
- [Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud)
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations)
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
