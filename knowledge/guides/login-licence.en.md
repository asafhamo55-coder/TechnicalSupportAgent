---
title: Login, passwords and licences: troubleshooting guide
area: login-licence
language: en
category: Login & licence
interface: any
---

# Login, passwords and licences: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
This guide covers calls like "I can't log in", "my password expired", "it says I have no licence" and "our integration stopped connecting". There are three main ways into Priority. Classic logins use a **user name and password** managed inside Priority. Cloud customers are moving to **Priority Accounts**, which signs in with a Google or Microsoft account plus an email code. Integrations (APIs and apps) use **API user names, Personal Access Tokens (PAT) or OIDC/OAuth2**. Find out first which of the three the customer uses. The fix is different for each.

## Key terms
- **Assign Password** program: the administrator sets a password for a new user, or for one who forgot it. ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Change Password** program: users change their own password from the upper **Options > File** menu. ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Forgot Password**: a link on the login screen that starts a password reset. It needs mail definitions. ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Set Password Policy** program: sets how many days a password is valid, the minimum length, and whether a complex password is required. ([Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **User Permissions** form: per-user flags such as **No Password Expir.** and **Inactive User**. Menu path: *System Management > System Maintenance > Users > User Permissions*. ([Setting Up the Dev Environment](https://prioritysoftware.github.io/sdk/Setting-Up), [Setting Up Users and Privileges SOP](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf))
- **Priority Accounts**: Priority's newer sign-in method for cloud customers, using an existing Google or Microsoft account, with two-factor email authentication. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
- **Priority Connect**: Priority's cloud service behind Priority Accounts and online services such as Priority Payments, Click2Sign, Click2Approve and portals. ([Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf))
- **PAT (Personal Access Token)**: a token for API access, defined in the **REST Interface Access Tokens** form. ([REST API: Authentication](https://prioritysoftware.github.io/restapi/authenticate))
- **OIDC (OpenID Connect)**: the new login standard for external applications. Basic authentication is deprecated. ([Migrating to OIDC Authentication](https://prioritysoftware.github.io/OIDC_Authentication_Migration))

## Common problems

### 1. User forgot the password or the password is "wrong"
**Symptoms:** "My password doesn't work." "I forgot my password."
**Likely cause:** Wrong or forgotten password, Caps Lock, or the wrong login method (see problem 4 for Priority Accounts).
**Check and fix:**
1. Ask whether the user signs in with a Priority user name and password, or with Google/Microsoft (Priority Accounts).
2. For user name and password: the user can click **Forgot Password** on the login screen to start a reset. This needs mail definitions in Priority. If no reset email arrives, check the mail setup (see the Email guide).
3. If self-reset is not possible, an administrator runs the **Assign Password** program, retrieves the user, and records a new password.
4. Users can later change their own password with **Change Password** from the upper **Options > File** menu.
**How to confirm it's fixed:** The user logs in with the new password.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 2. Password expired, or the user is forced to change the password
**Symptoms:** "Priority makes me change my password." "It says my password expired." "My new password is not accepted."
**Likely cause:** The customer has a password policy. The **Set Password Policy** program sets how many days a password stays valid, the minimum length, and the **Complex Password** option (digits, upper-case and lower-case letters). Since v24.0, the policy can also require at least 2 digits. With a policy in place, users are asked to change their password on first login.
**Check and fix:**
1. Explain that this is a security policy. The new password must follow the rules (length, complex, digits).
2. If the new password is refused, ask the administrator what the policy requires.
3. For a user that must never expire (for example a technical user), the administrator flags **No Password Expir.** for that user in **User Permissions**. Do this only with the customer's approval.
**How to confirm it's fixed:** The user changes the password and logs in.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 3. User cannot log in at all (user inactive or locked)
**Symptoms:** The password is correct but the user still cannot get in. Often a returning employee or a user who was "closed".
**Likely cause:** The user is marked inactive. An inactive user cannot log in or record data, even if still linked to a privilege group.
**Check and fix:**
1. Open the **User Permissions** form and retrieve the user.
2. Look at the **Permissions** tab. The English SOP says inactive users are flagged in the **Inactive User** field. The Hebrew SOP of the same version describes it the other way round, as an **Active User** field that must be checked. Check which field your version shows.
3. If the user should be active again, the administrator changes the flag.
4. **Unverified — check in your environment:** whether Priority locks a user after several failed password attempts, and how to unlock it. No public Priority source we read describes this.
**How to confirm it's fixed:** The user logs in.
**Sources:**
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)
- [Setting Up Users and Privileges SOP, Hebrew](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)

### 4. Cloud user cannot sign in with Priority Accounts (Google/Microsoft, email code)
**Symptoms:** "It asks for my email and a code." "It says my email is not recognised." "I didn't get the verification email."
**Likely cause:** Priority Accounts (v25.1, cloud only) signs in with Gmail or Office 365. The user enters the email address associated with their user account and picks the sign-in method. It includes two-factor email authentication. Since v25.0, new users created manually must have an email address on the linked employee. If the email in Priority is missing or different from the one the user types, the sign-in cannot match the user.
**Check and fix:**
1. Ask which email address the user types, and whether they choose Google or Microsoft.
2. Ask the administrator to check that the user's employee record in Priority has the same email address.
3. If the two-factor email does not arrive, ask the user to check spam and any company mail filtering. This is an IT mail issue.
4. Migration to Priority Accounts is done with Priority. Customers who are not yet migrated should contact Priority support.
5. **Unverified — check in your environment:** where the administrator sees and edits the email used for Priority Accounts sign-in. Priority's SOP refers to a "Working with Identity Management" SOP in Xpert that is not public.
**How to confirm it's fixed:** The user signs in and reaches the Priority home page.
**Sources:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf)

### 5. A company is missing, or Priority Connect services (Payments, Click2Sign, approvals by email) stop working
**Symptoms:** On-premises customer: "Priority Payments stopped working." "Click2Approve doesn't open." A company cannot use online services.
**Likely cause:** On-premises companies that use Priority Connect services must be registered. Each company needs a value in the **External Access ID** field. Running the **Reset Priority Connect Data** program in the production environment disconnects Priority Connect and makes services like Priority Payments stop working.
**Check and fix:**
1. Open the **Companies** form (*System Management > System Maintenance > Companies > Companies*).
2. Check that each company has a value in **External Access ID**.
3. For a company without a value, run **Register with Priority Connect**. Do not run it for companies that already have an ID, and you do not need it for test companies.
4. Never run **Reset Priority Connect Data** in production. If someone did, escalate to Priority support.
5. Cloud customers: the ID comes with the installation. Do not delete or change it.
6. **Unverified — check in your environment:** why a company does not appear in a user's company list. This may be privileges per company (see the Privileges guide).
**How to confirm it's fixed:** The service (for example a payment link or Click2Approve) works again for that company.
**Sources:**
- [Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)

### 6. Licence messages: licence about to expire, app users, Mobile, WMS, API transactions
**Symptoms:** "A message says the licence is about to expire." "The app says the entity is not in our licence." "API calls are rejected."
**Likely cause and checks:**
1. **Licence about to expire:** since v24.1, all users (not only tabula) get an indication when the licence is about to expire. Pass it to the customer's administrator to contact Priority Customer Relations.
2. **Application users:** since v24.0, Priority compares the number of application users in the licence with the number of users marked **App-Only License** in the **User Permissions** form. If they don't match, ask the administrator to check those flags.
3. **Priority Mobile:** a new user gets Mobile only if Mobile is in the licence and the **Priority Mobile** field is Yes.
4. **WMS mobile app:** since v25.1, using an entity not in the licence shows a clear error with the entity name. That is a licence limit, not a bug.
5. **API transactions:** since v25.1, all API users share one transaction pool based on the licence.
6. For any licence purchase or change, the customer contacts Priority Customer Relations.
7. **Unverified — check in your environment:** the exact message when too many users are logged in at once (concurrent seats), and whether idle sessions free a seat. No public Priority source we read describes this.
**How to confirm it's fixed:** The message no longer appears after the licence or flags are corrected.
**Sources:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Setting Up Users and Privileges SOP (Web Interface)](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)

### 7. Integration or API user cannot log in (REST API, ODBC, external app)
**Symptoms:** "Our website or Power BI stopped connecting to Priority." "401 / unauthorized."
**Likely cause:** One of these authentication methods is misconfigured:
- **Basic authentication:** uses the **API User Name** from the **Personnel File** form, which is separate from the normal user name. It cannot be used while External ID access is enabled. Priority says basic authentication is deprecated.
- **PAT:** defined in the **REST Interface Access Tokens** form. Introduced in 19.1. Since v25.1, ODBC also supports PAT.
- **OIDC/OAuth2:** needs a registered external application (Client ID, redirect URI). From v26.0 the registration form is at *System Management > System Maintenance > Users > Manage IDs Externally > External Applications*. Versions 24.1 to 25.1 need an add-on from Priority. The redirect URI must be HTTPS and match exactly.
**Check and fix:**
1. Ask the customer's developer which method the integration uses.
2. Basic: check the API User Name in Personnel File and whether External ID was recently enabled.
3. PAT: check that the token still exists in REST Interface Access Tokens for the right user.
4. OIDC: check the registered redirect URI and client details. Access tokens expire (the example shows 3600 seconds), so the app must log in again or refresh.
5. Priority suggests moving to PAT if the customer fears missing the OIDC timeline.
**How to confirm it's fixed:** The integration's test call succeeds.
**Sources:**
- [REST API: Authentication](https://prioritysoftware.github.io/restapi/authenticate)
- [Migrating to OIDC Authentication](https://prioritysoftware.github.io/OIDC_Authentication_Migration)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 8. Cloud users can't reach Priority from a new location
**Symptoms:** Login works at the office but not from home or a new branch.
**Likely cause (possible):** Since v25.1, the **Priority Management Console** lets cloud customers configure allowed IP addresses. **Unverified — check in your environment:** whether this customer uses an IP allow-list and what the user sees when blocked.
**Check and fix:**
1. Ask whether the customer set allowed IP addresses in the Priority Management Console.
2. If yes, the customer's administrator adds the new location's public IP, or the user connects through the company VPN. This is an IT decision.
**Sources:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. Session closes or "times out"
**Symptoms:** The user is logged out after a while, or a long program stops.
**What we know:** Since v24.1, the system constant **TIMEOUTPROC** limits how long a program may run. That is about programs, not the login session.
**Unverified — check in your environment:** the idle session timeout for web or Windows users, and where it is set. No public Priority source we read describes it.
**Sources:**
- [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

## What to ask the customer
- How does the user sign in: Priority user name and password, Google/Microsoft (Priority Accounts), or SSO? Web, Windows, or mobile app?
- The exact error text and a screenshot of the login screen.
- One user or all users? Is it a new user, or a user who worked before?
- When did it last work? What changed (password policy, upgrade, migration to Priority Accounts, new IP or location)?
- Cloud or on-premises? Which Priority version?
- For integrations: which system connects, which authentication method, and the exact HTTP error.
- For licence messages: the full message and which module (Mobile, WMS, API).

## When to escalate
- **To the customer's own Priority administrator:** password resets, inactive users, password policy and User Permissions flags. Support should not change these without approval.
- **To IT:** missing reset or two-factor emails (mail filtering), VPN or IP allow-list, network problems.
- **To the customer's partner or developer:** API, PAT and OIDC integrations. Attach the method used and the error.
- **To Priority support or Customer Relations:** licence count or expiry, Priority Accounts migration, Priority Connect disconnected in production. Attach screenshots, the version, and the company name.

## Sources
- [Setting Up Users and Privileges SOP (Web Interface), Priority Software, hosted by partner Eshbel](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_E.pdf)
- [Setting Up Users and Privileges SOP, Hebrew, hosted by partner Eshbel](https://www.eshbelsaas.co.il/eshbel/primail/library/SOP_Users_Permissions_20_0_web_H.pdf)
- [Setting Up the Dev Environment (Priority Developer Portal)](https://prioritysoftware.github.io/sdk/Setting-Up)
- [Working with Priority Connect (Accounts) SOP](https://cdn.priority-software.com/docs/SOP_Priority_Accounts_25_1_E.pdf)
- [REST API: Authentication](https://prioritysoftware.github.io/restapi/authenticate)
- [Migrating to OIDC Authentication](https://prioritysoftware.github.io/OIDC_Authentication_Migration)
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
