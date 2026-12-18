---
title: מלאי ומחסנים: מדריך לפתרון תקלות
area: inventory
language: he
category: Inventory
interface: any
---

# מלאי ומחסנים: מדריך לפתרון תקלות

> נאסף בעזרת AI ממקורות ציבוריים של Priority Software בתאריך 2026-12-17. כל טענה מלווה במקור. פריטים המסומנים **לא מאומת** לא אומתו במקור ציבורי: בדקו בסביבה שלכם לפני שמסתמכים עליהם.

## מה זה התחום הזה
התחום עוסק במלאי בפריוריטי: פריטים, מחסנים ואיתורים (Bins), התעודות שמזיזות מלאי (קבלות סחורה, תעודות משלוח, החזרות, העברות), ספירות מלאי, ומנות ומספרים סידוריים (בפריוריטי בעברית: "מכשירים"). חברות רבות גם רושמות את המלאי להנהלת החשבונות ("מלאי תמידי"), כך שתקלת מלאי יכולה להיראות כמו תקלה כספית. רוב התקלות נובעות מבקרה שחוסמת תנועה בכוונה (מלאי שלילי, כללי מכשירים, תאריך סגור), או מספירה או רישום שלא הושלמו.

## מונחי מפתח
- **פריט**: כל מה שהחברה מחזיקה במלאי או מוכרת. הגדרות כספיות לפריט נמצאות במסך Financial Parameters for Parts. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
- **תעודת קבלת סחורה (GRV)**: התעודה שרושמת סחורה שהגיעה מספק. ([בלוג פריוריטי: ניהול מלאי במחסן](https://www.priority-software.com/blog/how-to-manage-warehouse-inventory/), [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
- **סוגי תעודות מלאי**: מסך ההגדרות לכל סוג תעודת מלאי (מגבלות תאריך, אפשרויות רישום). ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- **ספירת מלאי**: המסך לספירה. הוא משווה את ה*כמות המחושבת* (מה שפריוריטי חושבת שיש) לכמות שנספרה. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- **Bins in Warehouse**: מסך בן של מסך Warehouses שמציג את איתורי האחסון. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
- **כרטיס מכשיר**: המסך (Catalogue of Parts w/Serial Nos.) שמחזיק כל מספר סידורי ואת ההיסטוריה שלו. ([Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf))
- **קבועים לוגיסטיים**: הגדרות לוגיסטיות כלליות, למשל *ISerialTrans* (עד כמה תנועות מכשירים נבדקות). ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf), [Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf))
- **מלאי תמידי**: רישום תנועות המלאי להנהלת החשבונות בתוכנית Post Inventry Accounting Entries (כך היא מאוייתת בפריוריטי). ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))

## בעיות נפוצות

### 1. "אי אפשר לרשום את התנועה: המלאי יהיה שלילי"
**תסמינים:** משלוח, ניפוק או העברה נחסמים כי אין מספיק מלאי במחסן.
**סיבה סבירה:** מגרסה 23.1, בחברות שעובדות עם *מלאי תמידי מקוון*, נחסמות אוטומטית תנועות מלאי שגורמות ליתרה שלילית במחסן (בקרה על מלאי שלילי). זה בכוונה, כדי לשמור על התאמה בין חשבונות המלאי לערך המלאי.
**בדיקה ותיקון:**
1. ודאו את הגרסה (23.1 ומעלה) והאם החברה עובדת עם מלאי תמידי מקוון. ([Release Notes v23.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_H.pdf))
2. בדקו את המלאי בפועל: האם קבלת הסחורה או ההעברה למחסן הזה נרשמו ונסגרו? הרבה פעמים הקבלה עדיין בטיפול, או נרשמה למחסן אחר.
3. רשמו קודם את הקבלה או ההעברה החסרה, ואז נסו שוב.
4. **לא מאומת — בדקו בסביבה שלכם:** ההגדרה המדויקת שמפעילה או מבטלת את החסימה, והאם יש קבוצת משתמשים שפטורה. אל תבקשו לבטל אותה בלי מנהל הכספים.
**איך לוודא שזה תוקן:** התנועה המקורית נשמרת, ויתרת המחסן אפס או חיובית.
**מקורות:**
- [Priority Release Notes v23.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_H.pdf)
- [Priority Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)

### 2. אי אפשר לרשום תעודת מלאי לתאריך מסוים (שנה חדשה או תאריך אחורה)
**תסמינים:** אי אפשר לתארך קבלה או משלוח ל-1/1 או לשנה שעברה; לא ניתן מספר תעודה.
**סיבה סבירה:** שנת הכספים או המספור החדשים לא מוכנים, לסוג התעודה יש מגבלת תאריך, או שמישהו הפעיל *רישום צובר לתאריך* כדי לנעול תנועות קודמות.
**בדיקה ותיקון:**
1. ודאו שהשנה קיימת במסך *שנות כספים* ושהופעלה עבורה *הכנת תבניות מספר לתעודות*. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
2. במסך *סוגי תעודות מלאי* בדקו אם יש מגבלת ימים קדימה/אחורה לסוג התעודה. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
3. לפי הנחיות מעבר השנה, כדי למנוע תנועות מלאי בשנה הישנה רושמים צובר מלאי ל-31 בדצמבר בעזרת *רישום צובר לתאריך*. אם זה בוצע, צפוי שתיארוך לפני התאריך הזה ייכשל. שאלו את צוות הכספים לפני כל שינוי. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
**איך לוודא שזה תוקן:** תעודת ניסיון לתאריך מותר מקבלת מספר.
**מקורות:**
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 3. ספירת המלאי לא תואמת ליתרה
**תסמינים:** אחרי ספירה, דו"ח המלאי מציג כמות שונה ממה שנספר; או שהמשתמש רוצה לאשר את כל שורות הספירה יחד.
**סיבה סבירה:** נרשמו תנועות מלאי לאותה תקופה אחרי שהספירה הוכנה, ולכן ה*כמות המחושבת* לא מעודכנת.
**בדיקה ותיקון:**
1. ודאו ששורות ספירת המלאי האחרונה לא מסומנות לאישור. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
2. הפעילו *הכנה חוזרת לספירת מלאי*. היא מעדכנת את השדה *כמות מחושבת* בספירת המלאי החדשה שתיפתח. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
3. כדי לאשר את כל השורות יחד, הפעילו את התוכנית *אישור/הורדת אישור הספירה* מרשימת הפעולות בראש המסך. ([הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf))
4. בספירות WMS: גרסה 25.0 הוסיפה הגדרה שבה פריטים שנמצאו באיתור לא צפוי מקבלים שורה נפרדת במקום לדרוס את השורה המתוכננת. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
5. התהליך המלא מופיע בהוראות ההפעלה *ספירת מלאי* ב-Xpert (לא ציבורי). ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
**איך לוודא שזה תוקן:** הכמות המחושבת בספירה החדשה תואמת לדו"ח המלאי לפני האישור.
**מקורות:**
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 4. תנועת מכשיר (מספר סידורי) נחסמת, או שהמכשיר במקום הלא נכון
**תסמינים:** "המכשיר לא תואם", תנועה עם פריט סידורי נחסמת, או שאי אפשר לערוך את מיקום המכשיר.
**סיבה סבירה:** הקבוע הלוגיסטי *ISerialTrans* מוגדר 2 (שליטה הדוקה על תנועות מכשירים). אז פריוריטי חוסמת תנועות מלאי שלא תואמות לרישום המכשירים (ערך 1 רק מזהיר).
**בדיקה ותיקון:**
1. בדקו את *ISerialTrans* במסך Logistic Constants. אפשר להגדיר ערכים שונים למשתמש או לקבוצה במסך הבן Logistic Constant per Group/User, למשל 2 לכולם ו-1 למנהל המערכת. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
2. בדקו את היסטוריית המכשיר ב*כרטיס מכשיר*. מגרסה 24.1 המסך *לוג תנועות למכשיר* מציג את השדות *ממחסן* ו*למחסן*. ([Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf))
3. מגרסה 25.1, כש-*ISerialTrans* = 2, אי אפשר לשנות ידנית את שדות המיקום בכרטיס המכשיר; יש להזיז את המכשיר בתנועת מלאי מסודרת. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
4. להפרשי ספירה, גרסה 25.0 הוסיפה את הדו"ח Discrepancies in Calc Serial Qty, וחוסמת אישור ספירות שיפגעו במלאי המכשירים. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
5. ברב-חברה: המסך Multi-Co. Serial Number Location מאתר מכשיר בכל החברות. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
**איך לוודא שזה תוקן:** המחסן הנוכחי של המכשיר בהיסטוריה תואם ל"ממחסן" של התעודה, והתנועה נשמרת.
**מקורות:**
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 5. אזהרה על איתור חסום בתחילת משימת מחסן
**תסמינים:** משימת מחסן ב-WMS מציגה אזהרה שאיתור (Bin) חסום.
**סיבה סבירה:** מישהו סימן את האיתור כלא זמין זמנית בתיבה Blocked Bin.
**בדיקה ותיקון:**
1. פתחו את Warehouses > Bins in Warehouse ובדקו את התיבה Blocked Bin לאותו איתור. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
2. שאלו את מנהל המחסן אם האיתור זמין שוב. אם כן, הוא מבטל את הסימון; אם לא, מלקטים מאיתור אחר.
3. בגרסה 24.0 עובד יכול לבחור *איתור יעד* במסך *יומן משימות מחסן > פרטים לכותרת*; אם לא נבחר, האיתור נקבע לפי הלוגיקה הרגילה. ([Release Notes v24.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf))
**איך לוודא שזה תוקן:** המשימה מתחילה בלי האזהרה.
**מקורות:**
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v24.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)

### 6. ערך המלאי בהנהלת החשבונות לא תואם לערך המלאי הלוגיסטי
**תסמינים:** רואה החשבון אומר שיתרת חשבון המלאי שונה מדו"ח ערך המלאי.
**סיבה סבירה:** חלק מתנועות המלאי לא נרשמו בתוכנית Post Inventry Accounting Entries (למשל בגלל נתונים לא תקינים), יש פקודות בטיפול, או שמחסן מקושר לחשבון לא נכון.
**בדיקה ותיקון:**
1. הפעילו את הדו"ח Check Detailed Part Invent Value. הוא משווה את היתרה הכספית לערך המלאי הלוגיסטי ומציג לכל פריט את רמת הגדרת החשבון, משפחת ההנה"ח והמחסן. אפשר לכלול פקודות בטיפול. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
2. הפעילו Perpetual Inventory Transactions או Perp. Inv. Transactions -Details עם הקלט שמאתר תנועות שלא ניתן היה לרשום. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
3. בדקו ב-PostInvent Accounting Entry Log מתי רצה תוכנית הרישום ולאילו תקופות. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
4. מגרסה 23.1 אפשר לפתוח לעריכה תעודת מלאי סופית גם אחרי שנרשמה לה תנועת יומן; תנועת היומן תבוטל בהתאם. ([Release Notes v23.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_H.pdf))
5. גרסה 25.1 חוסמת קישור מחסנים שלא נכללים בערך המלאי לחשבונות מאזן מסוג מלאי. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
6. דו"חות ערך המלאי נמצאים בתפריט *כספים > תמחיר מסחרי > דוחות ערך מלאי*. ([הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf))
**איך לוודא שזה תוקן:** אחרי הרישום, Check Detailed Part Invent Value לא מציג הפרש (או הפרש מוסבר).
**מקורות:**
- [Priority Release Notes v23.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_H.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf)

### 7. הכמויות בקבלת הסחורה ובחשבונית הספק לא תואמות
**תסמינים:** חשבונית הספק הוקלדה לפני שהסחורה הגיעה, או שהסחורה הגיעה בכמה קבלות, ואי אפשר לקשר את ה-GRV לחשבונית.
**סיבה סבירה:** שורת חשבונית אחת מכסה כמויות מכמה קבלות.
**בדיקה ותיקון:**
1. בגרסה 25.1 השתמשו במסך Split Invoice Line כדי לפצל שורת חשבונית לכמה שורות בכמויות שונות ולקשר כל אחת ל-GRV שלה. מחירים, הנחות ומטבע נשמרים. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
2. בסוף שנה, הפיקו ביום העבודה האחרון את הדו"ח *סחורה שנתקבלה וטרם חויבה*; הוא נכון רק ליום ההפקה. ([הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf))
**איך לוודא שזה תוקן:** כל שורת חשבונית מקושרת לקבלה, וה-GRV כבר לא מופיע כלא מחויב.
**מקורות:**
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf)

### 8. תעודת משלוח או החזרה עם מספר זמני שמתחיל ב-"T" (גרסה 26.0, ישראל)
**תסמינים:** אחרי שדרוג, תעודת משלוח או החזרה חדשה מקבלת מספר כמו "T…" ולא מופיעה בקובץ במבנה האחיד.
**סיבה סבירה:** בגרסה 26.0 הוכנסו בקרות חדשות בתעודות משלוח, החזרות סחורה מלקוח והחזרת סחורה לספק: תעודה חדשה מקבלת מספר זמני (T) עד שתיסגר בסטטוס סופי, ורק תעודה סופית נכללת בקובץ במבנה האחיד.
**בדיקה ותיקון:**
1. הסבירו שזו התנהגות צפויה. סגרו את התעודה כדי לקבל מספר קבוע. ([עמוד ההקצאה של פריוריטי](https://www.priority-software.com/il/erp/invoice-tax-regulation/))
2. **לא מאומת — בדקו בסביבה שלכם:** השם המדויק של פעולת הסגירה בכל סוג תעודה.
**איך לוודא שזה תוקן:** אחרי הסגירה לתעודה יש מספר קבוע.
**מקורות:**
- [פריוריטי | הקצאת מספרי חשבוניות על-ידי רשות המיסים](https://www.priority-software.com/il/erp/invoice-tax-regulation/)

### 9. פריט שירות (למשל דמי משלוח) לא מופיע בתעודת המשלוח או בחשבונית
**תסמינים:** בהזמנת הלקוח יש שורה שאינה מלאי, אבל היא לא מופיעה בתעודת המשלוח.
**סיבה סבירה:** פריטים שאינם מלאי לא מלוקטים ב-WMS, ולכן לא נכללים אלא אם הוגדר אחרת.
**בדיקה ותיקון:**
1. מגרסה 24.0 אפשר להגדיר במסך Inventory Parameters for Parts שפריטים שאינם מלאי מהזמנות לקוח יופיעו בתעודות משלוח או בחשבוניות. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
**איך לוודא שזה תוקן:** תעודת משלוח חדשה מאותה הזמנה מציגה את השורה.
**מקורות:**
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 10. מספר מנה מברקוד של ספק לא נרשם
**תסמינים:** נסרק ברקוד GS1 עם מנה, אבל המנה ריקה בתנועה.
**סיבה סבירה:** מגרסה 25.0, אם מספר המנה שנסרק קיים בפריוריטי הוא מתעדכן בתנועה; אחרת המערכת מתעלמת ממנו.
**בדיקה ותיקון:**
1. בדקו אם המנה כבר קיימת בפריוריטי. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
2. מיפוי שדות GS1 מוגדר ב-WMS Application Generator; שאלות מיפוי - לשותף. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
**איך לוודא שזה תוקן:** סריקה חדשה ממלאת את המנה.
**מקורות:**
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

## מה לשאול את הלקוח
- גרסת פריוריטי (תפריט העזרה > *אודות Priority*), ענן או התקנה מקומית, Web או Windows, מחשב או אפליקציית WMS. ([הנחיות מעבר שנה](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
- סוג התעודה ומספרה, מספר פריט, מחסן (ואיתור), כמות, תאריך.
- נוסח השגיאה המדויק וצילום מסך.
- האם הפריט מנוהל במנות או במכשירים (מספרים סידוריים)?
- האם החברה עובדת עם מלאי תמידי (רישום המלאי להנהלת החשבונות)?
- משתמש אחד או כולם? מחסן אחד או כולם? מה השתנה (שדרוג, שנה חדשה, ספירה, הגדרות חדשות)?

## מתי להסלים
- **לשותף (Partner) של הלקוח:** שינוי *ISerialTrans*, בקרות מלאי שלילי, הגדרות WMS, מיפוי GS1, מגבלות תאריך בסוגי תעודות. צרפו צילומי מסך של התעודה, הפריט וההגדרה.
- **לצוות הכספים או לרואה החשבון של הלקוח:** פערים בין הנהלת החשבונות לערך המלאי, פתיחה מחדש של תעודות סופיות, נעילות של *רישום צובר לתאריך*. צרפו את פלט Check Detailed Part Invent Value.
- **לתמיכת פריוריטי:** תקלת מוצר מאומתת (אותם צעדים נכשלים גם בבדיקה נקייה), עם גרסה, צעדים לשחזור וצילומי מסך.
- **ל-IT:** מסופוני WMS שלא מתחברים או לא סורקים (בעיית רשת או מכשיר).

## מקורות
- [הנחיות מעבר שנה ל-2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [הנחיות מעבר שנה ל-2024](https://cdn.priority-software.com/docs/YearEnd2023_2024_H.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v23.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_H.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v24.0 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_H.pdf)
- [Priority Release Notes v24.1 (עברית)](https://cdn.priority-software.com/docs/Release_Notes_v24_1_H.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [פריוריטי | הקצאת מספרי חשבוניות על-ידי רשות המיסים](https://www.priority-software.com/il/erp/invoice-tax-regulation/)
- [בלוג פריוריטי: ניהול מלאי במחסן](https://www.priority-software.com/blog/how-to-manage-warehouse-inventory/)
