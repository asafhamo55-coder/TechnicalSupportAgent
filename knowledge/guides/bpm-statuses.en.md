---
title: BPM, document statuses and approvals: troubleshooting guide
area: bpm-statuses
language: en
category: BPM
interface: any
---

# BPM, document statuses and approvals: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Many Priority documents, such as sales orders, purchase orders and price quotations, have a **status** like Draft, In Progress, Confirmed or Cancelled. A **BPM flow chart** is a picture of those statuses with arrows ("paths") between them. It controls which status a document can move to next. You can attach **rules** to statuses and paths. Rules can send an email, reassign the document, open a task, or allow only certain users to make a status change. Approvals and the separate **Business Rules** (in the **Automations Hub**) are closely related and often cause "I can't change the status" calls.

## Key terms
- **BPM (Business Process Management) flow chart**: an interactive chart, opened from the document, where you define statuses, paths between them, and rules. Every document type in a workflow has its own chart. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **Status**: a stage of a document (for example Draft, In Progress, Confirmed). Each status has **properties**, such as whether a document in this status can be updated or appears in the To Do list. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **Default Initial Status**: the status every new document gets (usually Draft). In the chart it has sharp corners, while other statuses have rounded corners. A **Permitted Initial Status** is another status a user may pick for a new document. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **Path**: an arrow between two statuses. It says a document may move from one status to the other. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **Status rule / path rule**: an automatic action ("When ... Then ...") on a status or on a path. Examples: Assign to, Send email, Send notification, Allow status change. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **Tabula Task Scheduler (TTS)**: the background scheduler. Time-based BPM rules only work when it is set up and running. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **BPM – History of Errors**: a report that lists automatic BPM actions that failed. ([Working with BPM Flow Charts SOP](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf))
- **Automations Hub**: one icon, reachable from every form, that holds Macros, Business Rules and Autofill Rules. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf), [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
- **Approval Lists** (formerly Authorization Lists): who must approve a document, and in what order. ([Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf))
- **STATUSTYPES**: a technical table that links a document's forms to the BPM mechanism. Only developers touch it. ([Update the STATUSTYPES Table](https://prioritysoftware.github.io/sdk/BPM-Statustypes))

## Common problems

### 1. "I can't change the status" or the status is missing from the drop-down list
**Symptoms:** The user picks a new status and gets an error, or the status they want does not appear in the list.
**Likely cause:** One of the following:
- No path exists from the current status to the wanted status.
- A path rule of type **Allow status change** lets only named users or groups make this move. A red circle in the middle of the path shows this kind of rule.
- The status was deleted from the chart. Deleted statuses become inactive and do not appear in drop-down lists.
**Check and fix:**
1. Open the document, then open its BPM flow chart. For sales orders the SOP uses the **BPM Flow Chart-Sales Orders** program.
2. Find the current status. Check that an arrow (path) goes from it to the status the user wants.
3. If the path has a red circle, click the path and click **Set rules**. Read the **Allow status change** rule to see which users or groups may make the change.
4. If the user should be allowed, ask the customer's administrator to add the user or group to the rule. Otherwise, tell the user who is allowed.
5. If the path is missing and the business agrees, the administrator clicks **Create Path** on the toolbar, draws the arrow, and clicks **Save**.
6. If the status is missing from the chart, it may have been deleted. Deleted statuses appear in the **Select Status** window when you add a new status.
**How to confirm it's fixed:** The user can pick the new status and save the document without an error.
**Sources:**
- [Working with BPM Flow Charts SOP (v24.1)](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf)

### 2. A message pops up on status change and nobody knows where it comes from
**Symptoms:** A warning or error appears when saving or changing status. The text was written by the customer, not by Priority.
**Likely cause:** A BPM rule or a Business Rule. Since version 23.0, the rule number appears in the message title, so you can find the source.
**Check and fix:**
1. Ask the customer for a screenshot that shows the message **title**. Write down the rule number.
2. If it is a BPM rule, open the flow chart, open **Set rules** on the status or path, and search for the rule. The **Status Rules** dialog has a search box, filters (rule action, updated by, active/inactive) and a **Report** button that lists every rule with its number.
3. If it is a Business Rule, open the **Automations Hub** from the form. Since v24.0 you can filter and search business and autofill rules there.
4. To switch a BPM rule off, turn off its **Active** toggle (or delete it). Only do this with the customer's approval.
5. For a developer: a trace file created for a form shows business rules and autofill rules that failed (since v22.0).
**How to confirm it's fixed:** The same action no longer shows the message, or the customer agrees the message is correct.
**Sources:**
- [Release Notes v23.0](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Working with BPM Flow Charts SOP (v24.1)](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf)

### 3. Status-change email or reminder is not sent
**Symptoms:** "When the order becomes Approved, the manager should get an email, but nothing arrives." Or overdue reminders ("stayed In Progress more than 2 days") never fire.
**Likely cause:**
- The rule is inactive, or its conditions (for example "Final Price is greater than 5000") are not met.
- The rule is time-based and the **Tabula Task Scheduler** is not running or not set up.
- Mail settings for the scheduler are wrong.
**Check and fix:**
1. Open the flow chart, click the status, then **Set rules**. Check that the rule is **Active** and read its **When** conditions. Rules can use AND (all conditions) or OR (any condition).
2. For time-based rules, check the SOP's working assumptions:
   - The Tabula Task Scheduler is set up and running.
   - An outgoing mail application other than Outlook is defined for the **tabula** user on the computer where the scheduler runs.
   - The **Send Reminders about document status** program is marked **Active** in the **Define TTS Tasks** form.
3. If the email is sent to a user group, the SOP says the document is assigned to the first user in the group. Check who that is.
4. If no emails from Priority arrive at all, this is a mail setup problem, not a BPM problem. Use the email guide.
**How to confirm it's fixed:** Move a test document to the status (or let the time pass) and check the sender's outbox and the recipient's inbox.
**Sources:**
- [Working with BPM Flow Charts SOP (v24.1)](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

### 4. An automatic status or user change did not happen
**Symptoms:** A rule should have reassigned the document or moved it to another status, but the document did not change. No error was shown.
**Likely cause:** The automatic change broke a form rule. Example from the SOP: a Customer Shipment cannot get the "Final" status if it is not itemized. Automatic (escalation) rules run without a screen, so no error message can be shown. The failure goes to a report instead.
**Check and fix:**
1. Run the report **BPM – History of Errors**. Menu path: *System Management > System Maintenance > Periodic Maintenance > BPM Maintenance*.
2. Find the document and read why the action failed. Fix the data in the document, or ask the administrator to change the rule.
3. To get this report by email regularly: open the **Define TTS Tasks** form, go to the task **Send Reminders – error log by email (change the address)**, and in the **Command** field replace "any_email_address@mycompany.com" with the real address.
**How to confirm it's fixed:** The next scheduler run does the change, and no new line appears in the error report.
**Sources:**
- [Working with BPM Flow Charts SOP (v24.1)](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf)

### 5. "Who changed the flow chart?" or rules stopped working after a change
**Symptoms:** Status behaviour changed suddenly. A status, path or rule seems to be missing.
**Likely cause:** Someone edited the chart, or the **Active** toggle in the form header was turned off. That toggle temporarily disables the paths, but properties and rules stay in effect.
**Check and fix:**
1. Open the **BPM – Track Changes** form or report in the **BPM Maintenance** menu. It shows every change: new status, deleted path, new rule, status attribute changes.
2. Check the **Active** toggle in the form header of the flow chart.
3. To restore a chart from another company or a backup, the SOP describes **Copy flow chart** and **Paste flow chart** in the three-dot menu of the toolbar. A copy can also be saved as text in Notepad as a backup.
**How to confirm it's fixed:** The chart looks as expected and a test document moves through the statuses correctly.
**Sources:**
- [Working with BPM Flow Charts SOP (v24.1)](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf)

### 6. Document is stuck waiting for approval, or no approval round starts
**Symptoms:** A purchase order or purchase demand does not go to the approvers. Or it is waiting and the approver says they got nothing.
**Likely cause:** Since v22.1, an approval round starts only when the document moves to a status marked **Pending Approval**. The old **NewAppList** logistic constant was cancelled. Approval lists can be chosen automatically by conditions (branch, department, budget item) in the **Approval Lists** form, or by user position.
**Check and fix:**
1. Check the document's current status. In the status properties, check that this status is marked as Pending Approval.
2. Check which approval list the document got and who the current approver is.
3. For email approvals, check the **EmailApprove** logistic constant. Since v22.1, purchase orders and demands can be approved from an interactive email. Since v24.0, purchase invoices can be too.
4. If the approver is not a full Priority user, v24.0 added a separate licence for email approvals by non-Priority employees. Ask Customer Relations about the licence.
**How to confirm it's fixed:** The approver receives the request and their approve or decline is recorded on the document.
**Sources:**
- [Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- **Unverified — check in your environment:** the exact name of the "Pending Approval" checkbox in the status properties of each document type.

### 7. Priority asks for the password again when changing a status
**Symptoms:** On a status change the user is asked to re-enter their password.
**Likely cause:** This is expected. Since v22.1, a Business Rule can use **User verification**. When its conditions are met, the user must re-enter their password. The example in the release notes is a part status change in a regulated industry.
**Check and fix:**
1. Explain that this is a security rule, not an error.
2. If the user enters the right password and it still fails, treat it as a login/password problem (see the Login & licence guide).
3. If the customer wants to remove it, the administrator edits the Business Rule in the **Automations Hub**.
**How to confirm it's fixed:** The user enters their password and the status change saves.
**Sources:**
- [Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)

### 8. "Who changed the status of this document?"
**Symptoms:** The customer wants to know who moved a document to a status and when.
**Check and fix:**
1. Open the document. Since v23.1 there is a **History** button on the right side of the document.
2. The **Statuses** tab shows which users updated the status. The **Changes** tab shows who changed other data.
3. The older **History of Statuses** subform still exists in many forms.
**How to confirm it's fixed:** You can give the customer the user name and date.
**Sources:**
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)

### 9. Custom document (private development) has no BPM or the chart does not work
**Symptoms:** A document built by the customer's developer has no status flow chart, or the chart behaves strangely.
**Likely cause:** For custom documents, the developer must register the document in the **STATUSTYPES** table and build the related forms and interfaces. This is development work.
**Check and fix:**
1. Do not try to fix this yourself. Collect the form name and the steps that fail.
2. Escalate to the customer's Priority partner or developer. Point them to the developer page on STATUSTYPES.
**Sources:**
- [Update the STATUSTYPES Table](https://prioritysoftware.github.io/sdk/BPM-Statustypes)

## What to ask the customer
- Which document (form) and which document number? Which status is it in now, and which status do they want?
- The exact message text and a screenshot that shows the message title (it may contain a BPM or Business Rule number).
- Does it happen for one user or for everyone? Can another user (for example an administrator) make the same change?
- Did it ever work? What changed recently (new rule, new status, upgrade, new user group)?
- For missing emails or reminders: is it immediate (on status change) or time-based (after X days)? Do other Priority emails arrive?
- For approvals: which approval list, who is the approver, is email approval used?
- Priority version, web or Windows interface, cloud or on-premises.

## When to escalate
- **To the customer's Priority partner or developer:** custom documents without BPM, rules that need expressions or SQL, changes to STATUSTYPES, or form logic that blocks a status. Attach the document number, the screenshot, and the rule number.
- **To Priority support:** a rule that is active and correct but does not fire, or errors in **BPM – History of Errors** you cannot explain. Attach the rule report (from the **Report** button), the error report lines, and the version.
- **To IT / the administrator:** the Tabula Task Scheduler is not running, or scheduler email does not go out. Attach the time of the expected reminder and the **Define TTS Tasks** settings.

## Sources
- [Working with BPM Flow Charts SOP (v24.1)](https://cdn.priority-software.com/docs/SOP_BPM_24_1_E.pdf)
- [Update the STATUSTYPES Table](https://prioritysoftware.github.io/sdk/BPM-Statustypes)
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority Release Notes v23.0](https://cdn.priority-software.com/docs/Release_Notes_v23_0_E.pdf)
- [Priority Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
