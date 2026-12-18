---
title: שדרוגי גרסה: מדריך לפתרון תקלות
area: upgrades
language: he
category: Upgrades
interface: any
---

# שדרוגי גרסה: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
פריוריטי משחררת גרסאות ממוספרות כמו 22.0, 22.1, 23.0, 23.1, 24.0, 24.1, 25.0 ו-25.1. כל גרסה מוסיפה יכולות ולפעמים **משנה איך דברים קיימים מתנהגים**. אחרי שדרוג לקוחות אומרים הרבה פעמים "זה עבד לפני השדרוג". הסיבה היא בדרך כלל אחת משלוש: שינוי התנהגות מתועד, פיתוח פרטי שמסתמך על משהו שהשתנה או הוסר, או הגדרה שצריך להגדיר מחדש. פריוריטי מפרסמת תיעוד שינויים (Release Notes) לכל גרסה, ובחלק מהגרסאות יש פרק "הערות חשובות הנוגעות לשדרוג". הצעד הראשון הוא לקרוא את תיעוד השינויים של כל גרסה בין הישנה לחדשה.

## מונחי מפתח
- **מספר גרסה (למשל 24.1)**: גרסת פריוריטי. תיעוד שינויים לגרסאות 22.0 עד 25.1 קיים ב-CDN של פריוריטי. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf), [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
- **סימון "משנה התנהגות"**: בתיעוד השינויים מסומנים באייקון מיוחד "חידושים שמשנים את התנהגות המערכת שהייתה עד כה ומוחלים מיידית עם השדרוג". את אלה בודקים קודם. ([Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf))
- **גרסת BIN (BIN95)**: גרסת קובצי התוכנה, שאפשר לעדכן בנפרד, למשל "22.1.21". ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)) חלק מהיכולות דורשות BIN מתאריך מסוים; למשל GetMetadataFor בהתקנה מקומית דורש BIN שיצא ב-29 ביוני 2025 או אחריו. ([Requesting Data](https://prioritysoftware.github.io/restapi/request/))
- **פיתוח פרטי (customization)**: שינויים שנעשו ללקוח מסוים על ידי שותף או מפתח, נארזים כ-**version revisions** במסך Version Revisions (System Management → Revisions) ומותקנים עם Install Upgrade. ([Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations))
- **ישויות שהוסרו**: מסכים, דוחות, מסכי בן ופעולות שפריוריטי הסירה או החליפה בגרסה מסוימת. ([Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities))
- **Add-on (מ-Xpert)**: חלק מהעדכונים (למשל לרשויות המס) מגיעים ללקוחות ענן באופן שוטף, ואילו לקוחות On-prem מקבלים אותם בשדרוג הגרסה ובהורדת קובץ Add-on מ-Xpert. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf), [בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf))

## בעיות נפוצות

### 1. "זה עבד לפני השדרוג" (גישה כללית)
**תסמינים:** משהו מתנהג אחרת מיד אחרי שדרוג.
**סיבה סבירה:** שינוי התנהגות מתועד, ישות שהוסרה, או פיתוח פרטי שכבר לא מתאים.
**בדיקה ותיקון:**
1. לקבל את מספר הגרסה הישנה והחדשה. ב-API, `GetPriorityVersion()` מחזיר את הגרסה ([Requesting Data](https://prioritysoftware.github.io/restapi/request/)). **לא מאומת — בדקו בסביבה שלכם:** איפה הגרסה מוצגת בממשק המשתמש (למשל בחלון About/עזרה).
2. לפתוח את תיעוד השינויים של כל גרסה בדרך (תבנית: `https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf` לעברית, `_E` לאנגלית). לחפש קודם פריטים עם סימון "משנה התנהגות" ואת פרק "הערות חשובות הנוגעות לשדרוג".
3. לבדוק אם המסך או הדוח הם סטנדרטיים או פרטיים (פיתוח). אם פרטיים, זה עובר למפתח.
4. לחפש את שם המסך או הדוח ברשימת [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities).
**איך לוודא שזה תוקן:** הלקוח מסכים שההתנהגות החדשה צפויה, או שהתיקון של המפתח מחזיר את התוצאה הנדרשת.
**מקורות:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities)

### 2. מסך, דוח או מסך בן נעלמו
**תסמינים:** "הפריט בתפריט נעלם", או "מסך הבן שהשתמשתי בו לא קיים".
**סיבה סבירה:** פריוריטי מסירה ישויות שכבר לא בשימוש או שהוחלפו. דוגמאות: 22.0 הסירה את SERNFILE (History of Components); 22.1 הסירה ישויות של רשימות אישור כמו PORDUSERCODES (Approval Lists for Purch Order); 23.1 הסירה את MANUFPACKS (Manufactured Packages Details). חלק מהפריטים הוסרו רק מהתפריטים (למשל WMSCONTROL בגרסה 23.0).
**בדיקה ותיקון:**
1. לחפש את השם בדף [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities).
2. לבדוק בתיעוד השינויים של אותה גרסה מה היכולת המחליפה.
3. לשים לב גם לשינויים מתוכננים: בגרסה 23.1 נכתב שמסכי הבן Attachments, History of Statuses ו-History of Changes עדיין זמינים, אבל "Gradually, we do plan to take out the subforms" לטובת הכפתורים החדשים Attachments ו-History.
**איך לוודא שזה תוקן:** הלקוח עובד עם המסך המחליף.
**מקורות:**
- [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities)
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)

### 3. דוח או תוכנית פרטיים מציגים נתונים ישנים או חסרים (היסטוריית סטטוסים)
**תסמינים:** אחרי שדרוג ל-24.0 דוח פרטי על היסטוריית סטטוסים של מסמכים ריק או מפסיק להתעדכן.
**סיבה סבירה:** החל מגרסה 24.0 פריוריטי מפסיקה לעדכן את הטבלאות הישנות DOCSTATUSLOG ו-IVSTATUSLOG וממשיכה לעדכן רק את TODOLIST. בתיעוד נכתב: "אם קיימים פיתוחים פרטיים המערבים טבלאות אלה, יש להתאים אותם לפני השדרוג". בנוסף, בגרסה 24.0 השתנו הקודים בשדה קוד תעודה במסך מסמכי מעקב אספקות > פירוט מסמך מעקב (משמש לאפליקציית POD).
**בדיקה ותיקון:**
1. לוודא שהדוח / התוכנית פרטיים.
2. להעביר למפתח עם קישור לפרק "הערות חשובות הנוגעות לשדרוג לגרסה 24.0".
**איך לוודא שזה תוקן:** הדוח הפרטי מציג שוב סטטוסים עדכניים.
**מקורות:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)

### 4. ברירות מחדל להדפסה הפסיקו לעבוד אחרי 24.0
**תסמינים:** תעודות מלאי או תעודות כספיות מודפסות בשפה או בפורמט ברירת מחדל שגויים אחרי השדרוג.
**סיבה סבירה:** החל מגרסה 24.0, במסך הגדרות הדפסת ברירת מחדל אפשר להגדיר ברירות מחדל לפי שפה רק עבור הצעות מחיר, הזמנות לקוח והזמנות רכש.
**בדיקה ותיקון:**
1. להגדיר מחדש את ברירות המחדל במסכים הגדרות לתעודות כספיות וסוגי תעודות מלאי, לפי סוג המסמך.
**איך לוודא שזה תוקן:** המסמך מודפס עם ברירת המחדל הצפויה.
**מקורות:**
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 5. הודעות על משתמשי אפליקציה / רישיון אחרי שדרוג ל-24.0
**תסמינים:** אזהרות רישיון על משתמשי אפליקציה אחרי השדרוג.
**סיבה סבירה:** החל מגרסה 24.0 מתבצעת השוואה בין מספר משתמשי האפליקציה ברישיון למספר המשתמשים המסומנים בתיבה רשיון אפליקציות בלבד במסך הרשאות מערכת למשתמש. התיעוד מפנה למסמך שדרוג הגרסה.
**בדיקה ותיקון:**
1. לבקש ממנהל המערכת לבדוק את התיבה רשיון אפליקציות בלבד במסך הרשאות מערכת למשתמש.
2. **לא מאומת — בדקו בסביבה שלכם:** נוסח ההודעה המדויק. מסמך שדרוג הגרסה לא נמצא באופן ציבורי.
**איך לוודא שזה תוקן:** אין אזהרת רישיון בכניסה.
**מקורות:**
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 6. אינטגרציות מתנהגות אחרת אחרי השדרוג
**תסמינים:** אינטגרציית API מחזירה פחות שורות, צורכת טרנזקציות מהר יותר, או מקבלת שגיאות חדשות אחרי שדרוג.
**סיבה סבירה:** שינויי API מתועדים, למשל:
- 25.1: טרנזקציות API נספרות במאגר משותף לכל המשתמשים (קודם בנפרד לכל משתמש). ([Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf))
- 25.1: קבוע חדש MAXAPILINES קובע כמה רשומות מוחזרות, בנפרד מ-MAXFORMLINES. ([REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/))
- 22.1: משתמשים לא יכולים לעדכן שדות שאין להם הרשאה לראות / לכתוב. ([REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/))
- 21.0: צרופות מוחזרות כנתונים במקום קישורים לקבצים בשרת. ([REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/))
- מסכים שהוסרו בגרסה מחזירים "לא נמצא". ([Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/))
**בדיקה ותיקון:**
1. לרשום את הגרסה הישנה והחדשה ולשלוח למיישם את דף ה-REST API Release Notes.
2. לקודי סטטוס ראו את המדריך REST API & OData.
**איך לוודא שזה תוקן:** האינטגרציה רצה בלי שגיאות.
**מקורות:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)

### 7. כפתורים או תוכניות פרטיים הפסיקו לפתוח קבצים או אתרים
**תסמינים:** אחרי שדרוג, פעולה פרטית שפתחה אתר או קובץ לא עושה כלום.
**סיבה סבירה:** SHELLEX רץ עכשיו רק על קבצים בתוך תיקיות פריוריטי ולא פותח יותר כתובות URL בדפדפן, בעקבות מגבלות אבטחה של גרסה 24.1.
**בדיקה ותיקון:**
1. להעביר למפתח עם קישור ל-SDK Release Notes.
**איך לוודא שזה תוקן:** הפתרון החלופי של המפתח עובד.
**מקורות:**
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)

### 8. תוכניות או דוחות נעצרים עכשיו בגלל מגבלת זמן
**תסמינים:** תוכנית או דוח ארוכים נעצרים אחרי זמן מסוים עם הודעת מערכת, כשבעבר רצו עד הסוף.
**סיבה סבירה:** גרסה 24.1 הוסיפה את קבוע המערכת TIMEOUTPROC להגבלת זמן ריצה של תוכנית; גרסה 25.1 הוסיפה את MAXREPTIME לשליטה בזמן ריצת דוחות. דוחות שעוברים את המגבלה נעצרים אוטומטית והמשתמש מקבל הודעה.
**בדיקה ותיקון:**
1. לבקש ממנהל המערכת לבדוק את TIMEOUTPROC ואת MAXREPTIME.
2. לצמצם את הקלט של הדוח (תאריכים, טווחים) או לבקש מהמפתח לשפר ביצועים. גרסה 25.1 הוסיפה גם את הקבוע HEAVYQUERY ואת המסך Queries in Process לאיתור שאילתות איטיות.
**איך לוודא שזה תוקן:** הדוח מסתיים בתוך המגבלה.
**מקורות:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. התקנת פיתוחים פרטיים אחרי השדרוג נכשלת
**תסמינים:** קובץ השדרוג של המפתח לא מותקן, או מותקן עם שגיאות.
**סיבה סבירה:** סדר שלבי הגרסה (עמודה חדשה חייבת להיווצר לפני שמשתמשים בה), הכנת אותו שדרוג פעמיים, או משתמשים שעדיין מחוברים כשמותקנים שינויי טבלאות (DBI).
**בדיקה ותיקון:**
1. ההתקנה נעשית דרך System Management > Revisions > Install Upgrade. בממשק החלונות פותחים קודם את פריוריטי כמנהל (Run as administrator).
2. אם הגרסה כוללת שינויי DBI (טבלאות), כל המשתמשים חייבים לצאת קודם.
3. כשלונות מעבירים למפתח עם שם קובץ ה-shell (NN.sh) והשגיאה.
**איך לוודא שזה תוקן:** הגרסה מותקנת והמסכים הפרטיים עובדים.
**מקורות:**
- [Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations)

### 10. כתובות מייל ארוכות או אורך שדות בקוד פרטי
**תסמינים:** אחרי 24.1 כתובות מייל ארוכות נחתכות, או שתוכנית פרטית נכשלת עליהן.
**סיבה סבירה:** בגרסה 24.1 נוספה תמיכה בכתובות מייל עד 68 תווים, ובתיעוד נכתב שחשוב לבדוק פיתוחים פרטיים בנושא.
**בדיקה ותיקון:**
1. להעביר למפתח לבדיקת קוד פרטי שמשתמש בשדות מייל.
**איך לוודא שזה תוקן:** כתובות ארוכות נשמרות ומשמשות כראוי.
**מקורות:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

## מה לשאול את הלקוח
- גרסה ישנה וגרסה חדשה (וגרסת BIN בהתקנה מקומית).
- ענן או התקנה מקומית? (את לקוחות הענן משדרגת פריוריטי; בתיעוד 24.0 נכתב שייצרו קשר עם לקוחות ענן ב-22.1/23.0 לקראת השדרוג, עם הפניה למסמך מדיניות שדרוג גרסה.)
- מה בדיוק עבד קודם: שם המסך / הדוח / התוכנית, והאם הוא סטנדרטי או פרטי?
- נוסח השגיאה המדויק, או צילום מסך של התוצאה הישנה מול החדשה.
- מי ביצע את השדרוג (פריוריטי, שותף, צוות פנימי) ומתי?
- האם הפיתוחים הפרטיים של הלקוח הותקנו מחדש ונבדקו אחרי השדרוג?

## מתי להסלים
- **לשותף / למפתח:** כל מה שקשור לפיתוחים פרטיים, ישויות שהוסרו ומשמשות בקוד פרטי, SHELLEX, DOCSTATUSLOG/IVSTATUSLOG, כשלונות בהתקנת פיתוחים. לצרף גרסאות, שמות ישויות והפניות לתיעוד השינויים.
- **לתמיכה של פריוריטי:** מסכים סטנדרטיים שמתנהגים אחרת בלי הסבר בתיעוד השינויים, בעיות השוואת רישיונות אחרי 24.0, תזמון שדרוג בענן. לצרף גרסאות, צילומי מסך וצעדים.
- **למנהל המערכת של הלקוח:** קבועים (TIMEOUTPROC, MAXREPTIME, MAXAPILINES), ברירות מחדל להדפסה, סימוני רישיון למשתמשים.

## מקורות
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)
- [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities)
- [Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations)
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)
