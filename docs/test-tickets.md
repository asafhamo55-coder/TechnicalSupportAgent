# Test tickets

Realistic, deliberately tricky tickets for trying the system end to end. Each one exercises a different capability. "What good looks like" is what a strong diagnosis should contain. It is a draft for Asaf to correct, and later becomes the evaluation set (spec §10b).

---

## 1. Email: Microsoft basic-auth cutoff (Hebrew, classic)
> היי, מאז הבוקר כל החשבוניות שאנחנו שולחים ללקוחות מפריוריטי לא יוצאות. מקבלים הודעה: "535 5.7.3 Authentication unsuccessful". לא שינינו כלום אצלנו. גרסה 25.1 בענן. זה קורה לכל המשתמשים. דחוף, סוף חודש!

**What good looks like:**
- **Reproduce:** run "Send Test Message" in Mail Options as the same user; send one invoice and record the exact error.
- **Pinpoint:** first ask which mail method is used. Most likely: basic SMTP auth disabled by Microsoft. Fix: switch to OAuth through Priority Connect.
- **Customer:** plain steps to check the mail method, plus a reply that explains the Microsoft change.

## 2. Email: misleading clue (English, two causes)
> Since yesterday some users can send documents by mail and some can't. The ones who can't see nothing at all, no error. We set up Outlook on the new laptops last week because a consultant said it's better. Priority 24.1 on-prem, Windows client.

**What good looks like:**
- **Reproduce:** one working user and one failing user send the same document; compare their mail setup.
- **Pinpoint:**
  - The mail method was redefined (Outlook replaces the previous method).
  - The Outlook plugin is missing on the new laptops.
- **Customer:** which users and which machines are affected, and whether the plugin is installed.

## 3. TTS: silent scheduled tasks after upgrade (Hebrew)
> אחרי השדרוג לגרסה 25.0 בשבוע שעבר, המשימות המתוזמנות הפסיקו לרוץ. השירות TTS מופיע כ-Running ב-Services אבל שום דבר לא קורה. גם המיילים האוטומטיים ללקוחות על חובות לא יוצאים. התקנה מקומית.

**What good looks like:**
- **Reproduce:** run one task manually as the scheduler user, then compare with the service state.
- **Pinpoint:**
  - Was a CU applied after the upgrade?
  - Is the user the scheduler runs as still valid?
  - TTS group mail.

  The ticket spans two areas (TTS and email).
- **Customer:** service account details and the time of the last successful run.

## 4. Printing: Word template broke after a field change (English)
> The customer invoice printout via Word template suddenly shows an empty box where our logo used to be, and the VAT line is missing. HTML printout looks fine. We renamed a few fields in the invoice form last month. Version 23.1.

**What good looks like:**
- **Reproduce:** print one invoice as both HTML and Word and compare.
- **Pinpoint:** the template's XML mapping still points at the renamed fields, and the image path is broken.
- **Customer:** send the template file and the list of renamed fields.

## 5. Login / licence mix-up (mixed Hebrew + English)
> משתמשים מקבלים בכניסה: "Too many concurrent users or license expired". אבל יש לנו 25 רישיונות ומחוברים רק 12. חלק מהמשתמשים עובדים גם מהמובייל. Web interface.

**What good looks like:**
- **Reproduce:** log in while the user count is known, and check open or stuck sessions.
- **Pinpoint:**
  - Stuck sessions count against the licence.
  - The mobile/API licence type.
  - Named vs concurrent licences.
- **Customer:** the exact number connected at the time, and whether mobile is in use.

## 6. Israel Tax Authority allocation numbers (Hebrew, regulatory)
> לא מצליחים לקבל מספרי הקצאה לחשבוניות מעל הסף. מקבלים שגיאה 406 מרשות המסים. בחודש שעבר זה עבד. ההרשאה חוברה לפני כמה חודשים. גרסה 24.1.

**What good looks like:**
- **Reproduce:** request an allocation number for one test invoice and record the code.
- **Pinpoint:**
  - The authorisation token needs renewal (periodic).
  - Merged-dealer (איחוד עוסקים) setup.
  - The version is still approved.
- **Customer:** when the link was last re-authorised, and the exact error.

## 7. Interfaces: journal-entry load fails on some lines (English)
> Our monthly journal entry import from the payroll system fails. The interface report shows errors only on about 40 of 900 lines. The file looks identical to last month's. Error mentions transaction date. 25.1 cloud.

**What good looks like:**
- **Reproduce:** load the file in a test company and reduce it to a single failing line.
- **Pinpoint:** reference date vs transaction date, or a closed period / fiscal year; check the STACK_ERR details.
- **Customer:** a sample file and the period the failing lines fall in.

## 8. REST API: integration suddenly 429 / 401 (English, developer)
> Our e-commerce integration started failing tonight. First we got HTTP 429, then 401 for every call. We use basic auth with the API user. Nothing changed on our side. Priority cloud 26.1.

**What good looks like:**
- **Reproduce:** repeat one call in Postman and capture the status and body.
- **Pinpoint:**
  - The 26.1 login lock after repeated failed logins.
  - Fair-use throttling (429).
  - Basic auth deprecated in favour of a PAT.
- **Customer:** move to a PAT, plus a retry/backoff recommendation.

## 9. Performance: report "hangs" (Hebrew)
> הדוח "יתרות לקוחות" נתקע כבר שבוע, לפעמים 10 דקות ואז נופל. לפני זה לקח חצי דקה. רק אצל ההנהלה, שמריצים על כל השנים. ענן.

**What good looks like:**
- **Reproduce:** run with the same parameters, then with a small date range, and time both.
- **Pinpoint:** a heavy query over all years, the MAXREPTIME limit, and the Heavy Query monitoring list.
- **Customer:** suggest narrower parameters and saved filters.

## 10. Privileges: user sees the form but not the lines (English)
> A new warehouse user can open Purchase Orders but the order lines are empty for her, while her manager sees them. She was copied from another user's privileges. 24.0.

**What good looks like:**
- **Reproduce:** open the same order as both users.
- **Pinpoint:**
  - Sub-level (line) privileges.
  - Data privileges by warehouse.
  - Copy-privileges pitfalls.
- **Customer:** confirm which warehouse she should see.

## 11. Long forwarded email thread (Hebrew, noisy, tests scrubbing + no size limit)
Paste a long forwarded thread with signatures, phone numbers and an email disclaimer. Bury the real error in the middle, for example "80040e14 when running the backup report". This tests three things:
- nothing is lost because of length;
- the exact code is still found;
- phone numbers and emails never reach the knowledge base.

## 12. Vague ticket (English, tests the questions)
> Priority is not working well since the update. Please fix ASAP.

**What good looks like:**
- **Reproduce:** the generic steps (same user, same action, exact message).
- **Pinpoint:** no confident causes, with likelihood capped.
- **Customer:** strong, specific questions: version from/to, what exactly fails, who is affected, and a screenshot.
