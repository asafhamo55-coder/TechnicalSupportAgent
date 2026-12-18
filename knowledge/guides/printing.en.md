---
title: Printing and print forms: troubleshooting guide
area: printing
language: en
category: Printing
interface: any
---

# Printing and print forms: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
In Priority, a "document" is a special kind of report that is printed or sent to people outside the company, such as a price quote, an order confirmation or an invoice. When a user prints a document, a dialog box opens where they choose how to output it: print, display, mail, PDF and so on. The look of a document comes from its print format, which can be changed with the Design Tool, or from a Word template that the company designs in Microsoft Word. Most printing tickets are about one of three things: the wrong layout or language, an option that does nothing, or a document that does not reach the printer or the customer.

Note on sources: the detailed step-by-step guide below comes partly from the Priority 18.1 User Guide (2017, Windows interface era). Screens in current web versions may look different, but the option names are mostly the same.

## Key terms
- **Document**: a report whose printout is sent to customers, vendors or other outside recipients, for example a customer invoice.
- **Print format**: a version of a document's layout (for example Standard Format, Detailed Format). The user picks the format in the dialog box when printing.
- **Design Tool**: the screen where an authorized user hides, renames, re-orders and restyles the parts of a print format.
- **Word template**: a Microsoft Word template file (.dotx) with Priority data fields (XML tags) inside it. Priority fills in the fields when printing.
- **Design Word Template / Word Template Design tool**: the tool where Word templates are cloned, downloaded, uploaded and created.
- **Print/Send Options**: the dialog box with the output choices (Print, Display, Mail, Automatic Mail, PDF, Quick Print, include attachments).
- **Document Design permission**: a flag in the User Permissions form that allows a user to design reports, documents and Word templates.
- **PRINTFORMAT**: an internal table that remembers the last print format each user used for each document.
- **Quick Email**: a print option that sends the document straight to the contact in the document, using the contact details in Priority.

## Common problems

### 1. "I changed the design, but the printout still looks the old way"
**Symptoms:** The customer edited a print format or a Word template, but the printed document did not change, or it changed for one user and not for another.
**Likely cause:** One of these:
- The user is printing a different print format (or a different Word template) from the one that was edited. Priority remembers the last format each user chose for each document, so each user can land on a different format.
- The edited Word template was not saved as a .dotx template file, or it was not uploaded back to Priority.
- The company works in more than one language. Documents and reports must be designed separately in each language.
- A custom field was added to the print format, but the existing system Word template does not offer it.
- The document was built by a developer, and the developer did not regenerate the document after a design change.
**Check and fix:**
1. Ask the user to print again and look carefully at which print format (or template) is selected in the dialog box. The user chooses the format in the dialog box that opens after input. Select the format that was edited.
2. For Word templates: open the document printout from the menu, click **Design** and then **Design Word Template**. Check that the edited template is in the list. If the user edited a downloaded copy, they must save it as a Word Template (.dotx) and then click **Upload** in the Word Template Design tool.
3. If the company prints in several languages, check that the same change was made in each language.
4. If a newly added custom field does not appear as a tag in Word: the SOP says a privately added field is not available when editing an existing system template. Create a new template, or duplicate (clone) an existing one, and the field will appear.
5. To undo design changes on a report format, the 18.1 User Guide describes right-clicking the format name in the Design Tool and choosing **Restore Defaults**.
6. If a developer built the document: the developer must rerun the **Create HTML Page for Step** action after any design change. Pass this to the developer or partner. Do not try to do it yourself.
7. From version 24.0, print defaults per language for Price Quotations, Sales Orders and Purchase Orders are set in the **Default Printing Definitions** form. Defaults for inventory and financial documents moved to the **Financial Documents** and **Inv. Transaction Documents** forms. A customer who upgraded to 24.0 may need to redefine these.
**How to confirm it's fixed:** Print the same record with the edited format/template selected, using Display, and compare it to the expected layout. Repeat as a second user.
**Sources:**
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)
- [Documents (Priority SDK)](https://prioritysoftware.github.io/sdk/Documents)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 2. "I don't see the Design option" or "Design Word Template is missing"
**Symptoms:** The user cannot open the Design Tool or the Word template designer for a document.
**Likely cause:** The user does not have the Document Design permission.
**Check and fix:**
1. Ask the system manager to open the **Users** form and retrieve the user.
2. Go to the **User Permissions** sub-level form and flag the **Document Design** field.
3. Warn the customer: the 18.1 User Guide says report customizations affect all users in all companies in the system. Suggest they duplicate a format and change the copy, rather than changing the original.
**How to confirm it's fixed:** The user re-enters the document printout, and **Design** > **Design Word Template** is now available.
**Sources:**
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 3. "Nothing happens when I print" (web interface)
**Symptoms:** In the web interface, the user clicks Print or Display and no document appears, or the browser shows a blocked pop-up message.
**Likely cause:** The browser is blocking the window that holds the document, the browser is not supported, or the PC is missing a PDF reader.
**Check and fix:**
1. **Unverified — check in your environment:** that Priority's web interface opens printouts in a new window or tab that a pop-up blocker can stop. If the user's browser shows a blocked pop-up icon, allow pop-ups for the Priority site. In Chrome: click the **Pop-up blocked** icon in the address bar, choose **Always allow pop-ups and redirects from [site]**, then **Done**.
2. Check the browser. Priority 23.0 hardware requirements list the latest versions of Chrome, Firefox and Edge for Windows PCs, and the latest Safari for Mac.
3. Check that the latest Adobe Acrobat Reader is installed. It is listed in the same requirements for PC systems.
4. If the printout was produced by a custom (developer) program: the SDK notes that, because of browser limits, printing straight to a printer from such programs only works in "quick mode", which prints one copy to the default printer. Pass custom-program issues to the developer.
**How to confirm it's fixed:** The user prints again with **Display** and the document opens.
**Sources:**
- [Block or allow pop-ups in Chrome (Google)](https://support.google.com/chrome/answer/95472)
- [Priority Pro 23.0: Hardware and Supporting Systems](https://cdn.priority-software.com/docs/Pri_Hardware_23_0_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)

### 4. Word template printout fails, or the template designer does not work
**Symptoms:** The user cannot create or edit a Word template, the XML fields are missing in Word, or the letterhead repeats on every page.
**Likely cause:** Office is too old or not installed locally, the Word Developer tab is not enabled, or the template was designed without section breaks.
**Check and fix:**
1. Check the Office version. The Word template SOP assumes Microsoft Office 2013 or later (in Word: **File** > **Account**). The 23.0 hardware requirements also list MS-Office 2013 or above to populate Word documents, and note that not all Office 365 subscriptions include a desktop installation.
2. In Word, enable the Developer tab: **File** > **Options** > **Customize Ribbon**, flag **Developer**.
3. On the Developer tab, open **XML Mapping Pane** and choose the Priority document from the **Custom XML Part** list. The fields then appear and can be added with right-click > **Insert Content Control** > **Rich Text**.
4. To keep the letterhead only on page 1, the SOP says to add a **Section Break** and turn off **Same as Previous** in the next header.
5. Empty table rows: from 23.1, Word templates can automatically delete a whole table row that has no data (for example, an empty third address line). Version 24.0 extended this to a table inside another table. If empty rows still show, check the customer's version.
**How to confirm it's fixed:** Upload the template, print a real record with that template and check the fields and layout.
**Sources:**
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Priority Pro 23.0: Hardware and Supporting Systems](https://cdn.priority-software.com/docs/Pri_Hardware_23_0_E.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 5. Attachments are missing from the printout or email (or are sent by mistake)
**Symptoms:** The customer expected the record's attached files to go out with the document, or a private attachment was sent to a customer.
**Likely cause:** The include-attachments option was not selected, or the attachment is marked so that it is not sent.
**Check and fix:**
1. In the print dialog, check the option to include attachments ("Incl. Attachments" in partner documentation). It includes files linked to the record when printing or sending.
2. To keep one file out, the 18.1 User Guide says to flag the **Don't Send** column for that attachment in the original form. In 23.1 and later, the new Attachments window lets users tag an attachment as read-only, or as not to send out with the document.
3. If the document was built by a developer and attachments never appear, the SDK says the procedure needs the HTMLEXTFILES command to allow printing attachments. Escalate to the developer.
**How to confirm it's fixed:** Send a test document to an internal address and check which files arrive.
**Sources:**
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority quick user guide (Priority ERP partner, Australia)](https://www.priorityerp.com/pdfs/quickuserguide.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Documents (Priority SDK)](https://prioritysoftware.github.io/sdk/Documents)

### 6. Document prints in the wrong language
**Symptoms:** An invoice for a foreign customer comes out in Hebrew or English instead of the customer's language.
**Likely cause:** The language definitions or the template language are not set as expected.
**Check and fix:**
1. From 24.0, the printout language of programs that print by language definitions (such as **Print/Email by Lang. Definitions**) no longer depends on the user's interface language. Check that the customer's language and template are defined.
2. From 23.1, every new Word template can have a language. From 24.0, for e-invoices, a specific Word template can be chosen per contact or customer, and the template's language comes with it.
3. For HTML (non-Word) formats in a multi-language environment, the design must be done separately in each language.
**How to confirm it's fixed:** Print the document for that customer with Display and check the language.
**Sources:**
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 7. "Mail" or "Automatic Mail" from the print dialog does not send, or goes to the wrong person
**Symptoms:** The user chose a mail option when printing, but nothing was sent, or it went to the wrong contact.
**Likely cause:** The options behave differently, the contact has no email, or the user's mail setup is broken.
**Check and fix:**
1. Explain the options. **Mail** opens the Compose Mail form with the document attached (the user still has to send it). **Automatic Mail** sends to the designated contact without opening Compose Mail. **Quick Email** (22.0 and later) sends the document straight to the relevant contact using their details in Priority.
2. For automatic sending, the SDK says the document goes to the customer/vendor contact if one with an email exists, and otherwise directly to the customer/vendor. Check the contact's email address.
3. From 25.0, Quick Email also goes to the contact's **Additional Recipients** (sub-form of **Customer Contacts** / **Vendor Contacts**). Check that list if extra people receive it.
4. If no mail goes out at all, check the user's mail setup. See the Email guide.
**How to confirm it's fixed:** Send to an internal test contact and confirm it arrives.
**Sources:**
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)

### 8. Cannot print from a mobile device (cloud)
**Symptoms:** A cloud customer tries to print a document from a phone or tablet and nothing comes out.
**Likely cause:** The printer has no email address defined in Priority.
**Check and fix:**
1. From 23.1, when a cloud user prints from a mobile device, the document is sent to the printer by email. Define the printer's email address in the **Define Email Address for Printer** form.
2. This only works with a printer that can receive email. Ask the customer's IT to confirm the printer's email address.
3. For WMS mobile devices in the cloud, 25.0 added an integration with Printix (the **Add/Update Printix Cloud Printer** program and the **Printers** form).
**How to confirm it's fixed:** Print a test document from the device and check the printer.
**Sources:**
- [Priority 23.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 9. "The Fax option disappeared"
**Symptoms:** After an upgrade, users no longer see the fax option in print dialogs.
**Likely cause:** It was removed on purpose. The Hebrew 25.1 release notes say the "send by fax" option was removed from all print windows, and that all other options (print, display, send by email, send as quick email) work as before.
**Check and fix:** Explain the change. Suggest Mail, Automatic Mail or Quick Email instead.
**How to confirm it's fixed:** Not a fault. Close with the explanation.
**Sources:**
- [Priority 25.1 Release Notes (Hebrew)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)

### 10. Printing many documents at once is blocked or too large
**Symptoms:** A user tries to print many records at once and Priority asks them to choose input, or a cloud report says it is too big.
**Likely cause:** Built-in limits.
**Check and fix:**
1. From 23.0, documents can be built so that wide searches (*) are blocked and the user must choose the input. Ask the user to narrow the selection.
2. From 24.1, cloud users get a message if a report is larger than the system can generate (maximum 350 MB). Split the run into smaller date ranges.
**How to confirm it's fixed:** The smaller run completes.
**Sources:**
- [Priority 23.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

## What to ask the customer
- Which document (for example Order Confirmation, Invoice) and which print format or Word template did you select?
- Web interface or Windows client? Which browser and version? Cloud or on-premises?
- Priority version (some behaviour changed in 23.1, 24.0 and 25.1).
- Which output option did you choose: Print, Display, Mail, Automatic Mail, Quick Email, PDF?
- Does it happen to one user or everyone? One document or all documents?
- What changed recently: a design edit, a new template, an upgrade, a new PC or Office version?
- Exact error text and a screenshot of the print dialog with the selections visible.
- For Word templates: which Office version is installed locally?
- For language issues: what language is the customer/contact set to, and which language did the printout come out in?

## When to escalate
- **To the customer's Priority partner or developer:** custom documents (a document that was built or changed in the Procedure Generator), design changes that still do not show after the checks in problem 1, missing attachments in a custom document (HTMLEXTFILES), and any change that needs "Create HTML Page for Step". Attach: document name, format/template name, screenshots before and after, the record number used to test.
- **To Priority support:** a standard (unchanged) document that prints wrong for all users after an upgrade. Attach: version, document name, format, screenshot, steps to reproduce.
- **To the customer's IT:** printers that do not receive jobs, pop-up or browser policies, Office installation, printer email addresses for mobile printing. Attach: printer name, browser and version, error text.

## Sources
- [Customizing Word Templates (SOP)](https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf)
- [Outputting Documents - the WINHTML Program (Priority SDK)](https://prioritysoftware.github.io/sdk/WINHTML)
- [Documents (Priority SDK)](https://prioritysoftware.github.io/sdk/Documents)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority quick user guide (Priority ERP partner, Australia)](https://www.priorityerp.com/pdfs/quickuserguide.pdf)
- [Priority Pro 23.0: Hardware and Supporting Systems](https://cdn.priority-software.com/docs/Pri_Hardware_23_0_E.pdf)
- [Block or allow pop-ups in Chrome (Google)](https://support.google.com/chrome/answer/95472)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 23.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority 23.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority 25.1 Release Notes (Hebrew)](https://cdn.priority-software.com/docs/Release_Notes_v25_1_H.pdf)
