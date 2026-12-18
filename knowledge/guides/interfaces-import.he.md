---
title: ממשקים וטעינת נתונים: מדריך לפתרון תקלות
area: interfaces-import
language: he
category: Interfaces & import
interface: any
---

# ממשקים וטעינת נתונים: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
Priority יודעת להכניס נתונים מקבצים ולהוציא נתונים לקבצים בעזרת "ממשקים". הסוג הנפוץ ביותר הוא **ממשק טעינה למסך** (Form Load, נקרא גם ממשק EDI). הוא מכניס רשומות למסך רגיל של Priority, למשל הזמנות לקוח, כאילו אדם הקליד אותן. לכן כל הבדיקות הרגילות רצות, ושורה לא תקינה נדחית עם הודעת שגיאה. כלי נוסף, **טעינת טבלה** (Table Load), קורא קובץ טקסט מופרד בטאבים לטבלת ביניים זמנית. לרוב ממשק טעינה למסך מעביר משם את הנתונים למסך האמיתי. רוב התקלות נובעות מארבעה דברים: הקובץ לא במקום הנכון, הקובץ בפורמט לא נכון, הנתונים מפרים כלל עסקי, או שאף אחד לא הסתכל בדו"ח השגיאות.

## מונחי מפתח
- **ממשק טעינה למסך (התוכנית INTERFACE)**: מיפוי בין מסך ב-Priority לבין קובץ או טבלת טעינה. משמש גם לייבוא רשומות וגם לייצוא. מוגדר במסך *Form Load Designer* תחת *System Management > Database Interface > Form Load (EDI)*.
- **Load Data**: התוכנית בתפריט *Form Load (EDI)* שמריצה ממשק טעינה. בוחרים **Load** (ייבוא), **Reload** (ניסיון חוזר) או **Upload** (ייצוא).
- **הדו"ח Load Errors (INTERFACEERR)**: דו"ח שגיאות הטעינה. כל משתמש רואה רק את ההודעות של הטעינה שלו.
- **טעינת טבלה (DBLOAD)**: קוראת קובץ טקסט מופרד בטאבים לטבלת ביניים. מוגדרת במסך *Characteristics for Download* תחת *System Management > Database Interface > Table Load (Interfaces)*, ומורצת עם התוכנית *Download a File* באותו תפריט.
- **הדו"ח Download Messages (DBLOADERRS)**: דו"ח השגיאות של טעינת טבלה.
- **הדגל LOADED**: עמודה בטבלת הטעינה שמראה אם השורה נטענה בהצלחה ("Y").
- **התיקייה system/load**: תיקיית ברירת המחדל בשרת שבה Priority מחפשת קבצי טעינה.
- **EXL2TXT**: כלי שממיר קובץ Excel ‏(.xlsx) לקובץ טקסט מופרד בטאבים כדי שטעינת טבלה תוכל לקרוא אותו.
- **ממשק דינמי**: מגרסה 21.0 אפשר לטעון או לייצא נתונים בלי להגדיר ממשק מראש, רק עם שם המסך והקובץ (XML או JSON).

## בעיות נפוצות

### 1. "הטעינה רצה, אבל חלק מהשורות (או כולן) חסרות"
**תסמינים:** הלקוח הריץ ייבוא. חלק מהרשומות הופיעו, אחרות לא. או ששום דבר לא הופיע, ואולי לא הייתה הודעה ברורה.
**סיבה סבירה:** ממשק טעינה מתנהג כמו משתמש שמקליד, ולכן הבדיקות הרגילות של המסך רצות על כל שורה. אם בדיקה נכשלת, השורה נכשלת. השגיאות לא קופצות על המסך, אלא נשמרות בדו"ח **Load Errors**. בנוסף, אם האפשרות *Do Not Skip Lines* ריקה, הטעינה של אותו סוג רשומה נעצרת בשגיאה הראשונה. כך שורה אחת גרועה יכולה לעצור את כל השורות שאחריה.
**בדיקה ותיקון:**
1. בקשו מהלקוח לפתוח את הדו"ח **Load Errors** ‏(INTERFACEERR). לרוב הוא מקושר לאותו תפריט של הטעינה. מי שהריץ את הטעינה צריך לפתוח אותו, כי כל משתמש רואה רק את ההודעות שלו.
2. קראו את ההודעה לכל שורה שנכשלה. דוגמה מה-SDK: שורת פריט נכשלה כי מספר הפריט לא נמצא בקטלוג הפריטים.
3. תקנו את הסיבה ב-Priority (למשל פתחו את הפריט החסר) או תקנו את הנתונים בטבלת הטעינה או בקובץ.
4. הריצו שוב את **Load Data** ובחרו **Reload**. ‏Reload מעבד רק שורות שהעמודה LOADED שלהן אינה "Y", כך ששורות שכבר נטענו לא ייווצרו פעמיים.
5. אם שגיאה אחת לא אמורה לעצור את שאר השורות, בקשו ממי שבנה את הממשק לבדוק את האפשרות *Do Not Skip Lines* במסך *Form Load Designer*.
**איך לוודא שזה תוקן:** אחרי Reload הדו"ח Load Errors ריק (או מציג רק אזהרות צפויות), והרשומות החסרות מופיעות במסך היעד.
**מקורות:**
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), section "Dealing With Errors and Reloading"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 2. "אזהרות עוצרות את הייבוא" או "הטעינה מתעלמת מכללים שהיא אמורה להפעיל"
**תסמינים:** שורות נכשלות על משהו שהוא רק אזהרה כשמשתמש מקליד ידנית. או להפך: כלל עסקי או כלל BPM שחוסם משתמשים לא חוסם את הטעינה.
**סיבה סבירה:** שתי הגדרות טעינה גורמות לזה. אם *Ignore Warnings* ריק, אזהרות נחשבות לשגיאות. בנוסף, כשהטעינה מורצת מקוד, כללי Business Rules Generator ו-BPM נעקפים אלא אם משתמשים באפשרות `-enforcebpm`.
**בדיקה ותיקון:**
1. במסך *Form Load Designer* בדקו את האפשרות *Ignore Warnings* של הממשק.
2. אם הטעינה מורצת מפרוצדורה, שאלו את המפתח באילו אפשרויות היא משתמשת: `-w` מתעלם מאזהרות, `-W` מציג אזהרות בדו"ח Load Errors גם כשמתעלמים מהן, ו-`-enforcebpm` מפעיל כללים עסקיים ו-BPM.
3. שינוי ההגדרות האלה הוא שינוי פיתוח. העבירו למפתח או לשותף, וצרפו את פלט Load Errors.
**איך לוודא שזה תוקן:** הריצו קובץ בדיקה קטן. אזהרות וכללים מתנהגים כפי שהלקוח מצפה.
**מקורות:**
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)

### 3. "הטעינה לא מוצאת את הקובץ שלי"
**תסמינים:** הטעינה מסתיימת מיד ושום דבר לא נטען. או שהיא טוענת קובץ ישן במקום החדש.
**סיבה סבירה:** אם לא צוין קובץ, התוכנית מחפשת בתיקייה **system/load**. אם הדגל *Sub-directory?* מסומן (ברירת המחדל לטעינות מקובץ מאז גרסה 19), היא מחפשת בתת-התיקייה של החברה הנוכחית בתוך system/load. אם בשם הקובץ כתוב נתיב, הדגל לא משפיע. בטעינת טבלה, שם הקובץ חייב להתאים לשם הטעינה במסך *Characteristics for Download*.
**בדיקה ותיקון:**
1. ברו מאיזו חברה הלקוח הריץ את הטעינה. כש-*Sub-directory?* מסומן, הקובץ חייב להיות בתיקייה של אותה חברה תחת system/load.
2. במסך *Form Load Designer* (או *Characteristics for Download* לטעינת טבלה) בדקו את *File Name* ואת הדגל *Sub-directory?*.
3. ודאו שהשם תואם בדיוק. בטעינת טבלה השם יכול להיות עד 20 תווים: רק אותיות, ספרות וקו תחתון, ומתחיל באות.
4. אם הלקוח בענן של Priority ואין לו גישה לתיקיית השרת: **לא מאומת — בדקו בסביבה שלכם:** איך מעלים קבצים לתיקיית הטעינה בענן. שאלו את השותף או את התמיכה של Priority.
**איך לוודא שזה תוקן:** הטעינה רצה והדו"ח Load Errors או Download Messages מציג תוצאות אמיתיות לפי שורות.
**מקורות:**
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)

### 4. "טענתי קובץ Excel וזה לא עבד"
**תסמינים:** הלקוח שמר נתונים ב-Excel וניסה לטעון. שום דבר לא נטען, הנתונים משובשים, או שנטען רק חלק מהחוברת.
**סיבה סבירה:** טעינת טבלה צריכה **קובץ טקסט מופרד בטאבים**, לא קובץ Excel. ממשק טעינה למסך קורא קבצים ברוחב קבוע, מופרדים בטאבים (TSV), ‏XML או JSON. צריך להמיר קודם את ה-Excel, למשל עם EXL2TXT, שממיר **רק את הגיליון הראשון**. קובץ CSV (פסיקים) אינו קובץ TSV. ה-SDK מציע מסנן שהופך פסיקים לטאבים, אבל זה נשבר אם בנתונים עצמם יש טאבים.
**בדיקה ותיקון:**
1. שאלו בדיוק איזה קובץ שימש: ‎.xlsx, ‏.csv או ‎.txt, וכמה גיליונות יש בו.
2. אם זה Excel: ודאו שהנתונים בגיליון **הראשון**, או שמרו כקובץ טקסט מופרד בטאבים.
3. אם זה CSV: בדקו אם הממשק מצפה לטאבים. אם כן, שמרו כקובץ טקסט מופרד בטאבים.
4. ודאו שסדר העמודות תואם למה שהממשק מצפה. בקובץ TSV, ‏Priority ממפה כל שדה לפי מספר העמודה.
5. שימו לב: מגרסה 21.0 ממשקים "דינמיים" טוענים קובץ רק לפי שם המסך והקובץ, אבל הם תומכים בקבצי JSON ו-XML, לא Excel.
**איך לוודא שזה תוקן:** קובץ בדיקה קטן נטען והערכים מופיעים בשדות הנכונים.
**מקורות:**
- [Priority Release Notes v21.0 (PDF, hosted copy on a partner site)](https://www.eshbelsaas.co.il/eshbel/primail/library/Release_Notes_v21_0_E.pdf)
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Priority SDK (PDF), section "Converting an Excel File to a Tab-delimited Text File for DBLOAD"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 5. עברית או טקסט אחר נטען כג'יבריש
**תסמינים:** שמות או תיאורים מופיעים כ-"????" או כתווים מוזרים אחרי ייבוא. או שקובץ מיוצא נראה לא תקין בתוכנה אחרת.
**סיבה סבירה:** כלי הממשקים של Priority קוראים קבצי **ASCII** או **Unicode ‏(UTF-16)** ומזהים לבד באיזה מהם מדובר. קובץ שנשמר בקידוד אחר (למשל UTF-8) עלול לא להיקרא כמצופה. **לא מאומת — בדקו בסביבה שלכם:** האם הגרסה שלכם מקבלת קלט UTF-8. בייצוא, לפי ה-PDF של ה-SDK ברירת המחדל היא Unicode ‏(UTF-16), אבל דף Table Loads אומר ASCII. אפשרויות הייצוא כוללות `-o` ‏(ASCII), ‏`-ou` ‏(UTF-16) ו-`-ou8` ‏(UTF-8).
**בדיקה ותיקון:**
1. שאלו איך הקובץ נוצר ונשמר. ב-Excel או ב-Notepad נסו לשמור כ-"Unicode Text" / ‏UTF-16 וטענו קובץ בדיקה קטן.
2. בייצוא, שאלו את המפתח באיזה קידוד הטעינה משתמשת ומה המערכת המקבלת מצפה לקבל.
**איך לוודא שזה תוקן:** העברית מופיעה נכון במסך היעד אחרי טעינת בדיקה.
**מקורות:**
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), section "Load Data from a File or Export Data to a File"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 6. תאריכים או מספרים נטענים לא נכון (יום וחודש מתחלפים, נקודה עשרונית זזה)
**תסמינים:** ‏03/04 הופך ל-3 באפריל במקום 4 במרץ. מחירים גדולים או קטנים פי 100. או ששורות נכשלות עם שגיאת סוג נתון.
**סיבה סבירה:** בקבצים ברוחב קבוע וב-TSV אפשר להגדיר ספרות אחרי הנקודה בשדה *Digits After Decimal*. אם בקובץ אין נקודה עשרונית וההגדרה שגויה, המספרים זזים. בייצוא ובתגיות XML/JSON אפשר להגדיר *Date Format* (למשל MMDDYY או MM/DD/YY). ‏Priority מציגה תאריכים בסגנון אמריקאי (MM/DD/YY) או אירופי (DD/MM/YY) לפי השפה שבשימוש. האפשרות `-v` בודקת את מבנה הקובץ ועוצרת את הטעינה אם סוגי הערכים לא תואמים.
**בדיקה ותיקון:**
1. השוו שורה בעייתית אחת בקובץ למה שמופיע ב-Priority.
2. בקשו מהמפתח לבדוק את *Digits After Decimal* ואת *Date Format* בהגדרת הממשק.
3. **לא מאומת — בדקו בסביבה שלכם:** איזה פורמט תאריך ממשק הייבוא שלכם מצפה לקבל בקבצים נכנסים. התאימו את הקובץ אליו (למשל תמיד אותו סדר יום/חודש).
**איך לוודא שזה תוקן:** שורת בדיקה עם יום גדול מ-12 (למשל ה-25) נטענת עם התאריך הנכון, ומחיר בדיקה נטען עם הספרות העשרוניות הנכונות.
**מקורות:**
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), sections "Load Data from a File" and "Date Displays"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 7. הטעינה נכשלת על מסמכים של משתמש שעזב
**תסמינים:** ממשק שמעדכן מסמכים קיימים נכשל רק בחלק מהרשומות. הרשומות האלה שייכות למשתמש שכבר לא פעיל.
**סיבה סבירה:** ממשקים מחזירים שגיאה כשהם מעדכנים מסמכים שמשויכים למשתמשים לא פעילים.
**בדיקה ותיקון:**
1. בדקו למי משויכים המסמכים שנכשלו.
2. בקשו ממנהל המערכת לשייך את המסמכים למשתמש פעיל בעזרת כלי המערכת הרגילים, ואז הריצו Reload.
**איך לוודא שזה תוקן:** ‏Reload מצליח עבור השורות האלה.
**מקורות:**
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)

### 8. שגיאות בטעינת טבלה: "טבלת הביניים ריקה" או "השגיאות הקודמות נעלמו"
**תסמינים:** טעינת טבלה רצה, אבל טבלת הביניים ריקה או חלקית. דו"ח השגיאות לא מראה שום דבר מועיל.
**סיבה סבירה:** ההודעות של טעינת טבלה נמצאות בדו"ח **Download Messages** ‏(DBLOADERRS), לא ב-Load Errors. ההודעות מההרצה הקודמת נמחקות בכל הרצה (אלא אם משתמשים באפשרות `-N`). אפשר לכתוב שורות שנכשלו לקובץ נפרד עם האפשרות `-E`.
**בדיקה ותיקון:**
1. פתחו את Download Messages **מיד** אחרי הטעינה, לפני שמישהו מריץ אותה שוב.
2. בטעינה אוטומטית, ודאו שבקובץ יש את כל עמודות המפתח הייחודי של טבלת היעד, עם שמות זהים.
3. תקנו והריצו שוב את *Download a File* מהתפריט *Table Load (Interfaces)*.
**איך לוודא שזה תוקן:** ‏Download Messages נקי, ובטבלת הביניים מספר השורות הצפוי.
**מקורות:**
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)

### 9. ייבוא מתוזמן הפסיק לרוץ
**תסמינים:** ייבוא אוטומטי שרץ כל לילה הפסיק. נתונים חדשים לא מגיעים.
**סיבה סבירה:** טעינות אוטומטיות מורצות בדרך כלל על ידי Tabula Task Scheduler ‏(TTS). ראו את מדריך הפרוצדורות לבדיקות TTS. שגיאות מטעינה שהורצה ב-TTS לא נראות לאף אחד, אלא אם פרוצדורה שולחת את דו"ח השגיאות במייל.
**בדיקה ותיקון:**
1. בדקו את המשימה במסך *Define TTS Tasks* ‏(*System Management > System Maintenance > Tabula Task Scheduler*): האם היא Active, והאם החברה נכונה?
2. הריצו את Load Data ידנית פעם אחת וקראו את הדו"ח Load Errors.
**איך לוודא שזה תוקן:** ההרצה המתוזמנת הבאה טוענת נתונים חדשים.
**מקורות:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)
- [Priority SDK (PDF), section "Running a Report and Sending it by E-mail"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

## מה לשאול את הלקוח
- איזה ממשק או פריט תפריט הרצתם (הכותרת כפי שהיא מופיעה בתפריט)? האם זה היה Load, ‏Reload או Upload?
- באיזו חברה הייתם מחוברים כשהרצתם?
- באיזה קובץ השתמשתם (‎.xlsx, ‏.csv, ‏.txt, ‏.xml, ‏.json)? כמה גיליונות? אפשר לשלוח דוגמה קטנה עם 2-3 שורות (בלי מידע רגיש)?
- כמה שורות היו בקובץ וכמה הגיעו ל-Priority?
- פתחתם את הדו"ח Load Errors (או Download Messages בטעינת טבלה)? שלחו צילום מסך.
- הממשק עבד בעבר? מה השתנה (מקור קובץ חדש, גרסת Excel חדשה, שדרוג Priority, משתמש חדש)?
- ממשק Web או Windows? ענן או התקנה מקומית? איזו גרסת Priority?
- זה רץ ידנית או בתזמון (TTS)?

## מתי להסלים
- **לשותף או למפתח** כשהתיקון דורש שינוי בהגדרת הממשק (*Form Load Designer*, ‏*Do Not Skip Lines*, ‏*Ignore Warnings*, הגדרות תאריך או נקודה עשרונית, שם קובץ או נתיב), או כשהטעינה מורצת מקוד מותאם. צרפו: שם הממשק, קובץ לדוגמה, צילום של Load Errors, מספר השורות הצפוי ומספר השורות שנטענו.
- **לשותף או למפתח** אם צריך הרצת דיבאג. אפשר להריץ ממשק טעינה עם `-debug` וקובץ דיבאג, אבל כלי הדיבאג לא עובדים כשקבוע המערכת DEBUGRESTRICTED שווה 1 ‏([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)).
- **ל-IT** אם אי אפשר לשים את הקובץ בתיקייה system/load (גישה לתיקייה, שיתוף רשת, הרשאות קבצים).
- **לתמיכה של Priority** אם ממשק סטנדרטי נכשל עם שגיאת מערכת שאינה בעיית נתונים. צרפו את טקסט השגיאה המדויק, הגרסה והצעדים.

## מקורות
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Debug Tools (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Priority SDK (PDF)](https://cdn.priority-software.com/docs/PrioritySDK.pdf)
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)
- [Priority Release Notes v21.0 (PDF, hosted copy on a partner site)](https://www.eshbelsaas.co.il/eshbel/primail/library/Release_Notes_v21_0_E.pdf)
