---
title: כניסה למערכת, סיסמאות ורישיונות: מדריך לפתרון תקלות
area: login-licence
language: he
category: Login & licence
interface: any
---

# כניסה למערכת, סיסמאות ורישיונות: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
המדריך מכסה פניות כמו "אני לא מצליח להיכנס", "הסיסמה פגה", "כתוב שאין לי רישיון" ו"הממשק שלנו הפסיק להתחבר". יש שלוש דרכים עיקריות להיכנס לפריוריטי. כניסה רגילה היא עם **שם משתמש וסיסמה** שמנוהלים בתוך פריוריטי. לקוחות ענן עוברים ל-**Priority Accounts**, כניסה עם חשבון Google או Microsoft וקוד באימייל. ממשקים (API ואפליקציות) משתמשים ב**שם משתמש API, ב-Personal Access Token (PAT) או ב-OIDC/OAuth2**. קודם בודקים באיזו דרך הלקוח משתמש, כי הפתרון שונה בכל אחת.

## מונחי מפתח
- **שינוי סיסמאות** (Assign Password): תוכנית שבה מנהל המערכת קובע סיסמה למשתמש חדש או למשתמש ששכח את סיסמתו. ([הקמת משתמשים והרשאות, הוראות הפעלה](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf))
- **שנוי סיסמה** (Change Password): תוכנית שבה המשתמש משנה את הסיסמה שלו, מהתפריט העליון **קובץ**. ([הוראות הפעלה בעברית](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf))
- **שכחתי סיסמה**: קישור במסך הכניסה שמתחיל תהליך איפוס סיסמה. דורש הגדרות דואר. ([הוראות הפעלה בעברית](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf))
- **קביעת מדיניות סיסמאות**: תוכנית שקובעת תוקף לסיסמה (בימים), אורך תווים מזערי, והאם נדרשת סיסמה מורכבת. ([הוראות הפעלה בעברית](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf))
- **הרשאות מערכת למשתמש** (User Permissions): מסך עם סימונים לכל משתמש, כמו **ללא בדיקת תוקף סיסמא** ו**משתמש פעיל**. הנתיב באנגלית: System Management > System Maintenance > Users > User Permissions. ([Setting Up the Dev Environment](https://prioritysoftware.github.io/sdk/Setting-Up), [הוראות הפעלה בעברית](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf))
- **Priority Accounts**: שיטת ההתחברות החדשה של פריוריטי ללקוחות ענן, עם חשבון Google או Microsoft קיים ועם אימות דו-שלבי באימייל. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf), [מסמך החידושים 25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf))
- **Priority Connect**: שירות הענן של פריוריטי שעליו מבוססים Priority Accounts ושירותים מקוונים כמו Priority Payments, Click2Sign, Click2Approve ופורטלים. ([Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf), [הוראות הפעלה בעברית](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_H.pdf))
- **PAT (Personal Access Token)**: אסימון לגישת API, שמוגדר במסך REST Interface Access Tokens. ([REST API: Authentication](https://prioritysoftware.github.io/restapi/authenticate))
- **OIDC (OpenID Connect)**: תקן ההתחברות החדש לאפליקציות חיצוניות. Basic authentication הוגדר כמיושן (deprecated). ([Migrating to OIDC Authentication](https://prioritysoftware.github.io/OIDC_Authentication_Migration))

## בעיות נפוצות

### 1. המשתמש שכח את הסיסמה או שהסיסמה "לא נכונה"
**תסמינים:** "הסיסמה שלי לא עובדת." "שכחתי סיסמה."
**סיבה סבירה:** סיסמה שגויה או שנשכחה, Caps Lock, או שיטת כניסה לא נכונה (ראו בעיה 4 על Priority Accounts).
**בדיקה ותיקון:**
1. שואלים אם המשתמש נכנס עם שם משתמש וסיסמה של פריוריטי, או עם Google/Microsoft (Priority Accounts).
2. בשם משתמש וסיסמה: המשתמש לוחץ על **שכחתי סיסמה** במסך הכניסה כדי להתחיל איפוס. זה דורש הגדרות דואר בפריוריטי. אם מייל האיפוס לא מגיע, בודקים את הגדרות הדואר (ראו מדריך הדואר).
3. אם אי אפשר לאפס לבד, מנהל המערכת מריץ את התוכנית **שינוי סיסמאות**, בוחר את המשתמש ומקליד סיסמה חדשה.
4. אחר כך המשתמש יכול לשנות את הסיסמה בעצמו בתוכנית **שנוי סיסמה** מהתפריט העליון **קובץ**.
**איך לוודא שזה תוקן:** המשתמש נכנס עם הסיסמה החדשה.
**מקורות:**
- [הקמת משתמשים והרשאות (בממשק הוובי), הוראות הפעלה](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 2. הסיסמה פגה, או שהמערכת מכריחה להחליף סיסמה
**תסמינים:** "פריוריטי מכריחה אותי להחליף סיסמה." "כתוב שהסיסמה פגה." "הסיסמה החדשה לא מתקבלת."
**סיבה סבירה:** אצל הלקוח מוגדרת מדיניות סיסמאות. התוכנית **קביעת מדיניות סיסמאות** קובעת תוקף לסיסמה בימים, אורך תווים מזערי, ואת הדגל **סיסמה מורכבת** (ספרות, אותיות קטנות וגדולות). מגרסה 24.0 אפשר לחייב גם לפחות 2 ספרות. כשיש מדיניות, בכניסה הראשונה המשתמש מתבקש לשנות סיסמה.
**בדיקה ותיקון:**
1. מסבירים שזו מדיניות אבטחה. הסיסמה החדשה חייבת לעמוד בכללים (אורך, מורכבות, ספרות).
2. אם הסיסמה החדשה נדחית, שואלים את מנהל המערכת מה המדיניות דורשת.
3. למשתמש שהסיסמה שלו לא אמורה לפוג (למשל משתמש טכני), מנהל המערכת מסמן **ללא בדיקת תוקף סיסמא** במסך **הרשאות מערכת למשתמש**. רק באישור הלקוח.
**איך לוודא שזה תוקן:** המשתמש מחליף סיסמה ונכנס.
**מקורות:**
- [הקמת משתמשים והרשאות (בממשק הוובי), הוראות הפעלה](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)
- [מסמך החידושים 24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 3. המשתמש לא מצליח להיכנס בכלל (משתמש לא פעיל או נעול)
**תסמינים:** הסיסמה נכונה ובכל זאת אין כניסה. לרוב עובד שחזר או משתמש ש"נסגר".
**סיבה סבירה:** המשתמש מוגדר כלא פעיל. משתמש לא פעיל לא יכול להיכנס לפריוריטי, גם אם הוא עדיין מקושר לקבוצת הרשאות.
**בדיקה ותיקון:**
1. פותחים את מסך **הרשאות מערכת למשתמש** ושולפים את המשתמש.
2. בלשונית **הרשאות**: לפי ההוראות בעברית צריך שהשדה **משתמש פעיל** יהיה מסומן. ההוראות באנגלית של אותה גרסה מתארות את זה הפוך, כשדה Inactive User שמסמנים כדי לחסום. בודקים איזה שדה מופיע בגרסה של הלקוח.
3. אם המשתמש צריך לחזור לפעילות, מנהל המערכת משנה את הסימון.
4. **לא מאומת — בדקו בסביבה שלכם:** האם פריוריטי נועלת משתמש אחרי כמה ניסיונות סיסמה שגויים, ואיך משחררים נעילה. לא מצאנו מקור ציבורי של פריוריטי שמתאר זאת.
**איך לוודא שזה תוקן:** המשתמש נכנס.
**מקורות:**
- [הקמת משתמשים והרשאות (בממשק הוובי), הוראות הפעלה](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 4. משתמש ענן לא מצליח להיכנס עם Priority Accounts (Google/Microsoft, קוד במייל)
**תסמינים:** "מבקשים ממני מייל וקוד." "כתוב שהמייל לא מזוהה." "לא קיבלתי מייל אימות."
**סיבה סבירה:** Priority Accounts (גרסה 25.1, ענן בלבד) מתחבר עם Gmail או Office 365. המשתמש מקליד את כתובת האימייל שמשויכת לחשבון המשתמש שלו ובוחר שיטת התחברות. השירות כולל אימות דו-שלבי באימייל. מגרסה 25.0 חובה להוסיף כתובת אימייל לעובד שמקושר לכל משתמש חדש שמוקם ידנית. אם האימייל בפריוריטי חסר או שונה מזה שהמשתמש מקליד, אי אפשר לזהות את המשתמש.
**בדיקה ותיקון:**
1. שואלים איזו כתובת המשתמש מקליד, והאם הוא בוחר Google או Microsoft.
2. מבקשים ממנהל המערכת לבדוק שבכרטיס העובד של המשתמש בפריוריטי רשומה אותה כתובת.
3. אם מייל האימות לא מגיע, מבקשים לבדוק דואר זבל וסינון דואר בארגון. זו בעיית IT.
4. המעבר ל-Priority Accounts נעשה מול פריוריטי. לקוחות שעוד לא עברו פונים לתמיכה של פריוריטי.
5. **לא מאומת — בדקו בסביבה שלכם:** היכן מנהל המערכת רואה ומעדכן את האימייל שמשמש לכניסה ב-Priority Accounts. ה-SOP מפנה להוראות "Working with Identity Management" ב-Xpert, שאינן ציבוריות.
**איך לוודא שזה תוקן:** המשתמש נכנס ומגיע לדף הבית של פריוריטי.
**מקורות:**
- [מסמך החידושים 25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf)

### 5. חברה חסרה, או ששירותי Priority Connect (תשלומים, Click2Sign, אישור במייל) הפסיקו לעבוד
**תסמינים:** לקוח עם התקנה מקומית: "Priority Payments הפסיק לעבוד." "Click2Approve לא נפתח." חברה לא יכולה להשתמש בשירותים מקוונים.
**סיבה סבירה:** בהתקנה מקומית, חברות שמשתמשות בשירותי Priority Connect חייבות להיות רשומות. לכל חברה צריך ערך בשדה **מזהה לגישה חיצונית**. הרצת התוכנית Reset Priority Connect Data בסביבת הייצור מנתקת את Priority Connect וגורמת לשירותים כמו Priority Payments להפסיק לעבוד.
**בדיקה ותיקון:**
1. פותחים את מסך **חברות** (מנהל המערכת > תחזוקת מערכת > טיפול בחברות > חברות).
2. בודקים שבכל חברה יש ערך בשדה **מזהה לגישה חיצונית**.
3. לחברה בלי ערך מפעילים את הפעולה **רישום חברה ל-Priority Connect**. לא מפעילים אותה בחברות שכבר יש להן מזהה, ואין צורך בחברות הדגמה/טסט.
4. אף פעם לא מריצים Reset Priority Connect Data בייצור. אם מישהו הריץ, מסלימים לתמיכה של פריוריטי.
5. לקוחות ענן: המזהה מגיע עם ההתקנה. אין למחוק או לשנות אותו.
6. **לא מאומת — בדקו בסביבה שלכם:** למה חברה לא מופיעה ברשימת החברות של משתמש. ייתכן שזה עניין של הרשאות לפי חברה (ראו מדריך ההרשאות).
**איך לוודא שזה תוקן:** השירות (למשל קישור תשלום או Click2Approve) עובד שוב בחברה.
**מקורות:**
- [התחברות ל-Priority Connect (Accounts), הוראות הפעלה בעברית](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_H.pdf)
- [Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)

### 6. הודעות רישיון: רישיון עומד לפוג, משתמשי אפליקציה, Mobile, WMS, טרנזקציות API
**תסמינים:** "קופצת הודעה שהרישיון עומד לפוג." "האפליקציה אומרת שהישות לא כלולה ברישיון." "קריאות API נדחות."
**סיבה סבירה ובדיקות:**
1. **רישיון עומד לפוג:** מגרסה 24.1 כל המשתמשים (לא רק tabula) מקבלים חיווי כשהרישיון עומד לפוג. מעבירים למנהל המערכת של הלקוח, שיפנה לקשרי לקוחות של פריוריטי.
2. **משתמשי אפליקציה:** מגרסה 24.0 מתבצעת השוואה בין מספר משתמשי האפליקציה ברישיון למספר המשתמשים שמסומנים בתיבה **רשיון אפליקציות בלבד** במסך **הרשאות מערכת למשתמש**. אם יש פער, מבקשים ממנהל המערכת לבדוק את הסימונים.
3. **Priority Mobile:** משתמש חדש מקבל Mobile רק אם Mobile כלול ברישיון והשדה Priority Mobile מסומן "כן".
4. **אפליקציית WMS:** מגרסה 25.1 ניסיון לגשת לישות שלא כלולה ברישיון מציג הודעת שגיאה ברורה עם שם הישות. זו מגבלת רישיון, לא באג.
5. **טרנזקציות API:** מגרסה 25.1 כל משתמשי ה-API חולקים מאגר טרנזקציות אחד לפי הרישיון.
6. לכל רכישה או שינוי ברישיון הלקוח פונה לקשרי לקוחות של פריוריטי.
7. **לא מאומת — בדקו בסביבה שלכם:** נוסח ההודעה כשמחוברים יותר מדי משתמשים בו-זמנית, והאם חיבור לא פעיל משחרר רישיון. לא מצאנו מקור ציבורי של פריוריטי שמתאר זאת.
**איך לוודא שזה תוקן:** ההודעה לא מופיעה אחרי תיקון הרישיון או הסימונים.
**מקורות:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [מסמך החידושים 24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [מסמך החידושים 25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [הקמת משתמשים והרשאות (בממשק הוובי), הוראות הפעלה](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)

### 7. ממשק או משתמש API לא מצליח להתחבר (REST API, ODBC, אפליקציה חיצונית)
**תסמינים:** "האתר שלנו או Power BI הפסיקו להתחבר לפריוריטי." "401 / unauthorized."
**סיבה סבירה:** אחת משיטות ההתחברות לא מוגדרת נכון:
- **Basic authentication:** משתמש בשדה API User Name במסך Personnel File, שנפרד משם המשתמש הרגיל. אי אפשר להשתמש בו כשגישת External ID מופעלת. פריוריטי מגדירה את השיטה הזו כמיושנת.
- **PAT:** מוגדר במסך REST Interface Access Tokens. נוסף בגרסה 19.1. מגרסה 25.1 גם ODBC תומך ב-PAT.
- **OIDC/OAuth2:** דורש אפליקציה חיצונית רשומה (Client ID, Redirect URI). מגרסה 26.0 מסך הרישום נמצא ב-System Management > System Maintenance > Users > Manage IDs Externally > External Applications. בגרסאות 24.1 עד 25.1 צריך תוסף מפריוריטי. ה-Redirect URI חייב להיות HTTPS ולהתאים בדיוק.
**בדיקה ותיקון:**
1. שואלים את המפתח של הלקוח באיזו שיטה הממשק משתמש.
2. Basic: בודקים את API User Name ב-Personnel File, והאם External ID הופעל לאחרונה.
3. PAT: בודקים שהאסימון עדיין קיים ב-REST Interface Access Tokens עבור המשתמש הנכון.
4. OIDC: בודקים את ה-Redirect URI ופרטי האפליקציה הרשומה. אסימוני גישה פגים (בדוגמה 3600 שניות), ולכן האפליקציה צריכה להתחבר מחדש או לרענן.
5. פריוריטי ממליצה לעבור ל-PAT אם יש חשש לא לעמוד בלוח הזמנים של OIDC.
**איך לוודא שזה תוקן:** קריאת הבדיקה של הממשק מצליחה.
**מקורות:**
- [REST API: Authentication](https://prioritysoftware.github.io/restapi/authenticate)
- [Migrating to OIDC Authentication](https://prioritysoftware.github.io/OIDC_Authentication_Migration)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 8. משתמשי ענן לא מצליחים להגיע לפריוריטי ממיקום חדש
**תסמינים:** הכניסה עובדת מהמשרד אבל לא מהבית או מסניף חדש.
**סיבה סבירה (אפשרית):** מגרסה 25.1 ה-Priority Management Console מאפשר ללקוחות ענן להגדיר כתובות IP מורשות. **לא מאומת — בדקו בסביבה שלכם:** האם הלקוח משתמש ברשימת IP מורשות, ומה המשתמש רואה כשהוא חסום.
**בדיקה ותיקון:**
1. שואלים אם הלקוח הגדיר כתובות IP מורשות ב-Priority Management Console.
2. אם כן, מנהל המערכת של הלקוח מוסיף את כתובת ה-IP הציבורית של המיקום החדש, או שהמשתמש מתחבר דרך ה-VPN של החברה. זו החלטת IT.
**מקורות:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [מסמך החידושים 25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 9. החיבור נסגר או "פג זמן"
**תסמינים:** המשתמש מנותק אחרי זמן מה, או שתוכנית ארוכה נעצרת.
**מה ידוע:** מגרסה 24.1 קבוע המערכת **TIMEOUTPROC** מגביל כמה זמן תוכנית יכולה לרוץ. זה נוגע לתוכניות, לא לחיבור המשתמש.
**לא מאומת — בדקו בסביבה שלכם:** זמן הניתוק בחוסר פעילות למשתמשי וובי או חלונות, והיכן מגדירים אותו. לא מצאנו מקור ציבורי של פריוריטי שמתאר זאת.
**מקורות:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

## מה לשאול את הלקוח
- איך המשתמש נכנס: שם משתמש וסיסמה של פריוריטי, Google/Microsoft (Priority Accounts) או SSO? וובי, חלונות או אפליקציה?
- נוסח השגיאה המדויק וצילום של מסך הכניסה.
- משתמש אחד או כולם? משתמש חדש או משתמש שעבד בעבר?
- מתי זה עבד בפעם האחרונה? מה השתנה (מדיניות סיסמאות, שדרוג, מעבר ל-Priority Accounts, IP או מיקום חדש)?
- ענן או התקנה מקומית? איזו גרסת פריוריטי?
- בממשקים: איזו מערכת מתחברת, באיזו שיטת התחברות, ומה שגיאת ה-HTTP המדויקת.
- בהודעות רישיון: ההודעה המלאה ובאיזה מודול (Mobile, WMS, API).

## מתי להסלים
- **למנהל המערכת של הלקוח:** איפוס סיסמאות, משתמשים לא פעילים, מדיניות סיסמאות וסימונים במסך הרשאות מערכת למשתמש. התמיכה לא משנה אותם בלי אישור.
- **ל-IT:** מיילי איפוס או אימות שלא מגיעים (סינון דואר), VPN או רשימת IP מורשות, בעיות רשת.
- **לשותף או למפתח של הלקוח:** ממשקי API, PAT ו-OIDC. מצרפים את השיטה ואת השגיאה.
- **לתמיכה או לקשרי לקוחות של פריוריטי:** מספר רישיונות או תוקף רישיון, מעבר ל-Priority Accounts, ניתוק Priority Connect בייצור. מצרפים צילומי מסך, גרסה ושם החברה.

## מקורות
- [הקמת משתמשים והרשאות (בממשק הוובי), הוראות הפעלה של Priority, באתר השותף אשבל](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)
- [Setting Up Users and Privileges SOP (Web Interface), Priority Software, hosted by partner Eshbel](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)
- [Setting Up the Dev Environment (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Setting-Up)
- [Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf)
- [התחברות ל-Priority Connect (Accounts), הוראות הפעלה בעברית](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_H.pdf)
- [REST API: Authentication](https://prioritysoftware.github.io/restapi/authenticate)
- [Migrating to OIDC Authentication](https://prioritysoftware.github.io/OIDC_Authentication_Migration)
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [מסמך החידושים 24.0 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [מסמך החידושים 25.1 בעברית](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
