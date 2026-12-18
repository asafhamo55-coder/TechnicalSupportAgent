---
title: Error and warning messages: troubleshooting guide
area: error-messages
language: en
category: Error messages
interface: any
---

# Error and warning messages: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Priority shows messages when something is wrong or needs attention. An **error** stops the action; a **warning** lets the user continue. Most messages are not "bugs": they are checks written into Priority's screens and programs (or into the customer's own customizations and business rules) that protect the data. Your job is to read the message carefully, find out where it comes from (standard Priority, a custom development, a business rule, or an import), and send it to the right person. Some processes, like data imports, do not show errors on screen but write them to a report such as **Load Errors**.

## Key terms
- **Error message (ERRMSG)**: shown when a check fails; it stops the action, so the user cannot continue. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **Warning message (WRNMSG)**: shown when a check fails, but the user can continue after reading it. A system manager can turn any warning into an error with the *Privilege Explorer*. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **Trigger**: a piece of logic in a screen that runs when a field or row changes or is saved. Most screen messages come from triggers. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **Message number**: each message has a number; custom messages use numbers greater than 500. Message text is stored in *Form Generator* sub-levels (FORMMSG), trigger text forms (TRIGMSG, TRIGCLMSG) or GENMSG. ([Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings))
- **Procedure messages**: programs (procedures) show messages too. PRINTERR shows an error and stops the procedure; PRINTCONT and WRNMSG let the user choose to continue or stop. ([Procedure Message Display](https://prioritysoftware.github.io/sdk/Procedure-Messages))
- **Load Errors (INTERFACEERR)**: the report that lists errors from data loads (form loads / interfaces). ([Executing the Form Load](https://prioritysoftware.github.io/sdk/Execute-FormLoads))
- **Debug file**: a file that records every step of a form, procedure or interface, made with the `-trc` option. ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools))

## Common problems

### 1. User is blocked by a message and cannot save
**Symptoms:** "I get a message and it won't let me save / continue."
**Likely cause:** An error (ERRMSG) check failed. Errors halt the action by design; warnings let the user continue. If the user is blocked by something that used to be a warning, a system manager may have converted it to an error with the *Privilege Explorer*.
**Check and fix:**
1. Ask for the **exact text** and a screenshot. Note the screen name and the field the cursor was on.
2. Read the message as an instruction: it usually says what value is missing or wrong. For example, the developer portal shows a message "Specify 'N' or 'Y' as the default value..." returned for an invalid value.
3. If the message contains a clickable link to a screen or report, follow it. In error messages, entity references are clickable links; in warnings they are plain titles.
4. Try with correct data. If the message still appears, decide: standard Priority behaviour, or custom (see problem 3).
**How to confirm it's fixed:** The record saves with the corrected data.
**Sources:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)

### 2. A warning keeps popping up and the user wants it gone
**Symptoms:** "Every time I save I get a warning, I click OK and it saves."
**Likely cause:** A warning (WRNMSG). It is informational; the user can continue.
**Check and fix:**
1. Explain what the warning checks, based on its text.
2. If the customer wants to change it (remove it, or make it blocking), this is a configuration/development request. A system manager can convert warnings into errors via the *Privilege Explorer*. Removing a warning from custom code is developer work.
3. **Unverified — check in your environment:** whether the warning comes from a business rule the customer defined (Business Rules in the Automations Hub). Ask the system manager.
**How to confirm it's fixed:** The customer understands the warning, or the change is made by the right person.
**Sources:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)

### 3. Is the message standard Priority or from a customization?
**Symptoms:** An unfamiliar message, often in a different style or language, on a screen that has custom fields or programs.
**Likely cause:** Custom messages are added by developers with numbers greater than 500, in the same message forms as standard ones.
**Check and fix:**
1. Ask whether the customer has private developments on this screen and when they were last changed.
2. Try the same action in a test company or as a user without the custom process, if possible.
3. Send to the partner/developer with: message text, screen, field, and steps. The developer can find the message by its number in FORMMSG/TRIGMSG/TRIGCLMSG or GENMSG.
**How to confirm it's fixed:** The developer confirms the source and fixes the logic or the message text.
**Sources:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)

### 4. The message text looks wrong: "There is no message number X for Y form"
**Symptoms:** Instead of a normal message, the user sees text like "There is no message number X for Y form (appears in Z trigger)."
**Likely cause:** A trigger refers to a message number that has no text. The form preparation process records this in the **Warnings Report**. If the form is still loaded, users see that text instead of the intended message. Usually caused by a customization.
**Check and fix:**
1. Copy the text exactly; it names the message number, the form and the trigger.
2. Send it to the developer. They need to add the missing message text and prepare the form again.
**How to confirm it's fixed:** The proper message text appears.
**Sources:**
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Trigger Errors and Warnings](https://prioritysoftware.github.io/sdk/Trigger-Errors)

### 5. A screen will not open after a change ("form preparation" fails)
**Symptoms:** After a developer changed a screen, it does not open, or the system says the form could not be prepared.
**Likely cause:** "Form preparation will fail if any major trigger errors are encountered", such as SQL syntax errors, references to forms/columns/triggers that do not exist, or ERRMSG/WRNMSG using a message number not defined for that form.
**Check and fix:**
1. Note the screen name and when it last changed.
2. Send to the developer. From v25.0 there are new reports and an error log form in the *Form Preparation* program to analyze such errors.
**How to confirm it's fixed:** The screen opens normally.
**Sources:**
- [Trigger Errors and Warnings](https://prioritysoftware.github.io/sdk/Trigger-Errors)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 6. A data import ran but records are missing (Load Errors)
**Symptoms:** "I ran the import and only part of the data came in", with no clear message on screen.
**Likely cause:** Lines that failed are written to the ERRMSGS table and shown in the **Load Errors** report (INTERFACEERR). Each user sees only messages from their own load. Lines that loaded successfully are marked LOADED = Y.
**Check and fix:**
1. Ask the user who ran the load to open the **Load Errors** report (errors are per user). The load itself is run with the *Load Data* program from the *Form Load (EDI)* menu.
2. Each line in the report shows the load line that caused the error and the message. Fix the source data.
3. Use **Reload**: it reruns only records not yet marked LOADED = Y.
4. Note: if the developer used the `-stackerr` option, errors go to a different table and the Load Errors report will not show them; ask the developer.
**How to confirm it's fixed:** Load Errors is empty after reload and all records exist.
**Sources:**
- [Executing the Form Load](https://prioritysoftware.github.io/sdk/Execute-FormLoads)

### 7. A program stops with an error message
**Symptoms:** A procedure (program) shows a message and stops, or asks "continue?".
**Likely cause:** PRINTERR "causes procedure failure"; PRINTCONT and WRNMSG let the user choose to stop or continue. From v25.1, reports that run longer than the MAXREPTIME system constant stop automatically and the user gets a message; v24.1 added TIMEOUTPROC to limit program run time.
**Check and fix:**
1. Copy the message text and the program name, and the input values used.
2. If the message is about data (missing input, wrong date range), correct the input and run again.
3. If it is about time, narrow the input or ask the system manager about MAXREPTIME/TIMEOUTPROC.
**How to confirm it's fixed:** The program finishes.
**Sources:**
- [Procedure Message Display](https://prioritysoftware.github.io/sdk/Procedure-Messages)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

### 8. Errors that are not shown on screen (logs)
**Symptoms:** Something fails in the background (scheduled job, webhook, API) and no one saw a message.
**Likely cause:** Background processes write to logs instead.
**Check and fix:**
1. **Webhooks:** *System Management > System Maintenance > Periodic Maintenance > BPM Maintenance > Webhook - Error Log* (v26.0+). Errors are kept for 7 days. ([Webhooks](https://prioritysoftware.github.io/webhooks))
2. **API calls:** errors from screens are returned in the response (InterfaceErrors). Ask the integrator for the full response. ([Modifying Data](https://prioritysoftware.github.io/restapi/modify/))
3. **Server log:** Priority can write a log configured in the `[Log]` section of tabula.ini, with severity levels from debug to fatal. This is set up by IT/developer. ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools))
4. **Slow queries:** from v25.1, queries slower than the HEAVYQUERY constant are shown in the *Queries in Process* form. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
**How to confirm it's fixed:** The log shows no new errors after the fix.
**Sources:**
- [Webhooks](https://prioritysoftware.github.io/webhooks)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. The developer asks for a debug file
**Symptoms:** The partner asks you to "run it with debug" to reproduce.
**Likely cause:** Not a fault; it's the main tool to trace where an error comes from.
**Check and fix:**
1. Windows interface: *Tools* menu; web interface: *Run* menu, then *Run Entity (Advanced)*. Add `-trc <debug_file>` to the command, for example `FORM_NAME -trc <file>` in the web.
2. Debug commands fail when the DEBUGRESTRICTED system constant is 1, the default on fresh installs. The system manager must set it to 0 first.
3. Send the debug file to the developer. Do not change other settings.
**How to confirm it's fixed:** The developer receives a usable debug file.
**Sources:**
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)

## What to ask the customer
- The **exact** message text (copy-paste, not retyped) and a screenshot showing the screen title.
- Error (blocked) or warning (could continue)?
- Which screen/program, which field, which record (document number), what action (save, status change, print, import)?
- One user or everyone? Does it happen with another record?
- Web interface or Windows? Priority version?
- Did anything change recently: upgrade, new customization, new business rule, new privileges?
- For imports: did you open the Load Errors report as the same user who ran the load?

## When to escalate
- **To the partner/developer:** custom messages (numbers over 500 / private screens), "There is no message number..." texts, form preparation failures, debug files, `-stackerr` loads. Attach exact text, screen, steps, version and debug file if available.
- **To the customer's system manager:** privileges, converting warnings to errors (Privilege Explorer), constants (DEBUGRESTRICTED, MAXREPTIME, TIMEOUTPROC, HEAVYQUERY), business rules.
- **To Priority support:** a standard screen giving an error that does not match the data, with no customizations involved. Attach text, screenshots, steps and version.
- **To IT:** server log configuration in tabula.ini and server-level errors.

## Sources
- [Error and Warning Messages](https://prioritysoftware.github.io/sdk/Errors-and-Warnings)
- [Trigger Errors and Warnings](https://prioritysoftware.github.io/sdk/Trigger-Errors)
- [Procedure Message Display](https://prioritysoftware.github.io/sdk/Procedure-Messages)
- [Executing the Form Load](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [Webhooks](https://prioritysoftware.github.io/webhooks)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
