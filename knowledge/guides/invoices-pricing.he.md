---
title: חשבוניות, מחירים ותשלומים: מדריך לפתרון תקלות
area: invoices-pricing
language: he
category: Invoices & pricing
interface: any
---

# חשבוניות, מחירים ותשלומים: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
התחום עוסק במסמכים הכספיים בפריוריטי: חשבוניות ללקוחות (מכירה), חשבוניות זיכוי, חשבוניות ספק ותשלומים לספקים. הוא כולל גם את חובת מספר ההקצאה מרשות המסים (חשבוניות ישראל), מע"מ, מטבע ושערי חליפין, ותקופות סגורות בסוף שנה. רוב התקלות כאן נובעות מהגדרה חסרה, מתאריך או תקופה סגורים, או מחיבור שנכשל מול רשות המסים, ולא מבאג.

## מונחי מפתח
- **סגירת חשבונית**: הפיכת טיוטה לחשבונית סופית. בחשבונית ספק מפעילים את *סגירת החשבונית* מתפריט הפעולות, והשדה *סופית* מסומן ב-Y. ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf))
- **מספר הקצאה**: מספר שרשות המסים נותנת לחשבונית כדי שהלקוח יוכל לקזז מע"מ. בפריוריטי הוא מופיע בשדה **מזהה רשויות המס** בחשבונית. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
- **קבועי כספים**: מסך הגדרות כללי לכספים, למשל *AmountRequiringApp* (הסכום המינימלי שדורש הקצאה) ו-*AutoAllocation* (קבלת הקצאה אוטומטית בסגירת חשבונית). ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
- **הגדרות לתעודות כספיות**: הגדרות לכל סוג תעודה כספית, כולל מגבלת ימים קדימה/אחורה והתיבה למניעת סגירת חשבונית. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf), [עמוד ההקצאה של פריוריטי](https://www.priority-software.com/il/erp/invoice-tax-regulation/))
- **שנת כספים / תקופה כספית**: שנת החשבונות וחודשיה, מוגדרות במסך *שנות כספים* ובמסך הבן *תקופות בשנות כספים*. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- **מספרי תעודות**: כללי המספור של התעודות, שמוכנים כל שנה בתוכנית *הכנת תבניות מספר לתעודות*. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- **סימון חשבוניות לתשלום**: המסך והתוכנית שמסמנים חשבוניות ספק לתשלום. ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf))
- **Priority Connect**: השירות של פריוריטי שמחבר את החברה לרשות המסים. בהתקנה מקומית (On-prem) צריך שרת אפליקציה מחובר אליו. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))

## בעיות נפוצות

### 1. החשבונית לא קיבלה מספר הקצאה, או שהחיבור לרשות המסים נכשל
**תסמינים:** "אין לחשבונית מספר הקצאה", שגיאה 400, 401, 406 או 5XX, או הודעה שהבקשה נדחתה.
**סיבה סבירה:** פג תוקף החיבור לרשות המסים (חובה לחדש כל שלושה חודשים), תהליך ההסמכה של העובד ברשות המסים לא הושלם, הרשת חוסמת את כתובת רשות המסים, או שהחשבונית לא עומדת בתנאים (למשל אין בה מע"מ או שחסר מספר תיק במע"מ של הלקוח).
**בדיקה ותיקון:**
1. בקשו את מספר השגיאה המדויק. לפי ההוראות: 400 או 401 - בעיית חיבור ל-Priority Connect או בעיית הזדהות מול רשות המסים; 5XX - בעיות תקשורת עם Priority Connect או עם מערכות רשות המסים; 406 - תהליך ההסמכה לא הסתיים. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
2. בדקו אם פג תוקף החיבור בעזרת התוכנית *בדיקת תוקף טוקן רשות המסים*, שמראה את תאריך התפוגה. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf), [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
3. כדי לחדש: הפעילו את *אתחול קישור לרשויות המס בישראל* (נתיב: *כספים > הנהלת חשבונות > דו"חות כספיים > מיסים > ממשקים מקוונים לרשויות המס בישראל*). השאירו "000" לחברה הראשית, או הפעילו לכל תת-חברה. סמנו *קבלת תזכורות* ורשמו אימייל לתזכורות לפני התפוגה. העובד המוסמך מתחבר לאתר רשות המסים ומקליד קוד שנשלח ב-SMS או באימייל. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
4. אם זו בעיית רשת, מנהל הרשת צריך לאפשר גישה ל-`https://secapp.taxes.gov.il/` ול-`https://p.priority-connect.online`. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
5. בדקו את הלקוח: השדה VAT File No. במסך Customers חייב להיות מלא, ולקוחות עסקיים צריכים ערך 2 או 3 בשדה Type of Tax File. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
6. אם ההקצאה אוטומטית בסגירה (*AutoAllocation* = 1), השגיאות נרשמות במסך *שגיאות בשידור אוטו' למס הכנסה*. כל משתמש רלוונטי יכול לטפל בהן, לא בהכרח מי שסגר את החשבונית. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
7. ניסיון חוזר לחשבונית אחת: בחשבונית הסופית הפעילו *קבלת הקצאה לחשבונית מרשויות המס* מרשימת הפעולות. לכמה חשבוניות: *קבלת הקצאות ממס הכנסה לחשבוניות* מאותו נתיב תפריט. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
8. אם רשות המסים מסרבת, המשתמש בוחר: להמשיך ללא אישור, לבטל את החשבונית, לבטל וליצור חשבונית עם מע"מ אפס, או (מ-2025) לבקש שימוע. הזהירו את הלקוח: אחרי "ביטול" או "ביטול ואפס" אי אפשר לבקש שוב הקצאה לאותה חשבונית. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
**איך לוודא שזה תוקן:** המספר מופיע בשדה *מזהה רשויות המס* בחשבונית, והבקשה רשומה במסך Allocation History-Tax Authority.
**מקורות:**
- [קבלת מספר הקצאה לחשבונית מרשות המסים (עברית)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf)
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 2. "אילו חשבוניות צריכות מספר הקצאה?" (שאלות על סכום הסף)
**תסמינים:** הלקוח שואל למה חשבונית נשלחה או לא נשלחה לרשות המסים, או שסכום הסף נראה שגוי.
**סיבה סבירה:** הסכום (לפני מע"מ) בקבוע הכספים *AmountRequiringApp* לא עודכן. הסף החוקי השתנה כמה פעמים.
**בדיקה ותיקון:**
1. החובה חלה כשהסכום לפני מע"מ גבוה מהסף, החשבונית כוללת מע"מ והלקוח עוסק מורשה. אפשר לבקש הקצאה לכל חשבונית בכל סכום. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
2. היסטוריית הסף לפי מקורות פריוריטי: מ-25,000 ש"ח ל-20,000 ש"ח (בגרסה 25.0 יש תוכנית ענן לכך); בעמוד הישראלי של פריוריטי: 10,000 ש"ח מ-1.1.26 ו-5,000 ש"ח מ-1.6.26. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf), [עמוד ההקצאה של פריוריטי](https://www.priority-software.com/il/erp/invoice-tax-regulation/))
3. בדקו את ערך *AmountRequiringApp* במסך *קבועי כספים*. לפי ההוראות יש לעדכן אותו לפי פרסומי רשות המסים. מגרסה 24.1 רק הסכום החייב במס נבדק מול הסף. ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf), [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf))
4. לחברות בענן, הנחיות מעבר השנה ל-2025 אומרות שפריוריטי תעדכן את ערך הקבוע, והעמוד הישראלי אומר שללקוחות ענן "אין צורך לעשות דבר". אותן הנחיות מזהירות שהשינוי משפיע מיד. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf), [עמוד ההקצאה של פריוריטי](https://www.priority-software.com/il/erp/invoice-tax-regulation/)) **לא מאומת — בדקו בסביבה שלכם:** שהערך הנוכחי תואם את הסף החוקי של היום.
**איך לוודא שזה תוקן:** הפעילו *קבלת הקצאות ממס הכנסה לחשבוניות*; מגרסה 25.0 היא מציגה רק חשבוניות שדורשות הקצאה. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf))
**מקורות:**
- [קבלת מספר הקצאה לחשבונית מרשות המסים (עברית)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf)
- [פריוריטי | הקצאת מספרי חשבוניות על-ידי רשות המיסים](https://www.priority-software.com/il/erp/invoice-tax-regulation/)
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf)

### 3. חשבונית ספק לא נסגרת, או שמספר ההקצאה שלה נכשל באימות
**תסמינים:** אי אפשר לסגור חשבונית ספק, או הודעה שמספר ההקצאה לא תקין.
**סיבה סבירה:** התיבה למניעת סגירת חשבונית במסך *הגדרות לתעודות כספיות* חוסמת חשבוניות ספק מעל הסף ללא מספר הקצאה. או שהמספר שהוקלד שגוי, או שחסר מספר תיק במע"מ של הספק.
**בדיקה ותיקון:**
1. במסך *ספקים* ודאו שהשדה *מספר תיק במע"מ* מלא (בעוסק באיחוד עוסקים - המספר של החברה הבודדת). ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf))
2. בחשבונית מלאו מספר ספק, תאריך ומספר חשבונית, והפעילו את Get/Verify Allocation-Purch Inv כדי לקבל או לאמת את המספר. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
3. אם האימות נכשל, מחקו את המספר והפעילו שוב. בחשבונית סופית מוחקים במסך Revision of Invoice Details; בחשבונית בטיפול - בחשבונית עצמה. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
4. לביטול חשבונית ספק עם מספר הקצאה, מקלידים את מספר ההקצאה בקלט של הפעולה Cancel Document. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
**איך לוודא שזה תוקן:** החשבונית נסגרת והשדה *מזהה רשויות המס* מלא.
**מקורות:**
- [קבלת מספר הקצאה לחשבונית מרשות המסים (עברית)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf)
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [פריוריטי | הקצאת מספרי חשבוניות על-ידי רשות המיסים](https://www.priority-software.com/il/erp/invoice-tax-regulation/)

### 4. חשבונית מכירה לא נסגרת בגלל תקרת האשראי
**תסמינים:** החשבונית נפתחה כרגיל אבל נכשלת בסגירה, עם הודעה על תקרת אשראי.
**סיבה סבירה:** מגרסה 24.1 בדיקת האשראי מתבצעת בסגירת החשבונית ולא בפתיחתה. הקבוע *CreditChkOnInvClose* יכול למנוע סגירת חשבונית שיוצרת חריגה באובליגו.
**בדיקה ותיקון:**
1. ודאו את הגרסה (24.1 ומעלה) ואת נוסח ההודעה.
2. שאלו את מנהל הכספים של הלקוח אם להגדיל את תקרת האשראי או לאשר אחרת. אל תשנו בעצמכם.
3. **לא מאומת — בדקו בסביבה שלכם:** באיזה מסך מוגדרת תקרת האשראי של הלקוח.
**איך לוודא שזה תוקן:** החשבונית נסגרת אחרי שינוי התקרה או תשלום היתרה.
**מקורות:**
- [Priority Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

### 5. אי אפשר לפתוח תעודות לתאריך מסוים (שנה חדשה או תאריך אחורה)
**תסמינים:** אי אפשר לרשום תעודות ל-1/1 או לשנה הקודמת; לא ניתן מספר תעודה.
**סיבה סבירה:** שנת הכספים החדשה לא הוגדרה, המספור לשנה לא נפתח, או שלסוג התעודה יש מגבלת ימים קדימה/אחורה.
**בדיקה ותיקון:**
1. ודאו שהשנה קיימת במסך *שנות כספים*. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
2. הפעילו *הכנת תבניות מספר לתעודות* לשנה. בדקו את השדה *תצוגה מקדימה* במסך *מספרי תעודות*. אחרי שהופקה התעודה הראשונה מסוג מסוים בשנה החדשה, אי אפשר לשנות את המספור שלה. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
3. בדקו במסך *הגדרות לתעודות כספיות* (או *סוגי תעודות מלאי*) אם יש מגבלת ימים קדימה/אחורה לסוג התעודה. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
4. אם המספרים נגמרים, הפעילו *הארכת מספר תעודה* (מגרסה 20.1) במסך *מספרי תעודות*. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
**איך לוודא שזה תוקן:** תעודת ניסיון לאותו תאריך נוצרת ומקבלת מספר.
**מקורות:**
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 6. אי אפשר לרשום פקודת יומן או חשבונית בתקופה סגורה
**תסמינים:** רישום לחודש קודם או לשנה שעברה נחסם; רק רואה החשבון אמור להיות מורשה.
**סיבה סבירה:** התקופה הכספית סגורה, או שהתקופה החדשה לא נפתחה.
**בדיקה ותיקון:**
1. לתקופה חדשה: הפעילו *פתיחת תקופה* עבור התקופה של התנועה. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
2. לתקופה סגורה: אפשר לרשום את רואה החשבון במסך *מורשים לעבוד בתקופה סגורה* (נתיב: *שנות כספים > תקופות בשנות כספים*). ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
3. אם נוספו תנועות לשנה הקודמת: מגרסה 22.1 יתרות הפתיחה מתעדכנות אוטומטית; בגרסה 22.0 ומטה יש להפעיל שוב *העברת יתרות פתיחה*. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
**איך לוודא שזה תוקן:** המשתמש המורשה מצליח לרשום; מאזן הבוחן מאוזן. אם לא, ההוראות ממליצות להפעיל *עדכון יתרות בחשבונות*, אחר כך *העברת יתרות פתיחה*, ואז את הדו"ח *בדיקת פקודות יומן*. ([הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf))
**מקורות:**
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 7. שיעור מע"מ שגוי בחשבונית
**תסמינים:** החשבונית מציגה 17% במקום 18%, או שהלקוח מחייב על אספקות ישנות ורוצה את השיעור הישן.
**סיבה סבירה:** שיעור המע"מ לא עודכן, או שתאריך החשבונית קובע את השיעור במקום תאריך האספקה.
**בדיקה ותיקון:**
1. ללקוחות ענן, גרסה 25.0 הוסיפה תוכנית שמעדכנת את המע"מ מ-17% ל-18% אוטומטית. ([Release Notes v25.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf))
2. בגרסה 25.1 יש בחשבוניות המכירה (לא בחשבוניות יצוא) שדה Tax Calculation Date, כך שאפשר להחיל את שיעור המע"מ של מועד האספקה, גם לפי שורה. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
3. לשינוי ידני, הנחיות מעבר השנה ל-2025 אומרות להוסיף רשומות חדשות במסך *הגדרות מע"מ* לכל סוג מע"מ, בתוקף מ-1.1.25, ומפנות להוראות הפעלה נפרדות ב-Xpert. בקשו מהשותף או מרואה החשבון לבצע. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
**איך לוודא שזה תוקן:** חשבונית ניסיון חדשה מציגה את השיעור הנכון.
**מקורות:**
- [Priority Release Notes v25.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf)
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 8. שער חליפין או סכום במטבע שגוי
**תסמינים:** חשבונית או תשלום במטבע חוץ מציגים שער ישן, או שהסכום ששולם שונה מסכום החשבונית.
**סיבה סבירה:** שערי החליפין לא נטענו לאותו יום, או שהתשלום במטבע או בתאריך שער שונה מהצפוי.
**בדיקה ותיקון:**
1. השערים נטענים בתוכנית Get Exchange Rates, ובישראל גם Import Israel Bank Exch. Rates. בסביבה רב-חברתית (גרסה 25.1) אפשר להפעיל אותן פעם ב-10 דקות לחברות שמסומנות MultiCo Exch Rates. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
2. בתשלומים לספקים, הקבוע *InvPayExch* קובע את מועד השערוך של סכום התשלום כשמטבע התשלום שונה ממטבע החשבונית. ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf))
3. בתוכנית *הכנת תשלום*, השדה *מטבע התשלום* מציע: מטבע החשבונית, מטבע החיוב של הספק, או מטבע חשבון הבנק. שאלו מה נבחר. ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf))
**איך לוודא שזה תוקן:** קיים שער לתאריך, ותעודה חדשה מציגה סכום נכון.
**מקורות:**
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [הוראות הפעלה: תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf)

### 9. חשבונית ספק לא נכנסת לתשלום, או שהמחאה הודפסה לא נכון
**תסמינים:** *סימון חשבוניות לתשלום* מדלג על חשבונית; אי אפשר לסגור תשלום; צריך להדפיס המחאה מחדש.
**סיבה סבירה:** החשבונית לא סופית, הספק חסום לתשלום, תאריך "ללא תשלום אחרי" של הספק עבר, או שהתשלום בסטטוס בדיקה.
**בדיקה ותיקון:**
1. החשבונית חייבת להיות סגורה (*סופית* = Y). ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf))
2. במסך *הגדרות כספים לספקים* בדקו שהסטטוס של הספק מאפשר תשלום ושתאריך No Payment After לא עבר. בדקו גם שתיבת הבדיקה (Checking) של החשבונית במסך *סימון חשבוניות לתשלום* לא מסומנת. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
3. תשלום בסטטוס Checking לא ייסגר עד שהאחראי ישנה את הסטטוס. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
4. תשלומים לשיעורין: רק תשלומים שמועדם בתוך התקופה שנבחרה מסומנים אוטומטית. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
5. הדפסה חוזרת של המחאה: במסך *עדכון מספרי המחאות* מוחקים את מספר ההמחאה, ואז מפעילים שוב את תוכנית ההדפסה מהמסך *תשלום בהמחאות*. אם ההמחאה נפגמה, מפעילים קודם Void the Check. ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf), [Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
6. בתשלום סופי מותרים רק תיקונים קטנים (למשל השדה פרטים), במסך *תיקוני פרטים בתשלומים*. ([הוראות תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf))
**איך לוודא שזה תוקן:** התשלום סופי ונוצרה תנועת יומן אוטומטית.
**מקורות:**
- [הוראות הפעלה: תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf)
- [Vendor Payments](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf)

### 10. מחיר חסר או שגוי בהזמנה או בחשבונית
**תסמינים:** בשורה מופיע מחיר 0, מחיר ישן או הנחה שגויה.
**סיבה סבירה:** לא נמצא מקור ציבורי של פריוריטי שמתאר מחירונים.
**בדיקה ותיקון:**
1. **לא מאומת — בדקו בסביבה שלכם:** איזה מחירון מקושר ללקוח, האם לפריט יש מחיר במחירון הזה במטבע ובתאריך של התעודה, והאם חל מחיר או הנחה ייחודיים ללקוח.
2. בקשו את מספר התעודה, הלקוח, הפריט והמחיר שציפו לו, והעבירו לשותף אם ההגדרה לא ברורה.
**איך לוודא שזה תוקן:** שורת ניסיון חדשה מקבלת את המחיר הצפוי.
**מקורות:**
- לא נמצאו מקורות ציבוריים של פריוריטי.

## מה לשאול את הלקוח
- גרסת פריוריטי (תפריט העזרה > *אודות Priority*) והאם זה ענן או התקנה מקומית. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- ממשק Web או Windows.
- סוג החשבונית (מכירה, מרכזת, זיכוי, ספק) ומספרה.
- נוסח השגיאה או מספרה (בהקצאה: 400, 401, 406 או 5XX) וצילום מסך.
- האם זו חשבונית אחת, משתמש אחד או כולם? חברה אחת או כל תתי החברות?
- מתי חודש לאחרונה החיבור לרשות המסים? מי העובד המוסמך?
- מה השתנה לאחרונה: שדרוג, שנה חדשה, שיעור מע"מ חדש, הרשאות?

## מתי להסלים
- **ל-IT/רשת:** שגיאות 400/401/5XX מרשות המסים שנמשכות אחרי חידוש הקישור, או אם הכתובות `secapp.taxes.gov.il` ו-`p.priority-connect.online` חסומות. צרפו את נוסח השגיאה והשעה.
- **לשותף (Partner) של הלקוח:** הגדרות מחירונים, קבועים כמו *AmountRequiringApp*, *AutoAllocation*, *CreditChkOnInvClose*, *InvPayExch*, תבניות מספור, הרשאות לתקופה סגורה. צרפו צילומי מסך של התעודה וההגדרות.
- **לתמיכת פריוריטי:** לקוחות On-prem שחסרים להם עדכוני רגולציה (קובץ CU מ-Xpert), דו"ח *בדיקת פקודות יומן* שעדיין מוצא פקודות לא תקינות (ההוראות ממליצות לפתוח קריאת שירות עם פלט הדו"ח), או צורך לבקש הקצאה לחשבוניות עם מספר פנקס (נדרש אישור בכתב מרשות המסים ופנייה למוקד התמיכה). ([הוראות קבלת מספר הקצאה](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf), [הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- **לרואה החשבון של הלקוח:** בקשות הקצאה שנדחו (איזו מארבע האפשרויות לבחור) וכל שאלה על סף החוק.

## מקורות
- [קבלת מספר הקצאה לחשבונית מרשות המסים (עברית)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_1_H.pdf)
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [פריוריטי | הקצאת מספרי חשבוניות על-ידי רשות המיסים](https://www.priority-software.com/il/erp/invoice-tax-regulation/)
- [הוראות הפעלה: תשלומים לספקים](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_H.pdf)
- [Vendor Payments](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf)
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v25_0_H.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
