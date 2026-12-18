---
title: Procedures and scheduled tasks (TTS): troubleshooting guide
area: procedures
language: en
category: Procedures
interface: any
---

# Procedures and scheduled tasks (TTS): troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
A **procedure** is a program you run from a menu. It is a set of steps that Priority carries out in a fixed order. Procedures are used to prepare and show reports, to create documents (for example a new sales order based on another document), to load data through an interface, or to run internal programs that change data. Before it runs, a procedure usually asks for **input** (parameters). Procedures and reports can also run automatically on a schedule using the **Tabula Task Scheduler (TTS)**. Most problems are: wrong input, missing permissions, an error message nobody read, or a TTS task that is not set up or not active.

## Key terms
- **Procedure**: a set of steps run in a fixed order. Developers build procedures in the *Procedure Generator* form (*System Management > Generators > Procedures*). Standard procedures cannot be changed; a developer copies them and changes the copy.
- **Procedure step**: one action inside a procedure, such as a report, an SQL step, or a form load (interface) step.
- **Input / parameters**: the values the user fills in before the procedure runs (dates, customers, and so on).
- **Background execution**: some procedures run in the background so the user can keep working while they run.
- **Tabula Task Scheduler (TTS)**: runs Priority programs automatically at set times and frequencies. It is installed with Priority.
- **Define TTS Tasks**: the form where scheduled tasks are set up (*System Management > System Maintenance > Tabula Task Scheduler*).
- **TTSPROCESSES**: a system constant that sets how many TTS tasks may run at the same time (0 = unlimited).
- **Run Entity (Advanced)**: a tool (on the *Run* menu in the web interface, *Tools* menu in Windows) that developers use to run a procedure in debug mode.

## Common problems

### 1. Procedure runs but "nothing happens"
**Symptoms:** The user runs the program from the menu. It finishes without an error, but no report, no document, and no change appears.
**Likely cause:** Common reasons: (a) the input does not match any records (wrong dates, wrong company); (b) **data permissions**: since version 22.1, a user can only run a program for records in the input that they have data permissions for; (c) the procedure runs in the **background**, so the result is not on screen yet; (d) the procedure loads data through an interface and the lines failed, so errors went to the **Load Errors** report instead of the screen.
**Check and fix:**
1. Ask for a screenshot of the input screen. Run again with a simple, known case (one document, one customer).
2. Ask a user with full rights (or the administrator) to run it with the same input. If it works for them, check the user's data permissions.
3. Ask whether a result might come later (background run). Wait and check the target screen again.
4. If the procedure creates or updates records (for example creates orders), open the **Load Errors** report. Each user sees only the errors from their own run.
**How to confirm it's fixed:** The expected report, document or change appears.
**Sources:**
- [Procedures (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Procedures)
- [Priority Release Notes v22.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), section "Procedures" (Background Execution)](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 2. Procedure stops with an error message
**Symptoms:** A message appears and the procedure stops.
**Likely cause:** Procedures run checks and show messages defined by the developer. A custom procedure may have a bug. **Unverified — check in your environment:** the meaning of the specific message; there is no public list of all procedure messages.
**Check and fix:**
1. Get the **exact** message text (a screenshot) and the procedure name from the menu.
2. Check whether the message tells the user what to fix (missing data, wrong status) and try again with corrected input.
3. If the procedure is custom (customer-specific, usually with a four-letter prefix) or the message is unclear, pass it to the developer. The developer can run it in debug mode: in the web interface, *Run > Run Entity (Advanced)*, then `PROCNAME.P -trc debug_file`. Debug commands do not work while the DEBUGRESTRICTED system constant is 1, which is the default on new systems (from version 23.0).
**How to confirm it's fixed:** The procedure finishes without the message.
**Sources:**
- [Debug Tools (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Procedures (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Procedures)

### 3. User cannot see or run a procedure
**Symptoms:** The program is not in the user's menu, or the user gets a permission message.
**Likely cause:** Access depends on the user's privileges and the module the entity belongs to. Data permissions also limit the input.
**Check and fix:**
1. Ask for the exact program name and where the user expected to see it.
2. Ask the administrator to check the user's privileges (for example in the *Privilege Explorer*).
3. **Unverified — check in your environment:** whether the program belongs to a module the customer has licensed.
**How to confirm it's fixed:** The user sees the program and it runs.
**Sources:**
- [Reports (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Reports)
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)
- [Priority Release Notes v22.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)

### 4. Scheduled task (TTS) did not run at all
**Symptoms:** A nightly program or report did not run. No data, no email.
**Likely cause:** The task setup in *Define TTS Tasks* is incomplete or inactive, or the scheduler itself is inactive.
**Check and fix:**
1. Open *Define TTS Tasks* (*System Management > System Maintenance > Tabula Task Scheduler*) and find the task.
2. Check that **Active** is flagged.
3. Check **Procedure to Run** and **Command**. If two entities have a similar name, the *Type* may need to be set by hand (P for procedure, R for report).
4. Check the time: **Start Time/Run Time**. For several runs a day, also **End Time** and **Frequency (Mins.)**.
5. Check the days: **Every Day**, or the sub-level for specific weekdays or days of the month.
6. Check **Company**. To run in more companies, they must be in the *Companies for Task* sub-level.
7. If the scheduler is inactive, users with the right privileges (such as the system administrator) get a notification when they log in. Ask the administrator whether they saw it.
**How to confirm it's fixed:** The task runs at the next scheduled time.
**Sources:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)

### 5. TTS task runs late, is skipped, or is cut off
**Symptoms:** The task starts at a different time than expected, sometimes does not start, or stops in the middle.
**Likely cause:** Several settings in *Define TTS Tasks* affect this:
- The scheduler may deviate from the exact time. **Run on Round Hours** forces the nearest round hour (17:15 becomes 17:00).
- By default the same task will not start again while the previous run is still going. **Parallel Execution** allows it.
- **Max Time (Seconds)** ends a task that runs too long (0 = no limit).
- The **TTSPROCESSES** system constant limits how many tasks run at once. Extra tasks wait in a queue.
**Check and fix:**
1. Check these four settings for the task.
2. If a task is cut off, ask whether Max Time is too short for the data.
3. If many tasks are scheduled at the same time, ask the administrator about TTSPROCESSES, or spread the times.
**How to confirm it's fixed:** The task starts and finishes as expected for a few days.
**Sources:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)

### 6. TTS task runs with the wrong input (wrong dates, wrong customers)
**Symptoms:** The scheduled report or program runs, but for the wrong period or wrong records.
**Likely cause:** From version 21.0 this works differently on cloud and on local installations. **Priority Cloud:** the input is saved with the *Define Input for Task* action. **Local installations:** the scheduler uses the input last used by the user set in the task, as of the time the task was recorded. Fixed dates in the input never move forward.
**Check and fix:**
1. Ask whether the customer is on Priority Cloud or a local installation.
2. Cloud: open the task and run *Define Input for Task* from the Actions menu, then enter the correct input.
3. Local: check which user is set for the task's input. To update it, run *Refresh Task Input by User* from the Actions menu.
4. Use relative values (for example "start of the quarter to today") instead of fixed dates.
**How to confirm it's fixed:** The next run uses the right period and records.
**Sources:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)

### 7. TTS emails or reminders are not sent
**Symptoms:** The task runs, but the report or the start/end notice is not received. BPM reminder emails do not go out.
**Likely cause:** Recipients are not set, or outgoing mail for the scheduler is not set up. For time-based BPM reminders (the *Send reminders about document status* program), an outgoing mail method other than MS-Outlook (for example Gmail or another server) must be defined.
**Check and fix:**
1. In the task, check **User for E-mail**, **Mail at Run Start** and **Mail at Run End**.
2. In the *More Parameters* sub-level, check **Message Recipient** and **Recipient Type-Msgs**. For a document printout, check **Print Format**. For an HTML report, **Send as PDF** sends it as a PDF.
3. For BPM reminders, the administrator sets mail under *Mail > Mail Options > Other Servers* (or the Gmail option), fills in the server user and password, and uses **Send Test Message**.
**How to confirm it's fixed:** The test message and the next scheduled email arrive.
**Sources:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)

### 8. It works when I run it, but not when the TTS runs it
**Symptoms:** The user runs the procedure by hand and it works. The scheduled run fails or gives a different result.
**Likely cause:** A procedure can behave differently when run by the scheduler. Developers can check a system variable (:FROMTTS) to change behaviour only for scheduled runs, for example to set default input. Input and company also differ (see problems 4 and 6). Errors from a load in a scheduled procedure are not seen on any screen unless the procedure sends the error report by email.
**Check and fix:**
1. Compare the input and company of the manual run and the scheduled task.
2. If the procedure is custom, ask the developer whether it handles scheduled runs differently, and whether it emails the error report.
**How to confirm it's fixed:** The scheduled run gives the same result as the manual run.
**Sources:**
- [Priority SDK (PDF), the :FROMTTS variable and section "Running a Report and Sending it by E-mail"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)

### 9. New company is missing recommended scheduled programs
**Symptoms:** A new company was opened, and the customer asks which programs should be scheduled.
**Likely cause:** From version 23.1, when a company is opened, recommended programs to run in the TTS are updated automatically as part of the *Update Basic Data* program, based on localization. This only applies to countries where Priority Software maintains basic initialization data.
**Check and fix:**
1. Ask which country/localization the company uses.
2. Check *Define TTS Tasks* for the new company. **Unverified — check in your environment:** which programs are on the recommended list for that country.
**How to confirm it's fixed:** The needed tasks exist and are Active for the new company.
**Sources:**
- [Priority Release Notes v23.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)

## What to ask the customer
- Exact name of the program as shown in the menu. Is it standard or custom (built by a partner)?
- Screenshot of the input and of any message, with the exact text.
- Does it fail for one user or for everyone? Does the administrator get the same result?
- Did it work before? What changed (upgrade, new user, new company, new permissions)?
- Is it run by hand or by the TTS? If TTS: task name, expected time, and when it last ran.
- Cloud or local installation? Web or Windows client? Priority version?
- For scheduled emails: who should receive them, and is mail working for other things?

## When to escalate
- **To the partner or developer** for custom procedures, unclear error messages, procedures that behave differently under the TTS, and debug runs. Attach the procedure name, input screenshot, exact message and time of the run.
- **To the system administrator** for privileges, data permissions, *Define TTS Tasks* settings, the TTSPROCESSES constant, and the "scheduler inactive" notice.
- **To IT** if the scheduler service is down on a local server, or outgoing mail does not work.
- **To Priority support** if a standard procedure fails with normal input, or the scheduler stays inactive on Priority Cloud. Attach version, steps and screenshots.

## Sources
- [Procedures (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Procedures)
- [Reports (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Reports)
- [Debug Tools (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF)](https://cdn.priority-software.com/docs/PrioritySDK.pdf)
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)
- [Priority Analytics SOP (PDF)](https://cdn.priority-software.com/docs/SOP_Analytics_23_1_E.pdf)
- [Priority Release Notes v22.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority Release Notes v23.1 (PDF)](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
