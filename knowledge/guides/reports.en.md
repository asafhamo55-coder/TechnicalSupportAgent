---
title: Reports: troubleshooting guide
area: reports
language: en
category: Reports
interface: any
---

# Reports: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
A report in Priority shows data from the database, sometimes with totals or calculations. Most standard reports are run from a menu. Many of them are really run by a **procedure** (a set of steps) that prepares the data first. When you run a report, Priority first asks for **input** (filters such as dates or customers), then shows the result. Users can also build their own reports: in older versions with **User Report Generators**, and from version 23.1 with **Priority Analytics** (the *My Reports* area). Most report problems are about the input, permissions, or a report that reads too much data.

## Key terms
- **Report**: shows data from one or more tables, with optional calculated columns such as totals. Developers build reports in the *Report Generator* form (*System Management > Generators > Reports*).
- **Processed report**: a report that a procedure runs after preparing the data. Most Priority reports work this way.
- **Report input (parameters)**: the values the user fills in before the report runs, for example a date range or a customer number.
- **User Report Generator**: a ready-made tool that lets users build their own reports, for example the *Customer Data Report Generator* or *Customer Invoices Report Generator*.
- **Priority Analytics / My Reports**: the newer report builder (from version 23.1). Opened from the Priority Analytics icon at the bottom left of the home page.
- **Base form**: in Priority Analytics, the screen whose data the report is built on (for example Sales Orders).
- **Data permissions**: limits on which records a user may see. Since version 22.1 they also apply to report input.
- **Privilege Explorer**: the screen where an administrator checks a user's permissions.

## Common problems

### 1. Report comes out empty (no data)
**Symptoms:** The report runs with no error but shows no lines, or fewer lines than expected. Often another user gets data with the same input.
**Likely cause:** The most common reasons are: (a) the input filters exclude everything (wrong dates, wrong company, wrong status); (b) **data permissions**, because since version 22.1 a user can only run a report for records they have data permissions for; (c) in Priority Analytics, if the report includes fields from a sub-level form (for example *Order Items*), records with no lines in that sub-level are left out of the report.
**Check and fix:**
1. Ask for a screenshot of the input screen. Check dates (day/month order), company and any status fields.
2. Run the same report with the same input as a user who sees data, or as the administrator. If the admin sees data and the user does not, it is a permissions issue.
3. For permissions, the administrator checks the user's data permissions and privileges (for example in the *Privilege Explorer*).
4. For a Priority Analytics report, check whether a sub-level form was added. Records without sub-level lines will not appear.
5. If the customer works with branches: since version 22.1 the selected working branch affects the input saved for programs and reports. Check which branch the user is working in.
**How to confirm it's fixed:** The report shows the expected lines with the same input.
**Sources:**
- [Priority Release Notes v22.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)

### 2. Report is very slow or seems to "hang"
**Symptoms:** The report runs for many minutes, or the screen seems frozen.
**Likely cause:** Very wide input (for example all customers for all years) makes the report read a huge amount of data. For custom reports, the SDK says optimization decides how long a report or procedure takes, and that "sequential access" to tables (reading every record) usually means the query will be slow. A custom report that misses a join or key can be slow even with small input.
**Check and fix:**
1. Ask what input was used. Try again with a short date range or one customer. If that is fast, the data volume is the cause: advise the customer to narrow the input.
2. Ask whether the report is standard or custom (customer-specific, often with a four-letter prefix in its name). If it is custom and slow even with small input, pass it to the developer to check optimization with the SQL Development (WINDBI) program.
3. If only one user is slow, or everything in Priority is slow, it may be a server or network problem. Pass to IT.
4. **Unverified — check in your environment:** whether the specific report can be run in the background so the user can keep working. The SDK says a report linked to a form can be flagged for *Background Execution*, and printouts are usually run in the background, but this is set by the developer.
**How to confirm it's fixed:** The report finishes within a normal time with the agreed input.
**Sources:**
- [Debug Tools (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Priority SDK (PDF), sections "Optimization" and "Reports"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 3. User cannot find or run a report
**Symptoms:** The report is not in the user's menu, or the user gets a permission message. In Priority Analytics, the Analytics icon is missing.
**Likely cause:** Each report belongs to a module, and the module decides which users can access it. For Priority Analytics, the user needs permission for Priority Analytics, for the *Run Report* procedure (in *Executive Reports > Executive Report Maintenance*), and for the base form of the report. Only forms the user has permission for appear in the base form list.
**Check and fix:**
1. Ask the exact report name and where the user expected to find it.
2. Ask the administrator to check the user's privileges in the *Privilege Explorer*: Priority Analytics, *Run Report*, and the base form (for example *Sales Orders*).
3. A shared Analytics report can be run by users who don't have permission for its base form, but they can only run it, not edit or copy it.
**How to confirm it's fixed:** The user sees the report or the Analytics icon and can run it.
**Sources:**
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)
- [Reports (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Reports)

### 4. Export to Excel is blank or looks wrong
**Symptoms:** The report looks fine on screen but the Excel file is empty, columns are wrong, or the user cannot edit it.
**Likely cause:** Several known behaviours: (a) from version 23.1, reports exported to Excel follow the report format, not the database format, so the layout may change after an upgrade; (b) if a report column is flagged as a financial balance column but holds text (CHAR), Excel cannot read the column and outputs a **blank worksheet**; (c) from version 21.0, a report can be run to a **locked** Excel file to prevent changes, and the input used to run the report also appears in the file.
**Check and fix:**
1. Ask for the version and whether this started after an upgrade (point a).
2. If the sheet is blank for one specific report, especially a custom financial report, pass it to the developer with the report name (point b).
3. If the user says "I can't edit the Excel", check whether it was a locked Excel output (point c). **Unverified — check in your environment:** the exact name of the output option the user chose.
**How to confirm it's fixed:** The exported file opens with the expected columns and data.
**Sources:**
- [Priority Release Notes v23.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v21.0 (PDF, hosted copy on a partner site)](https://www.eshbelsaas.co.il/eshbel/primail/library/Release_Notes_v21_0_E.pdf)
- [Priority SDK (PDF), section "Financial Reports: Distinguishing Between Credit and Debit Balances"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 5. "I can't find my saved report" or "the input dialog looks different"
**Symptoms:** After an upgrade, the user says the report input window changed, or their saved reports are gone.
**Likely cause:** From version 22.0, running a report from the menu or home page opens a new dialog. It has the same functions, and saved reports are under a button at the bottom of the dialog.
**Check and fix:**
1. Show the user the button at the bottom of the input dialog for saved reports.
2. The full explanation is in the *User Interface Guide* (available inside Priority).
**How to confirm it's fixed:** The user finds and runs the saved report.
**Sources:**
- [Priority Release Notes v22.0 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)

### 6. A report built with the old User Report Generator can't be edited
**Symptoms:** In *My Reports*, an old user report appears but the user cannot edit or copy it. The *Base Form* column is empty.
**Likely cause:** Reports built with the old User Report Generators appear in *My Reports* and can still be run, but not edited or copied. Priority recommends rebuilding them in Priority Analytics and says the old report generators will be removed gradually, with notice. From version 24.0, about 30 base forms were added to help rebuild old reports.
**Check and fix:**
1. Explain that the old report can still be run.
2. To change it, rebuild it in Priority Analytics: *New Report* > choose a base form > *Add fields* > *Save* > *Run Report*.
**How to confirm it's fixed:** The new Analytics report runs and shows the same data as the old one.
**Sources:**
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)
- [Priority Release Notes v23.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v24.0 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 7. Priority Analytics report: wrong totals, grouping, or editing problems
**Symptoms:** Totals look wrong, grouped lines repeat, the user cannot change the base form, or a colleague cannot edit a shared report.
**Likely cause:** From the SOP: when a column has a *Function* (Sum, Average, Maximum, Minimum), the other fields must be grouped; a grouped field must also be sorted; once a field is chosen, the base form cannot be changed; only the person who built a report can edit it (the pencil icon); reports should be edited in the system language they were built in. Remarks, free text and internal dialogue sub-forms are not supported. Reports based on forms that run a PRE-FORM trigger on entry are not supported.
**Check and fix:**
1. Open the report settings and check the *Group*, *Sort* and *Function* columns against the rules above.
2. If a different user needs changes, they should **Copy** the report (Action menu > *Copy*) and edit their copy.
3. To change the base form, create a new report.
**How to confirm it's fixed:** *Run Report* shows the expected totals and grouping.
**Sources:**
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)

### 8. Dates or Hebrew text show wrongly in a report
**Symptoms:** Dates show in the wrong order (month/day), times are cut off, or Hebrew shows as strange characters in an HTML report.
**Likely cause:** Users see dates in American (MM/DD/YY) or European (DD/MM/YY) style depending on the language in use. The column width must be big enough for the date display mode. HTML documents and reports are saved in UTF-8 on SQL Server or Oracle databases, and in ASCII on the Tabula database. In Priority Analytics, the date format is chosen in the *Expression/Format* column, and more formats can be defined in the *Date Format Definitions* form.
**Check and fix:**
1. Ask which language the user works in and compare with a colleague.
2. For a standard or custom report, pass width or display-mode issues to the developer.
3. For an Analytics report, choose a date format in *Expression/Format*.
**How to confirm it's fixed:** Dates and text show correctly.
**Sources:**
- [Reports (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Reports)
- [Priority SDK (PDF), section "Date Displays"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)

### 9. A scheduled report did not arrive by email
**Symptoms:** A report that should arrive every morning by email did not come.
**Likely cause:** Scheduled reports are run by the Tabula Task Scheduler (TTS). The task may be inactive, the recipient may not be set, or the scheduler may be stopped. See the Procedures guide for details.
**Check and fix:**
1. In *Define TTS Tasks* (*System Management > System Maintenance > Tabula Task Scheduler*), find the task and check *Active*, *Company*, times and days.
2. In the *More Parameters* sub-level, check *Message Recipient* and *Recipient Type-Msgs*. For an HTML report, *Send as PDF* sends it as PDF.
**How to confirm it's fixed:** The next run arrives in the mailbox.
**Sources:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)

## What to ask the customer
- Exact report name (as in the menu) and where it was run from (menu, home page, form Action, My Reports).
- A screenshot of the input screen with the values used.
- Does a colleague get data with the same input? Does the administrator?
- Is it a standard report or a custom one (built by a partner)? Was it built in Priority Analytics or an old User Report Generator?
- Output type: on screen, Excel, locked Excel, PDF, email?
- When did it last work? What changed (upgrade, new user, new branch, new permissions)?
- How long does it run? Did it ever finish?
- Web or Windows client? Cloud or on-premise? Priority version?

## When to escalate
- **To the partner or developer** for custom reports: slow even with small input (needs an optimization check), blank Excel export from a financial column, wrong calculations. Attach report name, input screenshot and the time it took.
- **To the system administrator** for permissions and data permissions (*Privilege Explorer*).
- **To IT** if all of Priority is slow, not just one report.
- **To Priority support** if a standard report gives wrong data or an error with normal input, with version, input and screenshots.

## Sources
- [Reports (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Reports)
- [Debug Tools (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Priority SDK (PDF)](https://cdn.priority-software.com/docs/PrioritySDK.pdf)
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)
- [Priority Release Notes v21.0 (PDF, hosted copy on a partner site)](https://www.eshbelsaas.co.il/eshbel/primail/library/Release_Notes_v21_0_E.pdf)
- [Priority Release Notes v22.0 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v22.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority Release Notes v23.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v24.0 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)
