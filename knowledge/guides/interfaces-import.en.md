---
title: Interfaces and data import: troubleshooting guide
area: interfaces-import
language: en
category: Interfaces & import
interface: any
---

# Interfaces and data import: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Priority can bring data in from files, and send data out to files, using "interfaces". The most common kind is a **form load** (also called a form interface or EDI interface). It puts records into a normal Priority screen, such as Sales Orders, as if a person typed them in. That means all the normal checks run, and a bad line is rejected with an error. A second tool, the **table load**, reads a tab-separated text file into a temporary "interim" table. A form load often moves the data from there into the real screen. Most import problems come down to four things: the file is in the wrong place, the file is in the wrong format, the data breaks a business rule, or nobody looked at the error report.

## Key terms
- **Form load / form interface (INTERFACE program)**: a mapping between a Priority screen and a file or load table. It is used to import records into a screen and to export them. It is defined in the *Form Load Designer* form under *System Management > Database Interface > Form Load (EDI)*.
- **Load Data**: the program on the *Form Load (EDI)* menu that runs a form load. You choose **Load** (import), **Reload** (try again) or **Upload** (export).
- **Load Errors report (INTERFACEERR)**: the report that lists errors from a form load. Each user sees only the messages from their own load.
- **Table load (DBLOAD)**: reads a tab-delimited text file into an interim table. It is defined in the *Characteristics for Download* form under *System Management > Database Interface > Table Load (Interfaces)*, and run with the *Download a File* program on the same menu.
- **Download Messages report (DBLOADERRS)**: the error report for table loads.
- **LOADED flag**: a column in the load table. It shows whether a line was loaded successfully ("Y").
- **system/load folder**: the default server folder where Priority looks for load files.
- **EXL2TXT**: a utility that converts an Excel (.xlsx) file to a tab-delimited text file so a table load can read it.
- **Dynamic interface**: from version 21.0, you can load or export data without first defining an interface. You give the form name and the file (XML or JSON).

## Common problems

### 1. "The load ran, but some lines (or all lines) are missing"
**Symptoms:** The customer ran an import. Some records appear, others do not. Or nothing appears, and maybe there was no clear message.
**Likely cause:** A form load behaves like a user typing data, so the screen's normal checks run on every line. If a check fails, that line fails. Errors are not shown in a pop-up. They go to the **Load Errors** report. Also, if the *Do Not Skip Lines* option is blank, loading of that record type stops at the first error. So one bad line can stop all the lines after it.
**Check and fix:**
1. Ask the customer to open the **Load Errors** report (INTERFACEERR). It is often linked to the same menu as the load. The person who ran the load must open it, because each user sees only their own messages.
2. Read the message for each failed line. A typical example from the SDK: an order item failed because the Part Number was not found in the Part Catalogue.
3. Fix the cause in Priority (for example, open the missing part) or fix the data in the load table or file.
4. Run **Load Data** again and choose **Reload**. Reload only processes lines whose LOADED column is not "Y", so lines that already loaded are not created twice.
5. If one error should not stop the other lines, ask the person who built the interface to check the *Do Not Skip Lines* option in the *Form Load Designer*.
**How to confirm it's fixed:** After Reload, the Load Errors report is empty (or shows only expected warnings), and the missing records now appear in the target screen.
**Sources:**
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), section "Dealing With Errors and Reloading"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 2. "Warnings stop my import" or "the load ignores rules it should apply"
**Symptoms:** Lines fail on something that is only a warning when a user types it by hand. Or the opposite: a business rule or BPM rule that blocks users does not block the load.
**Likely cause:** Two load settings cause this. If *Ignore Warnings* is blank, warnings are treated as errors. Also, when a load runs from code, Business Rules Generator and BPM rules are bypassed unless the `-enforcebpm` option is used.
**Check and fix:**
1. In the *Form Load Designer*, check the *Ignore Warnings* option for this interface.
2. If the load is run from a procedure, ask the developer which options it uses: `-w` ignores warnings, `-W` shows warnings in the Load Errors report even when they are ignored, and `-enforcebpm` applies business rules and BPM.
3. Changing these settings is a development change. Pass it to the partner or developer and include the Load Errors output.
**How to confirm it's fixed:** Run a small test file. Warnings and rules now behave as the customer expects.
**Sources:**
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)

### 3. "The load can't find my file"
**Symptoms:** The load ends at once with nothing loaded. Or it loads an old file instead of the new one.
**Likely cause:** If no file is given, the program looks in the **system/load** folder. If the *Sub-directory?* option is flagged (the default for file loads since version 19), it looks in the current company's sub-folder inside system/load. If a path is written in the file name, that option is ignored. For table loads, the file name must match the load name in the *Characteristics for Download* form.
**Check and fix:**
1. Find out which company the customer ran the load from. With *Sub-directory?* flagged, the file must be in that company's folder under system/load.
2. In the *Form Load Designer* (or *Characteristics for Download* for table loads), check the *File Name* and the *Sub-directory?* flag.
3. Make sure the file name matches exactly. For table loads, the name can be up to 20 characters: only letters, digits and underscores, starting with a letter.
4. If the customer is on Priority Cloud and cannot reach the server folder, **Unverified — check in your environment:** how files are uploaded to the load folder on cloud. Ask the partner or Priority support.
**How to confirm it's fixed:** The load runs and the Load Errors or Download Messages report shows real line results, not "file not found".
**Sources:**
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)

### 4. "I loaded an Excel file and it didn't work"
**Symptoms:** The customer saved data in Excel and tried to load it. Nothing loads, the data is scrambled, or only part of the workbook is loaded.
**Likely cause:** Table loads need a **tab-delimited text file**, not an Excel file. Form loads read fixed-width, tab-separated (TSV), XML or JSON files. Excel must be converted first, for example with the EXL2TXT utility. EXL2TXT converts **only the first sheet** of the workbook. A CSV (comma) file is not a TSV file. The SDK suggests a filter that turns commas into tabs, but this breaks if the data itself contains tabs.
**Check and fix:**
1. Ask exactly what file was used: .xlsx, .csv or .txt, and how many sheets it has.
2. If it is Excel: make sure the data is on the **first** sheet, or save it as tab-delimited text.
3. If it is CSV: ask whether the interface expects tabs. If it does, save the file as tab-delimited text instead.
4. Check that the columns are in the order the interface expects. For TSV files, Priority maps each field by its column number.
5. Note: from version 21.0, "dynamic" interfaces can load a file with only the form name and the file, but they support JSON and XML files, not Excel.
**How to confirm it's fixed:** A small test file loads and the values appear in the right fields.
**Sources:**
- [Priority Release Notes v21.0 (PDF, hosted copy on a partner site)](https://www.eshbelsaas.co.il/eshbel/primail/library/Release_Notes_v21_0_E.pdf)
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Priority SDK (PDF), section "Converting an Excel File to a Tab-delimited Text File for DBLOAD"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 5. Hebrew or other non-English text comes in as gibberish
**Symptoms:** Names or descriptions show as "????" or strange characters after import. Or an exported file looks wrong in another program.
**Likely cause:** Priority's interface tools read **ASCII** or **Unicode (UTF-16)** files and detect which one is used. A file saved in another encoding (for example UTF-8) may not be read as expected. **Unverified — check in your environment:** whether your version accepts UTF-8 input. On export, the default encoding is Unicode (UTF-16) according to the SDK PDF, but the Table Loads page says ASCII. Export options include `-o` (ASCII), `-ou` (UTF-16) and `-ou8` (UTF-8).
**Check and fix:**
1. Ask how the file was created and saved. In Excel or Notepad, try "Unicode Text" / UTF-16 and load a small test.
2. For exports, ask the developer which encoding option the load uses, and what the receiving system expects.
**How to confirm it's fixed:** Hebrew text appears correctly in the target screen after a test load.
**Sources:**
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), section "Load Data from a File or Export Data to a File"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 6. Dates or numbers load wrong (day and month swapped, decimals shifted)
**Symptoms:** 03/04 becomes April 3 instead of March 4. Prices are 100 times too big or too small. Or lines fail with a type error.
**Likely cause:** For fixed-width and TSV files, decimal places can be set with *Digits After Decimal*. If the file has no decimal point and this is set wrong, numbers shift. For exports and XML/JSON tags, a *Date Format* can be set (for example MMDDYY or MM/DD/YY). Priority shows dates in American (MM/DD/YY) or European (DD/MM/YY) style depending on the language in use. The `-v` option checks the file structure and stops the load if value types don't match.
**Check and fix:**
1. Compare one problem line in the file with how it looks in Priority.
2. Ask the developer to check *Digits After Decimal* and *Date Format* in the interface definition.
3. **Unverified — check in your environment:** which date format your import interface expects for incoming files. Make the file match it (for example, always use the same day/month order).
**How to confirm it's fixed:** A test line with a day above 12 (for example the 25th) loads with the correct date, and a test price loads with the correct decimals.
**Sources:**
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Priority SDK (PDF), sections "Load Data from a File" and "Date Displays"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

### 7. Load fails on documents of a user who left
**Symptoms:** An interface that updates existing documents fails only on some records. Those records belong to a user who is no longer active.
**Likely cause:** Interfaces error when they update documents assigned to inactive users.
**Check and fix:**
1. Check who the failing documents are assigned to.
2. Ask the system administrator to reassign those documents to an active user with the standard system tools, then Reload.
**How to confirm it's fixed:** Reload succeeds for those lines.
**Sources:**
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)

### 8. Table load errors: "the interim table is empty" or "the old errors are gone"
**Symptoms:** A table load ran, but the interim table is empty or partial. The error report shows nothing useful.
**Likely cause:** Table load messages are in the **Download Messages** report (DBLOADERRS), not in Load Errors. Messages from the previous run are deleted each time the load runs (unless the `-N` option is used). Failed lines can be written to a separate file with the `-E` option.
**Check and fix:**
1. Open the Download Messages report **right after** the load, before anyone runs it again.
2. Check that the file has all unique key columns of the target table, with identical names, if it is an automatic load.
3. Fix and run *Download a File* again from the *Table Load (Interfaces)* menu.
**How to confirm it's fixed:** Download Messages is clean and the interim table has the expected number of lines.
**Sources:**
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)

### 9. A scheduled import stopped running
**Symptoms:** An automatic import that ran every night has stopped. No new data arrives.
**Likely cause:** Automatic loads are usually run by the Tabula Task Scheduler (TTS). See the Procedures guide for TTS checks. Errors from a load run by the TTS are not seen by anyone unless a procedure sends the error report by email.
**Check and fix:**
1. Check the task in *Define TTS Tasks* (*System Management > System Maintenance > Tabula Task Scheduler*): is it Active, and is the company correct?
2. Run the Load Data program by hand once and read the Load Errors report.
**How to confirm it's fixed:** The next scheduled run loads new data.
**Sources:**
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)
- [Priority SDK (PDF), section "Running a Report and Sending it by E-mail"](https://cdn.priority-software.com/docs/PrioritySDK.pdf)

## What to ask the customer
- Which interface or menu item did you run (its title as shown in the menu)? Was it Load, Reload or Upload?
- Which company were you logged in to when you ran it?
- What file did you use (.xlsx, .csv, .txt, .xml, .json)? How many sheets? Can you send a small sample with 2-3 lines (no sensitive data)?
- How many lines were in the file and how many arrived in Priority?
- Did you open the Load Errors report (or Download Messages for table loads)? Please send a screenshot of it.
- Did this interface work before? What changed (new file source, new Excel version, Priority upgrade, new user)?
- Web or Windows client? Cloud or on-premise? Priority version?
- Does it run by hand or on a schedule (TTS)?

## When to escalate
- **To the partner or developer** when the fix needs a change in the interface definition (*Form Load Designer*, *Do Not Skip Lines*, *Ignore Warnings*, date or decimal settings, file name or path), or when the load is run from custom code. Attach: interface name, sample file, Load Errors screenshot, number of lines expected and loaded.
- **To the partner or developer** if a debug run is needed. Form loads can run with `-debug` and a debug file, but debug tools do not work while the DEBUGRESTRICTED system constant is 1 ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)).
- **To IT** if the file cannot be put into the system/load folder (folder access, network share, file permissions).
- **To Priority support** if a standard interface fails with a system error that is not a data problem, with the exact error text, version and steps.

## Sources
- [Form Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Form-Loads)
- [Executing the Form Load (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Execute-FormLoads)
- [Table Loads (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Table-Loads)
- [Loading from/to Plain Text File (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Load-Plain-Text)
- [Debug Tools (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Priority SDK (PDF)](https://cdn.priority-software.com/docs/PrioritySDK.pdf)
- [Tabula Task Scheduler (PDF)](https://cdn.priority-software.com/docs/Pri_Scheduler21_E.pdf)
- [Priority Release Notes v21.0 (PDF, hosted copy on a partner site)](https://www.eshbelsaas.co.il/eshbel/primail/library/Release_Notes_v21_0_E.pdf)
