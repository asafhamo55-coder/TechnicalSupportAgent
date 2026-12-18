---
title: Users and privileges: troubleshooting guide
area: privileges
language: en
category: Privileges
interface: any
---

# Users and privileges: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Privileges decide what each user can open, see and change in Priority. Priority does not usually give privileges to each person one by one. Instead, an administrator creates a **group leader** (often a made-up user such as "Marketing" or "Purchasing"), gives that group leader privileges in the **Privilege Explorer**, and links real users to it. Each user then "inherits" the group leader's privileges. Extra system rights (for example designing forms or managing privileges) are set per user in the **User Permissions** form. Most "I can't see it" or "it's read-only for me" calls come from this setup.

## Key terms
- **Group leader (privilege group leader)**: a user whose privileges are copied to every user linked to it. It is recommended to make group leaders fictitious users. A group leader has an empty **Privilege Grp Leader** field. ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Privilege Grp Leader** field: the field on a user that says which group leader they inherit from. ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Privilege Explorer**: a "tree" that follows the main menu. For each menu, form, sub-level form, action (printouts, programs) and form field you set **Write/Run** (green), **Read-only** (orange) or **No Access** (red, the item does not appear in the menu). ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Users** form: the list of users. Menu path: *System Management > System Maintenance > Users > Users*. ([Setting Up the Dev Environment](https://prioritysoftware.github.io/sdk/Setting-Up))
- **User Permissions** form: per-user system rights, such as Manage Privileges, Manage All Users, No Password Expir., Inactive User, Table Structure Mgmt. Menu path: *System Management > System Maintenance > Users > User Permissions*. ([Setting Up the Dev Environment](https://prioritysoftware.github.io/sdk/Setting-Up), [Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **tabula**: the system manager user and superuser group. Users in the tabula group have full system rights. ([Setting Up the Dev Environment](https://prioritysoftware.github.io/sdk/Setting-Up))
- **Data permissions**: limits on which records a user can see (for example by branch). Since v22.1 they also apply to report and program input. ([Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf))

Note: the menu path of the Privilege Explorer was not stated word for word in a source we could read. **Unverified — check in your environment:** the exact menu location of the Privilege Explorer. The SOP says you can also open it by right-clicking an entity in the menu, or from the entity search.

## Common problems

### 1. User cannot see a form, report or menu item
**Symptoms:** "My colleague has the Sales Orders menu and I don't." The item is not in the menu at all.
**Likely cause:** The user's group leader has **No Access** (red) on that entity. No Access hides the item from the menu.
**Check and fix:**
1. Open the **Users** form and retrieve the user. Note the **Privilege Grp Leader** (group leader).
2. Open the **Privilege Explorer** and select that group leader. (Tip from the SOP: right-click the entity in the menu to open the explorer on it.)
3. Navigate to the menu and the entity. Check the radio button: green Write/Run, orange Read-only, red No Access. A blue dot means entities that have no privilege assigned yet.
4. If the business agrees, click the wanted level and click **Save**.
5. The user must **leave and re-enter Priority** for the new privileges to apply.
**How to confirm it's fixed:** After logging in again, the user sees the item in the menu.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 2. User sees the form but not the lines (sub-level form), or a button/printout is missing
**Symptoms:** The user opens a document but the lines tab (sub-level form) is missing or empty, or an action such as a printout or program is missing.
**Likely cause:** In the Privilege Explorer, privileges are set separately for forms **and sub-level forms**, and for **actions** (printouts, programs). The main form can be allowed while a sub-level form or action is No Access. A partly highlighted button on a form means some of its sub-entities have a different privilege.
**Check and fix:**
1. Open the Privilege Explorer for the user's group leader.
2. Expand the form. Look for a partly highlighted radio button. Open the sub-levels and actions under it.
3. Set the sub-level form or action to Read-only or Write/Run, as agreed with the customer. Save.
4. User leaves and re-enters Priority.
5. If the sub-level form is visible but empty, it may be a data permission (see problem 6), not a privilege.
**How to confirm it's fixed:** The user sees the lines and the action after logging in again.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 3. A column is hidden, read-only or suddenly mandatory for some users
**Symptoms:** "I can't see the Price column," "the field is grey," or "it says the field is mandatory, but not for my colleague."
**Likely cause:** In the Privilege Explorer you can set each form field to **No Access** (hidden), **Read-only**, **Write/Run** or **Mandatory**, per group leader.
**Check and fix:**
1. Open the Privilege Explorer for the group leader and go to the form.
2. Click the fields icon. Find the field and check its setting.
3. To review all of them, run the **Field Privilege Restrictions** report. It shows users with read-only fields and fields that are read-only for all users. The query form **Form Priv Restrictns + Warn Msgs** shows form restrictions and warning messages.
4. Change the field setting if the customer agrees. Save. User logs in again.
5. If the column is hidden only for one person and privileges look right, the user may have hidden it in their own form design. **Unverified — check in your environment:** how to reset personal form design in the customer's version.
**How to confirm it's fixed:** The field shows and behaves as expected for the user.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 4. User has the wrong privileges, or privileges look contradictory
**Symptoms:** A user can edit a form they should only read, or the other way round.
**Likely cause:**
- The user is linked to the wrong group leader.
- The same form appears in two menus with different privileges. Priority applies the **least restricted** privilege. Example from the SOP: Parts appears under the Parts menu (read) and the Part Parameters menu (write), so the user gets write.
**Check and fix:**
1. In the **Users** form, check the user's group leader. To change it, retrieve the user and select the wanted **Group Leader (Privs)**.
2. Run the **Discreps in User Privilege Tree** report to find entities with contradictory privileges.
3. Use the query forms **Privileges for Group/User** and **Privileges per Entity** to see what the user really has.
4. Fix the privileges in the Privilege Explorer, save, and have the user log in again.
**How to confirm it's fixed:** The query forms show the expected privilege, and the user sees the expected behaviour.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 5. Setting up a new user, or replacing an employee who left
**Symptoms:** "Please open a user for our new employee, same as Dana."
**Check and fix:**
1. Run the **Add New User** program. Enter **User Name**, **Full Name**, a unique **ID Number**, **Email**, and the **Privilege Grp Leader**. Set the **Priority Mobile** field to Yes only if Mobile is in the licence.
2. Since v25.0, when you create a user manually you must add an email address for the employee linked to the user (part of the move to email-based login).
3. Since v22.0, the Add New User program lets you set the email type: internal, external or both.
4. If the person replaces a former employee, run the **Replace User** program to copy definitions. The users must be in the same privilege group.
5. Set a first password with the **Assign Password** program (see the Login & licence guide).
6. Extra rights go in the **User Permissions** sub-level form.
7. Users for Priority Payments or external interfaces (for example from Priority Market) are created with **Define New User for Application**, which links them to the right application licence. This program is not for Click2Sign, Priority Mobile or the Priority Timesheet app.
**How to confirm it's fixed:** The new user can log in and sees the same menus as the group leader.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 6. Report or program returns fewer records than expected
**Symptoms:** "The report shows only some customers," or "the program skips some records," but only for one user.
**Likely cause:** Data permissions. Since v22.1, a user can only generate a report or run a program for records from input that the user has data permissions for. Since v25.1, Priority Analytics shows only forms and fields with at least Read access, hides reports with inaccessible forms or fields, and supports data permissions.
**Check and fix:**
1. Compare with a user who sees all records. If an administrator sees everything, the difference is in privileges or data permissions.
2. Ask the customer's administrator to check the user's data permissions.
3. **Unverified — check in your environment:** the name and menu location of the data permissions setup form.
**How to confirm it's fixed:** The user sees the same records as a colleague with the same role.
**Sources:**
- [Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 7. A key user cannot open the Privilege Explorer or manage other users
**Symptoms:** A key user tries to fix privileges and gets a privilege message, or cannot change other users.
**Likely cause:** Only the system manager, users in the **tabula** group, and users flagged **Manage Privileges** and **Manage All Users** in the **User Permissions** form can set up users and privileges.
**Check and fix:**
1. In **User Permissions**, retrieve the key user. Check **Manage Privileges** and **Manage All Users**.
2. Only the tabula user or someone with these rights can change them.
**How to confirm it's fixed:** The key user can open the Privilege Explorer after logging in again.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 8. User has privileges but still cannot run a specific financial program, or cannot edit some MDM fields
**Symptoms:** The user has the program in the menu, but it refuses to run on journal entries. Or fields in records received from another company cannot be changed.
**Likely cause:**
- Since v24.0, a company can use an **allowlist for entry journal access**. It works in addition to normal privileges. A user who is not on the allowlist cannot run programs that affect the journal, even with menu privileges.
- Since v22.0, the **MDM Restricted** privilege in the Privilege Explorer, set through the **Manage Priv. for Interface Rec.** program (from **Data Exchange Definitions**), can block changes to fields in records received by MDM distribution.
**Check and fix:**
1. Ask whether the customer uses the journal allowlist or MDM. Check with their administrator whether the user is on the allowlist or under MDM restrictions.
**Sources:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)

### 9. User can't see a company, or privileges differ between companies
**Symptoms:** "In company A I see everything, in company B nothing."
**Likely cause:** Privileges can be copied to other companies, which suggests they are kept per company. The Privilege Explorer has **Copy to Other Users** (with **Select Companies**) and **Copy to Other Companies**.
**Check and fix:**
1. Open the Privilege Explorer in the company where the user has the right privileges.
2. On the entity (or the whole main menu), click the icon and choose **Copy to Other Companies**, then pick the target company.
3. User leaves and re-enters Priority.
4. **Unverified — check in your environment:** whether a company is hidden entirely from the company list when the user has no privileges in it, and where company access per user is set.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

## What to ask the customer
- User name of the person with the problem, and the user name of a colleague for whom it works.
- Exact form, report or field name, and a screenshot of the menu or form.
- Is the item missing completely, read-only, or visible but empty?
- Which company? Does it happen in all companies?
- Did the user log out and back in after the privilege change?
- What changed recently: new group leader, Replace User, upgrade, new data permissions?
- Priority version, web or Windows interface, cloud or on-premises.

## When to escalate
- **To the customer's own Priority administrator (key user):** any privilege change. Support should not change privileges without the customer's written approval. Give them the user, group leader and entity.
- **To the customer's Priority partner or developer:** private (custom) forms or fields, developer users, or a need to create a separate developer group. Attach the Privileges for Group/User output.
- **To Priority support:** privileges look correct in the query forms and the user logged in again, but the behaviour is still wrong. Attach the Discreps in User Privilege Tree report, screenshots and version.

## Sources
- [Setting Up Users and Privileges SOP (Web Interface), Priority Software, hosted by partner Eshbel](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)
- [Setting Up the Dev Environment (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Setting-Up)
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v22.1](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
