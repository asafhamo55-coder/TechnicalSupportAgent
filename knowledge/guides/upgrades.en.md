---
title: Version upgrades: troubleshooting guide
area: upgrades
language: en
category: Upgrades
interface: any
---

# Version upgrades: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Priority releases numbered versions such as 22.0, 22.1, 23.0, 23.1, 24.0, 24.1, 25.0 and 25.1. Each version adds features and sometimes **changes how existing things behave**. After an upgrade, customers often say "it worked before the upgrade". The cause is usually one of three things: a documented behaviour change, a custom development (private customization) that relies on something that changed or was removed, or a setting that must be redefined. Priority publishes release notes for each version, with a section of "Important notes for upgrading" in some versions. Reading the release notes for every version between the old and new one is the first step.

## Key terms
- **Version number (e.g. 24.1)**: the Priority release. Release notes exist for 22.0 through 25.1 on Priority's CDN. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf), [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
- **Changed-behaviour tag**: release notes mark "Releases that have changed behavior in the system and are immediately applied with the upgrade" with a special icon. These are the first items to check. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
- **BIN version (BIN95)**: the program files version, which can be updated separately, for example "22.1.21". ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)) Some features need a minimum BIN date; for example GetMetadataFor on-prem needs a BIN released on or after June 29, 2025. ([Requesting Data](https://prioritysoftware.github.io/restapi/request/))
- **Private development / customization**: changes made for one customer by a partner or developer, packaged as **version revisions** in the *Version Revisions* form (*System Management → Revisions*) and installed with *Install Upgrade*. ([Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations))
- **Removed entities**: screens, reports, sub-levels and actions that Priority removed or replaced in a version. ([Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities))
- **Add-on (from Xpert)**: some updates (for example tax-authority changes) reach cloud customers automatically, while on-prem customers get them by upgrading and downloading an add-on file from Xpert. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))

## Common problems

### 1. "It worked before the upgrade" (general approach)
**Symptoms:** Something behaves differently right after an upgrade.
**Likely cause:** A documented behaviour change, a removed entity, or a customization that no longer fits.
**Check and fix:**
1. Get the old and the new version numbers. In the API, `GetPriorityVersion()` returns the version ([Requesting Data](https://prioritysoftware.github.io/restapi/request/)). **Unverified — check in your environment:** where the version is shown in the user interface (for example, an About/Help window).
2. Open the release notes of every version in between (pattern: `https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf`, `_H` for Hebrew). Look first for items with the "changed behavior" tag and the "Important notes for upgrading" section.
3. Check whether the screen or report involved is standard or private (custom). If private, it goes to the developer.
4. Check the [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities) list for the screen or report name.
**How to confirm it's fixed:** The customer agrees the new behaviour is expected, or the developer's fix restores the needed result.
**Sources:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities)

### 2. A screen, report or sub-level disappeared
**Symptoms:** "The menu item is gone", or "the subform I used is not there".
**Likely cause:** Priority removes entities that are no longer in use or replaced. Examples: 22.0 removed SERNFILE (History of Components); 22.1 removed approval-list entities such as PORDUSERCODES (Approval Lists for Purch Order); 23.1 removed MANUFPACKS (Manufactured Packages Details). Some items are removed only from menus (for example WMSCONTROL in 23.0).
**Check and fix:**
1. Search the [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities) page for the name.
2. Check the release notes of that version for the replacement feature.
3. Also note planned changes: v23.1 says the Attachments, History of Statuses and History of Changes subforms are still available but "Gradually, we do plan to take out the subforms" in favour of the new Attachments and History buttons.
**How to confirm it's fixed:** The customer is using the replacement screen.
**Sources:**
- [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities)
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)

### 3. A custom report or program shows old or missing data (status history)
**Symptoms:** After upgrading to 24.0, a private report about document status history is empty or stops updating.
**Likely cause:** From 24.0 Priority no longer updates the old DOCSTATUSLOG and IVSTATUSLOG tables, only TODOLIST. The release notes say: "Before upgrade: In case of private developments involving these tables, amend them accordingly." Also in 24.0, document code values changed in *Delivery Tracking Documents > Itemized Tracking Document* (used by the POD app).
**Check and fix:**
1. Confirm the report/program is private (custom).
2. Send to the developer with a link to the v24.0 release notes, "Important notes for upgrading to version 24.0".
**How to confirm it's fixed:** The private report shows current statuses again.
**Sources:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 4. Print defaults stopped working after 24.0
**Symptoms:** Inventory or financial documents print in the wrong language or default format after the upgrade.
**Likely cause:** From 24.0 the *Default Printing Definitions* form defines print defaults per language only for Price Quotations, Sales Orders and Purchase Orders.
**Check and fix:**
1. Redefine defaults for financial documents in the *Financial Documents* form, and for inventory documents in the *Inv. Transaction Documents* form, according to the document type.
**How to confirm it's fixed:** The document prints with the expected default.
**Sources:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 5. App users / licence messages after upgrading to 24.0
**Symptoms:** Licence warnings about application users after the upgrade.
**Likely cause:** From 24.0 Priority compares the number of application users in the licence with the number of users marked with the *App-Only License* checkbox in the *User Permissions* form. The release notes refer to an "Upgrading to Priority 24.0" document for details.
**Check and fix:**
1. Ask the system manager to review the *App-Only License* checkbox in *User Permissions*.
2. **Unverified — check in your environment:** the exact message text. The "Upgrading to Priority 24.0" document was not found publicly.
**How to confirm it's fixed:** No licence warning on login.
**Sources:**
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 6. Integrations behave differently after the upgrade
**Symptoms:** An API integration returns fewer rows, uses up transactions faster, or gets new errors after upgrading.
**Likely cause:** Documented API changes, for example:
- 25.1: API transactions use a shared pool for all users (before, separate per user). ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
- 25.1: new MAXAPILINES constant controls the number of records returned, separate from MAXFORMLINES. ([REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/))
- 22.1: users cannot update fields they do not have permission to view/write. ([REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/))
- 21.0: attachments are returned as data instead of links to files on the server. ([REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/))
- Forms removed in a version give "not found". ([Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/))
**Check and fix:**
1. Note the old and new versions and send the integrator the REST API release notes page.
2. See the REST API & OData guide for status codes.
**How to confirm it's fixed:** The integration runs without errors.
**Sources:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)

### 7. Custom buttons or programs stopped opening files or websites
**Symptoms:** After upgrading, a custom action that opened a website or file does nothing.
**Likely cause:** SHELLEX now runs only on files within Priority folders and no longer opens URLs in the browser, reflecting v24.1 security restrictions.
**Check and fix:**
1. Send to the developer with a link to the SDK release notes.
**How to confirm it's fixed:** The developer's replacement works.
**Sources:**
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)

### 8. Programs or reports now stop with a time limit
**Symptoms:** A long program or report stops after some time, with a system message, where before it ran until the end.
**Likely cause:** v24.1 added the TIMEOUTPROC system constant to limit program run time; v25.1 added MAXREPTIME to control how long reports run. Reports over the limit stop automatically and the user gets a message.
**Check and fix:**
1. Ask the system manager to check TIMEOUTPROC and MAXREPTIME.
2. Narrow the report input (dates, ranges) or ask the developer to optimise. v25.1 also added the HEAVYQUERY constant and the *Queries in Process* form to find slow queries.
**How to confirm it's fixed:** The report finishes within the limit.
**Sources:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. Installing private customizations after the upgrade fails
**Symptoms:** The developer's upgrade file does not install, or installs with errors.
**Likely cause:** Order of revision steps (a new column must be created before it is used), preparing the same upgrade twice, or users still logged in when table changes (DBI) are installed.
**Check and fix:**
1. Installation is via *System Management > Revisions > Install Upgrade*. On the Windows interface, open Priority as an administrator first.
2. If the revision includes DBI (table) changes, all users must exit first.
3. Send failures to the developer with the shell file name (NN.sh) and the error.
**How to confirm it's fixed:** The revision installs and the custom screens work.
**Sources:**
- [Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations)

### 10. Email address or field length issues in custom code
**Symptoms:** After 24.1, long email addresses are cut or a custom program fails on them.
**Likely cause:** 24.1 added support for email addresses up to 68 characters, and notes "it is important to check private customizations you may have regarding this."
**Check and fix:**
1. Send to the developer to check private code using email fields.
**How to confirm it's fixed:** Long addresses are saved and used correctly.
**Sources:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

## What to ask the customer
- Old version and new version (and BIN version if on-prem).
- Cloud or on-premises? (Cloud customers are upgraded by Priority; the v24.0 notes say cloud customers on 22.1/23.0 would be contacted before their upgrade and refer to the Upgrade Policy.)
- Exactly what worked before: screen/report/program name, and is it standard or custom?
- Exact error text or a screenshot of the old vs new result.
- Who did the upgrade (Priority, partner, in-house) and when?
- Were the customer's private developments re-installed and tested after the upgrade?

## When to escalate
- **To the partner/developer:** anything involving private customizations, removed entities used in custom code, SHELLEX, DOCSTATUSLOG/IVSTATUSLOG, custom installation failures. Attach versions, entity names and release-note references.
- **To Priority support:** standard screens behaving differently with no release-note explanation, licence comparison issues after 24.0, cloud upgrade scheduling. Attach versions, screenshots and steps.
- **To the customer's system manager:** constants (TIMEOUTPROC, MAXREPTIME, MAXAPILINES), print defaults, user licence flags.

## Sources
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)
- [Removed Entities](https://prioritysoftware.github.io/sdk/Removed-Entities)
- [Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations)
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)
