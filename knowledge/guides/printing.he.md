---
title: הדפסה ותבניות הדפסה: מדריך לפתרון תקלות
area: printing
language: he
category: Printing
interface: any
---

# הדפסה ותבניות הדפסה: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
בפריוריטי, "מסמך" (תעודה) הוא סוג מיוחד של דוח שמודפס או נשלח לגורמים מחוץ לחברה, כמו הצעת מחיר, אישור הזמנה או חשבונית. כשמשתמש מדפיס מסמך, נפתח חלון שבו בוחרים איך להפיק אותו: הדפסה, הצגה, שליחה במייל, PDF וכו'. המראה של המסמך מגיע מפורמט ההדפסה, שאפשר לשנות בכלי העיצוב (Design Tool), או מתבנית Word שהחברה מעצבת ב-Microsoft Word. רוב הקריאות בתחום עוסקות באחד משלושה דברים: עיצוב או שפה לא נכונים, אפשרות שלא עושה כלום, או מסמך שלא מגיע למדפסת או ללקוח.

הערה על המקורות: חלק מההוראות המפורטות כאן מגיעות ממדריך המשתמש של Priority 18.1 (2017, תקופת ממשק Windows). המסכים בגרסאות ה-Web הנוכחיות עשויים להיראות אחרת, אבל שמות האפשרויות ברובם זהים. שמות המסכים מופיעים באנגלית, כי לא מצאנו להם מקור עברי ציבורי, חוץ מהמקומות שמצוין בהם שם עברי מתוך מסמכי הגרסה בעברית.

## מונחי מפתח
- **מסמך (Document)**: דוח שההדפסה שלו נשלחת ללקוחות, ספקים או גורמים חיצוניים אחרים, למשל חשבונית ללקוח.
- **פורמט הדפסה (Print format)**: גרסה של עיצוב המסמך (למשל Standard Format, Detailed Format). המשתמש בוחר את הפורמט בחלון שנפתח בזמן ההדפסה.
- **כלי העיצוב (Design Tool)**: המסך שבו משתמש מורשה מסתיר, משנה שם, משנה סדר ומעצב את חלקי פורמט ההדפסה.
- **תבנית Word**: קובץ תבנית של Word (.dotx) עם שדות נתונים של פריוריטי (תגיות XML). פריוריטי ממלאת את השדות בזמן ההדפסה.
- **Design Word Template / Word Template Design tool**: הכלי שבו משכפלים, מורידים, מעלים ויוצרים תבניות Word.
- **אפשרויות הדפסה/שליחה (Print/Send Options)**: חלון האפשרויות (Print, Display, Mail, Automatic Mail, PDF, Quick Print, צירוף נספחים).
- **הרשאת Document Design**: סימון במסך User Permissions שמאפשר למשתמש לעצב דוחות, מסמכים ותבניות Word.
- **PRINTFORMAT**: טבלה פנימית שזוכרת את פורמט ההדפסה האחרון שכל משתמש השתמש בו לכל מסמך.
- **מייל מהיר (Quick Email)**: אפשרות הדפסה ששולחת את המסמך ישירות לאיש הקשר שבמסמך, לפי הפרטים שלו בפריוריטי.

## בעיות נפוצות

### 1. "שיניתי את העיצוב, אבל ההדפסה עדיין נראית כמו קודם"
**תסמינים:** הלקוח ערך פורמט הדפסה או תבנית Word, אבל המסמך המודפס לא השתנה, או שהשתנה אצל משתמש אחד ולא אצל אחר.
**סיבה סבירה:** אחת מאלה:
- המשתמש מדפיס בפורמט הדפסה אחר (או בתבנית Word אחרת) מזה שנערך. פריוריטי זוכרת את הפורמט האחרון שכל משתמש בחר לכל מסמך, כך שכל משתמש יכול להגיע לפורמט אחר.
- תבנית ה-Word שנערכה לא נשמרה כקובץ תבנית .dotx, או שלא הועלתה חזרה לפריוריטי.
- החברה עובדת ביותר משפה אחת. מסמכים ודוחות צריך לעצב בנפרד בכל שפה.
- נוסף שדה פרטי לפורמט ההדפסה, אבל תבנית ה-Word הקיימת של המערכת לא מציגה אותו.
- המסמך נבנה על ידי מפתח, והמפתח לא הפיק מחדש את המסמך אחרי שינוי העיצוב.
**בדיקה ותיקון:**
1. בקשו מהמשתמש להדפיס שוב ולבדוק איזה פורמט הדפסה (או תבנית) נבחר בחלון. המשתמש בוחר את הפורמט בחלון שנפתח אחרי הקלט. בחרו את הפורמט שנערך.
2. לתבניות Word: פתחו את הדפסת המסמך מהתפריט, לחצו **Design** ואז **Design Word Template**. ודאו שהתבנית הערוכה מופיעה ברשימה. אם המשתמש ערך עותק שהורד, צריך לשמור אותו כתבנית Word (.dotx) ואז ללחוץ **Upload** בכלי Word Template Design.
3. אם החברה מדפיסה בכמה שפות, ודאו שאותו שינוי בוצע בכל שפה.
4. אם שדה פרטי חדש לא מופיע כתגית ב-Word: לפי מסמך ההפעלה, שדה שנוסף באופן פרטי לא זמין כשעורכים תבנית מערכת קיימת. צרו תבנית חדשה, או שכפלו (Clone) תבנית קיימת, והשדה יופיע.
5. כדי לבטל שינויי עיצוב בפורמט של דוח, מדריך 18.1 מתאר לחיצה ימנית על שם הפורמט בכלי העיצוב ובחירה ב-**Restore Defaults**.
6. אם מפתח בנה את המסמך: המפתח צריך להריץ מחדש את הפעולה **Create HTML Page for Step** אחרי כל שינוי עיצוב. העבירו למפתח או לשותף. אל תנסו לעשות זאת בעצמכם.
7. מגרסה 24.0, ברירות מחדל להדפסה לפי שפה להצעות מחיר, הזמנות לקוח והזמנות רכש מוגדרות במסך **הגדרות הדפסת ברירת מחדל**. ברירות המחדל לתעודות מלאי ולתעודות כספיות עברו למסכים **הגדרות לתעודות כספיות** ו-**סוגי תעודות מלאי**. לקוח ששדרג ל-24.0 אולי צריך להגדיר אותן מחדש.
**איך לוודא שזה תוקן:** מדפיסים את אותה רשומה כשהפורמט/התבנית הערוכים נבחרים, עם הצגה (Display), ומשווים לעיצוב הצפוי. חוזרים על הבדיקה כמשתמש נוסף.
**מקורות:**
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)
- [Documents (Priority SDK)](https://prioritysoftware.github.io/sdk/Documents)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.0 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)

### 2. "אני לא רואה את האפשרות Design" או "Design Word Template חסר"
**תסמינים:** המשתמש לא מצליח לפתוח את כלי העיצוב או את מעצב תבניות ה-Word למסמך.
**סיבה סבירה:** אין למשתמש הרשאת Document Design.
**בדיקה ותיקון:**
1. בקשו ממנהל המערכת לפתוח את המסך **Users** ולשלוף את המשתמש.
2. לעבור למסך הבן **User Permissions** ולסמן את השדה **Document Design**.
3. הזהירו את הלקוח: לפי מדריך 18.1, שינויים בעיצוב דוחות משפיעים על כל המשתמשים בכל החברות במערכת. הציעו לשכפל פורמט ולשנות את העותק, ולא את המקור.
**איך לוודא שזה תוקן:** המשתמש נכנס שוב להדפסת המסמך, והאפשרות **Design** > **Design Word Template** זמינה.
**מקורות:**
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 3. "לחצתי הדפסה ושום דבר לא קרה" (ממשק Web)
**תסמינים:** בממשק ה-Web המשתמש לוחץ הדפסה או הצגה ושום מסמך לא מופיע, או שהדפדפן מציג הודעה על חלון קופץ שנחסם.
**סיבה סבירה:** הדפדפן חוסם את החלון שמציג את המסמך, הדפדפן לא נתמך, או שחסרה במחשב תוכנה לקריאת PDF.
**בדיקה ותיקון:**
1. **לא מאומת — בדקו בסביבה שלכם:** שממשק ה-Web של פריוריטי פותח הדפסות בחלון או לשונית חדשים שחוסם חלונות קופצים יכול לעצור. אם הדפדפן מציג סמל של חלון קופץ חסום, אפשרו חלונות קופצים לאתר של פריוריטי. ב-Chrome: לוחצים על סמל **Pop-up blocked** בשורת הכתובת, בוחרים **Always allow pop-ups and redirects from [site]**, ואז **Done**.
2. בדקו את הדפדפן. דרישות החומרה של Priority 23.0 מציינות את הגרסאות האחרונות של Chrome, Firefox ו-Edge במחשבי Windows, ואת הגרסה האחרונה של Safari במק.
3. ודאו שמותקנת הגרסה האחרונה של Adobe Acrobat Reader. היא מופיעה באותן דרישות למחשבי PC.
4. אם ההדפסה מופקת על ידי תוכנית מותאמת (של מפתח): ב-SDK כתוב שבגלל מגבלות הדפדפן, הדפסה ישירה למדפסת מתוכניות כאלה עובדת רק ב"מצב מהיר" (quick mode), שמדפיס עותק אחד למדפסת ברירת המחדל. העבירו בעיות בתוכניות מותאמות למפתח.
**איך לוודא שזה תוקן:** המשתמש מדפיס שוב עם הצגה (Display) והמסמך נפתח.
**מקורות:**
- [Block or allow pop-ups in Chrome (Google)](https://support.google.com/chrome/answer/95472)
- [Priority Pro 23.0: Hardware and Supporting Systems](https://cdn.priority-software.com/docs/Pri_Hardware_23_0_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)

### 4. הדפסה בתבנית Word נכשלת, או שמעצב התבניות לא עובד
**תסמינים:** המשתמש לא מצליח ליצור או לערוך תבנית Word, שדות ה-XML חסרים ב-Word, או שהלוגו/נייר המכתבים חוזר בכל עמוד.
**סיבה סבירה:** גרסת Office ישנה מדי או לא מותקנת מקומית, הלשונית Developer ב-Word לא מופעלת, או שהתבנית עוצבה בלי מעברי מקטע.
**בדיקה ותיקון:**
1. בדקו את גרסת Office. מסמך ההפעלה לתבניות Word מניח Microsoft Office 2013 ומעלה (ב-Word: **File** > **Account**). גם דרישות החומרה של 23.0 מציינות MS-Office 2013 ומעלה ליצירת מסמכי Word, ומעירות שלא כל מנויי Office 365 כוללים התקנה מקומית.
2. ב-Word הפעילו את הלשונית Developer: **File** > **Options** > **Customize Ribbon**, וסמנו **Developer**.
3. בלשונית Developer פתחו את **XML Mapping Pane** ובחרו את מסמך הפריוריטי מתוך הרשימה **Custom XML Part**. השדות יופיעו, ואפשר להוסיף אותם בלחיצה ימנית > **Insert Content Control** > **Rich Text**.
4. כדי שנייר המכתבים יופיע רק בעמוד 1, מסמך ההפעלה אומר להוסיף **Section Break** ולבטל את **Same as Previous** בכותרת העליונה של המקטע הבא.
5. שורות ריקות בטבלה: מגרסה 23.1 תבניות Word יכולות למחוק אוטומטית שורה שלמה בטבלה שאין בה נתונים (למשל שורת כתובת שלישית ריקה). גרסה 24.0 הרחיבה את זה לטבלה שנמצאת בתוך טבלה אחרת. אם שורות ריקות עדיין מופיעות, בדקו את גרסת הלקוח.
**איך לוודא שזה תוקן:** מעלים את התבנית, מדפיסים רשומה אמיתית עם התבנית ובודקים את השדות והעיצוב.
**מקורות:**
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Priority Pro 23.0: Hardware and Supporting Systems](https://cdn.priority-software.com/docs/Pri_Hardware_23_0_E.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 5. נספחים חסרים בהדפסה או במייל (או נשלחים בטעות)
**תסמינים:** הלקוח ציפה שהקבצים המצורפים לרשומה ייצאו עם המסמך, או שנספח פנימי נשלח ללקוח.
**סיבה סבירה:** לא נבחרה האפשרות לצרף נספחים, או שהנספח מסומן כך שלא יישלח.
**בדיקה ותיקון:**
1. בחלון ההדפסה סמנו את האפשרות לצרף נספחים ("Incl. Attachments" בתיעוד של שותף). היא מצרפת קבצים המקושרים לרשומה בזמן הדפסה או שליחה.
2. כדי להשאיר קובץ אחד בחוץ, מדריך 18.1 אומר לסמן את העמודה **Don't Send** של אותו נספח במסך המקורי. מגרסה 23.1, חלון הנספחים החדש מאפשר לסמן נספח כקריאה בלבד, או כנספח שלא יישלח עם המסמך.
3. אם המסמך נבנה על ידי מפתח ונספחים אף פעם לא מופיעים, ב-SDK כתוב שהתוכנית צריכה את הפקודה HTMLEXTFILES כדי לאפשר הדפסת נספחים. העבירו למפתח.
**איך לוודא שזה תוקן:** שולחים מסמך ניסיון לכתובת פנימית ובודקים אילו קבצים הגיעו.
**מקורות:**
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority quick user guide (Priority ERP, שותף באוסטרליה)](https://www.priorityerp.com/pdfs/quickuserguide.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Documents (Priority SDK)](https://prioritysoftware.github.io/sdk/Documents)

### 6. המסמך מודפס בשפה הלא נכונה
**תסמינים:** חשבונית ללקוח זר יוצאת בעברית או באנגלית במקום בשפת הלקוח.
**סיבה סבירה:** הגדרות השפה או שפת התבנית לא מוגדרות כמצופה.
**בדיקה ותיקון:**
1. מגרסה 24.0, שפת ההדפסה של תוכניות שמדפיסות לפי הגדרות שפה (כמו **הדפסה/אימייל לפי הגדרות שפה**) כבר לא תלויה בשפת הממשק של המשתמש. ודאו שהשפה והתבנית של הלקוח מוגדרות.
2. מגרסה 23.1 אפשר להגדיר שפה לכל תבנית Word חדשה. מגרסה 24.0, בחשבונית אלקטרונית אפשר לבחור תבנית Word מסוימת לכל איש קשר או לקוח, והשפה של התבנית באה איתה.
3. בפורמטים של HTML (לא Word) בסביבה רב-לשונית, צריך לעצב בנפרד בכל שפה.
**איך לוודא שזה תוקן:** מדפיסים את המסמך לאותו לקוח עם הצגה ובודקים את השפה.
**מקורות:**
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.0 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 7. "Mail" או "Automatic Mail" מחלון ההדפסה לא שולחים, או שולחים לאדם הלא נכון
**תסמינים:** המשתמש בחר אפשרות מייל בזמן ההדפסה, אבל שום דבר לא נשלח, או שהמייל הגיע לאיש קשר לא נכון.
**סיבה סבירה:** האפשרויות מתנהגות אחרת זו מזו, לאיש הקשר אין כתובת מייל, או שהגדרת הדואר של המשתמש לא תקינה.
**בדיקה ותיקון:**
1. הסבירו את האפשרויות. **Mail** פותח את מסך משלוח דואר (Compose Mail) עם המסמך מצורף (המשתמש עדיין צריך לשלוח). **Automatic Mail** שולח לאיש הקשר המיועד בלי לפתוח את מסך משלוח דואר. **מייל מהיר (Quick Email)** (מגרסה 22.0) שולח את המסמך ישירות לאיש הקשר הרלוונטי לפי הפרטים שלו בפריוריטי.
2. בשליחה אוטומטית, ב-SDK כתוב שהמסמך נשלח לאיש הקשר של הלקוח/ספק אם יש כזה עם כתובת מייל, ואחרת ישירות ללקוח/ספק. בדקו את כתובת המייל של איש הקשר.
3. מגרסה 25.0, מייל מהיר נשלח גם לנמענים ב-**Additional Recipients** (מסך בן של **Customer Contacts** / **Vendor Contacts**). בדקו את הרשימה הזו אם אנשים נוספים מקבלים את המייל.
4. אם שום דואר לא יוצא, בדקו את הגדרת הדואר של המשתמש. ראו את מדריך הדואר.
**איך לוודא שזה תוקן:** שולחים לאיש קשר פנימי לבדיקה ומוודאים שהמייל הגיע.
**מקורות:**
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)

### 8. אי אפשר להדפיס ממכשיר נייד (ענן)
**תסמינים:** לקוח ענן מנסה להדפיס מסמך מטלפון או טאבלט ושום דבר לא יוצא.
**סיבה סבירה:** לא הוגדרה למדפסת כתובת מייל בפריוריטי.
**בדיקה ותיקון:**
1. מגרסה 23.1, כשמשתמש ענן מדפיס ממכשיר נייד, המסמך נשלח למדפסת במייל. הגדירו את כתובת המייל של המדפסת במסך **Define Email Address for Printer**.
2. זה עובד רק עם מדפסת שיכולה לקבל מייל. בקשו מה-IT של הלקוח לאשר את כתובת המייל של המדפסת.
3. למכשירי WMS ניידים בענן, גרסה 25.0 הוסיפה ממשק ל-Printix (התוכנית **Add/Update Printix Cloud Printer** והמסך **Printers**).
**איך לוודא שזה תוקן:** מדפיסים מסמך ניסיון מהמכשיר ובודקים את המדפסת.
**מקורות:**
- [Priority 23.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 9. "אפשרות הפקס נעלמה"
**תסמינים:** אחרי שדרוג, המשתמשים לא רואים יותר את אפשרות הפקס בחלונות ההדפסה.
**סיבה סבירה:** היא הוסרה בכוונה. במסמכי הגרסה 25.1 בעברית כתוב שהאפשרות "שליחה בפקס" הוסרה מכל חלונות ההדפסה, ושכל שאר האפשרויות (הדפסה, הצגה, שליחה למייל, שליחה כמייל מהיר) ממשיכות לפעול כרגיל.
**בדיקה ותיקון:** הסבירו את השינוי. הציעו במקום זאת שליחה למייל, Automatic Mail או שליחה כמייל מהיר.
**איך לוודא שזה תוקן:** זו לא תקלה. סוגרים את הקריאה עם ההסבר.
**מקורות:**
- [Priority 25.1 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 10. הדפסה של הרבה מסמכים בבת אחת נחסמת או גדולה מדי
**תסמינים:** משתמש מנסה להדפיס הרבה רשומות בבת אחת ופריוריטי מבקשת ממנו לבחור קלט, או שדוח בענן מודיע שהוא גדול מדי.
**סיבה סבירה:** מגבלות מובנות.
**בדיקה ותיקון:**
1. מגרסה 23.0 אפשר לבנות מסמכים כך שחיפושים רחבים (*) נחסמים והמשתמש חייב לבחור קלט. בקשו מהמשתמש לצמצם את הבחירה.
2. מגרסה 24.1 משתמשי ענן מקבלים הודעה אם דוח גדול ממה שהמערכת יכולה להפיק (מקסימום 350 MB). פצלו את ההרצה לטווחי תאריכים קטנים יותר.
**איך לוודא שזה תוקן:** ההרצה המצומצמת מסתיימת.
**מקורות:**
- [Priority 23.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

## מה לשאול את הלקוח
- איזה מסמך (למשל אישור הזמנה, חשבונית) ואיזה פורמט הדפסה או תבנית Word בחרתם?
- ממשק Web או Windows? איזה דפדפן ובאיזו גרסה? ענן או התקנה מקומית?
- גרסת פריוריטי (חלק מההתנהגות השתנתה ב-23.1, 24.0 ו-25.1).
- איזו אפשרות פלט בחרתם: הדפסה, הצגה, Mail, Automatic Mail, מייל מהיר, PDF?
- זה קורה למשתמש אחד או לכולם? למסמך אחד או לכל המסמכים?
- מה השתנה לאחרונה: עריכת עיצוב, תבנית חדשה, שדרוג, מחשב חדש או גרסת Office חדשה?
- הודעת השגיאה המדויקת וצילום מסך של חלון ההדפסה עם הבחירות.
- לתבניות Word: איזו גרסת Office מותקנת במחשב?
- לבעיות שפה: באיזו שפה מוגדר הלקוח/איש הקשר, ובאיזו שפה יצאה ההדפסה?

## מתי להסלים
- **לשותף / מפתח הפריוריטי של הלקוח:** מסמכים מותאמים (מסמך שנבנה או שונה ב-Procedure Generator), שינויי עיצוב שעדיין לא מופיעים אחרי הבדיקות בבעיה 1, נספחים חסרים במסמך מותאם (HTMLEXTFILES), וכל שינוי שדורש Create HTML Page for Step. לצרף: שם המסמך, שם הפורמט/התבנית, צילומי מסך לפני ואחרי, מספר הרשומה שבה בדקתם.
- **לתמיכה של פריוריטי:** מסמך סטנדרטי (שלא שונה) שמודפס לא נכון אצל כל המשתמשים אחרי שדרוג. לצרף: גרסה, שם המסמך, פורמט, צילום מסך, שלבים לשחזור.
- **ל-IT של הלקוח:** מדפסות שלא מקבלות עבודות, חסימת חלונות קופצים או מדיניות דפדפן, התקנת Office, כתובות מייל של מדפסות להדפסה מנייד. לצרף: שם המדפסת, דפדפן וגרסה, נוסח השגיאה.

## מקורות
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)
- [Documents (Priority SDK)](https://prioritysoftware.github.io/sdk/Documents)
- [Priority 18.1 User Guide (עותק המתארח אצל שותף)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority quick user guide (Priority ERP, שותף באוסטרליה)](https://www.priorityerp.com/pdfs/quickuserguide.pdf)
- [Priority Pro 23.0: Hardware and Supporting Systems](https://cdn.priority-software.com/docs/Pri_Hardware_23_0_E.pdf)
- [Block or allow pop-ups in Chrome (Google)](https://support.google.com/chrome/answer/95472)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 23.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.0 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority 25.1 Release Notes (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
