---
title: REST API and OData integrations: troubleshooting guide
area: rest-odata
language: en
category: REST API & OData
interface: any
---

# REST API and OData integrations: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
An **integration** is another system (a web shop, a BI tool, a CRM) that reads or writes Priority data automatically, without a person typing it. Priority's **REST API** lets these systems talk to Priority over the internet using the **OData** standard. The API works through Priority's normal screens (forms), so the same checks and error messages a user would see also apply to the integration. When an integration fails, the other system usually shows an HTTP status number (like 404 or 429) and sometimes a Priority message. This guide helps you understand those numbers and collect the right details.

## Key terms
- **REST API / OData**: the way external apps read and write Priority form data over HTTP. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **Service root**: the base web address of the API for one installation and company. Example structure: `https://www.example.com/odata/Priority/tabula.ini,3/test/` where `tabula.ini` is the installation configuration file, `,3` is an optional language code (3 = American English), and the next part is the company. ([Requesting Data](https://prioritysoftware.github.io/restapi/request/))
- **API user / API User Name**: users that connect through the REST API must be defined as "API USERS". The user name used is set in the *API User Name* field of the *Personnel File* form and is different from the normal login name. ([Before you Begin](https://prioritysoftware.github.io/general), [Authenticating](https://prioritysoftware.github.io/restapi/authenticate/))
- **Personal Access Token (PAT)**: a token created by an admin in the *REST Interface Access Tokens* form and used instead of a password. ([Authenticating](https://prioritysoftware.github.io/restapi/authenticate/))
- **Application ID / App Key (X-App-Id, X-App-Key)**: headers used for per-application licensing. Without them, the request uses generic API licensing. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **API transaction**: each add or update of a form record counts as one transaction. Transactions are sold in packages of 10,000, renewed monthly. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **Limited Access/API Forms**: the form where an administrator exposes upper-level forms to the API. Sub-levels are included automatically. ([REST API introduction](https://prioritysoftware.github.io/restapi/))
- **Webhook**: Priority pushing a message to another app when something happens (for example, a status change), set up through BPM. ([Webhooks](https://prioritysoftware.github.io/webhooks))
- **OIDC**: OpenID Connect, a newer sign-in method with short-lived tokens that Priority is moving to. ([OIDC Authentication Migration](https://prioritysoftware.github.io/OIDC_Authentication_Migration))

## Common problems

### 1. 401 Unauthorized / "access denied" right away
**Symptoms:** Every call fails immediately. The other system says 401 or "unauthorized".
**Likely cause:** The login details are missing or wrong. In general HTTP terms, 401 means the client must authenticate ([MDN: HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)). Priority's REST API page does not list 401 itself, but it says requests without the Basic-Authentication header are denied.
**Check and fix:**
1. Confirm which method is used: Basic (user name + password), PAT, or OAuth2/OIDC.
2. Basic: the user name must be the *API User Name* from the *Personnel File* form, not the normal login name.
3. PAT: the PAT goes in the user name and the word `PAT` is the password. Check the token was not deleted or replaced in *REST Interface Access Tokens*.
4. If **External ID** access is enabled, Basic Authentication cannot be used.
5. Check the user is defined as an API user and has the right licence.
**How to confirm it's fixed:** A simple call like `serviceRoot/GetLoginName` returns the user name.
**Sources:**
- [Authenticating with the REST API](https://prioritysoftware.github.io/restapi/authenticate/)
- [Before you Begin](https://prioritysoftware.github.io/general)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)

### 2. 429 Too Many Requests, or the integration is "locked out"
**Symptoms:** Calls worked, then many fail with 429. Or the API user cannot log in even with the right password.
**Likely cause:** Two different reasons give 429 in Priority:
- **Fair use policy (cloud):** up to 100 calls per minute per tenant, up to 10 requests at the same time with 5 more queued, requests longer than 3 minutes dropped, and a 5,000-requests-per-300-seconds sliding window.
- **Login lock:** 3 failed login attempts within 10 minutes lock the account for 30 minutes. While locked, even correct credentials get 429. (Login lock was introduced in version 26.1.)
**Check and fix:**
1. Ask whether the password was recently changed. An integration still using the old password will trigger the lock.
2. Fix the password/token in the other system, then wait 30 minutes.
3. If it is volume: ask the integrator to slow down, send fewer calls, or use batch requests (max 100 operations per batch).
**How to confirm it's fixed:** Calls succeed again and stay below the limits.
**Sources:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)

### 3. 404 Not Found
**Symptoms:** "Form or record not found."
**Likely cause:** Priority's API page defines 404 as "form or record not found". Possible reasons: a typo in the service root (ini file name or company), the form is not exposed to the API, the record key does not exist, or the form was removed in a newer version.
**Check and fix:**
1. Compare the URL with the service root structure (host / `odata/Priority/` / ini file / company / form). An administrator can output the correct service root with the *Send Program Activation Link* program.
2. Check the form is listed in *Limited Access/API Forms* (upper-level forms only; sub-levels are included).
3. Check that the record exists in Priority with that exact key.
4. After an upgrade, check the [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/) list. For example, PORDUSERCODES was removed in 22.1.
**How to confirm it's fixed:** `serviceRoot/FORMNAME?$top=1` returns one record.
**Sources:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)

### 4. 403 Forbidden, or "no permission" on certain fields
**Symptoms:** Login works, but reading or updating a specific form or field fails.
**Likely cause:** In general HTTP terms, 403 means the identity is known but has no access rights ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)). Priority says the API enforces the user's permissions; from version 22.1, users "cannot update fields they do not have permissions to view/write to". **Unverified — check in your environment:** the exact status code Priority returns for a permission problem is not documented publicly.
**Check and fix:**
1. Check the API user's privileges on that form, the same way you would for a normal user.
2. Check the form is exposed in *Limited Access/API Forms*.
3. Note: the API is not subject to the data privilege restrictions of the Priority interface, so results can differ from what the user sees on screen.
**How to confirm it's fixed:** The same call succeeds after privileges are corrected.
**Sources:**
- [Before you Begin](https://prioritysoftware.github.io/general)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)

### 5. 400 Bad Request, or a Priority business message comes back
**Symptoms:** Creating or updating a record fails. The response contains a Priority message, for example about a wrong value.
**Likely cause:** The API wraps the Priority screens, so "any errors generated by the screens are included in the response". The documented example returns an `InterfaceErrors` element with the message text. This is a data problem, not a technical one. Another common cause: decimals must always use a period (.) as the separator.
**Check and fix:**
1. Ask for the full response text, not only the number.
2. Try to do the same action by hand in the same Priority screen with the same values. You will usually see the same message.
3. Fix the data (missing mandatory field, wrong code, closed document) or the mapping in the other system.
**How to confirm it's fixed:** The same request returns 200/201.
**Sources:**
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)

### 6. 409 Conflict
**Symptoms:** Creating a record fails with 409.
**Likely cause:** Priority defines 409 as a POST to an existing record, meaning the record already exists.
**Check and fix:**
1. Search for the record in Priority by its key.
2. Ask the integrator to update (PATCH) the existing record instead of creating it again, or to check for duplicates.
**How to confirm it's fixed:** No duplicate is created and the call succeeds.
**Sources:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)

### 7. 500 Server error
**Symptoms:** Random or repeated 500 errors.
**Likely cause:** A server-side error. It can be a server problem, a timeout, or very large responses (responses are capped at 350MB).
**Check and fix:**
1. Note the exact time, the URL (without passwords) and the request.
2. Check whether the Priority web interface works at the same time. If not, it is a server problem (see the Web vs Windows guide).
3. If only one call fails, try a smaller request (`$top`, `$filter`, `$select`).
4. An administrator can enable trace logs; requests sent with the header `X-App-Trace=1` then produce trace logs.
**How to confirm it's fixed:** The call succeeds several times in a row.
**Sources:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)

### 8. Only some records come back (missing data)
**Symptoms:** "The report in Power BI only shows 2,000 lines."
**Likely cause:** The number of records returned is limited by the MAXAPILINES system constant (default 2,000) from version 25.1, or MAXFORMLINES in earlier versions.
**Check and fix:**
1. Check the customer's version and the constant value with the system manager.
2. Ask the integrator to page through results or filter by date.
**How to confirm it's fixed:** All expected records arrive.
**Sources:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. Licence / transactions used up
**Symptoms:** Integrations stop at the end of the month, or one integration "uses up" another's quota.
**Likely cause:** Each add or update counts as a transaction. From version 25.1 all API users share one transaction pool; earlier versions split transactions equally between users. The *API Transaction Count* report shows usage; the *View License Details* report shows each form's transaction type.
**Check and fix:**
1. Run the *API Transaction Count* report.
2. Check the version: after an upgrade to 25.1, all integrations share one pool.
3. For licence purchases, the release notes say to contact Customer Relations.
**How to confirm it's fixed:** Usage is within the licence.
**Sources:**
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 10. Webhook does not reach the other system
**Symptoms:** Priority should notify another app on a status change, but nothing arrives.
**Likely cause:** Webhooks module not installed, incomplete URL, wrong token, or the BPM rule's conditions were not met.
**Check and fix:**
1. Check *System Management > System Maintenance > Periodic Maintenance > BPM Maintenance > Webhook Definitions*: URL complete (use URL - Cont. fields for long URLs from v26.0).
2. Check the token in the receiving app matches. It is sent in the `priority-bpm-token` header.
3. Check the BPM rule ("Do the Following" = Webhook) and its conditions.
4. From v26.0, check *Webhook - Error Log* in the same menu. Errors are kept for 7 days only.
**How to confirm it's fixed:** Trigger the status change and see the message arrive.
**Sources:**
- [Webhooks](https://prioritysoftware.github.io/webhooks)

### 11. "Is the API working at all?" (testing without a developer)
**Symptoms:** The customer is not sure whether the problem is Priority or the other system.
**Likely cause:** Not a fault; you need a simple test.
**Check and fix:**
1. In a browser, simple GET addresses work, for example `serviceRoot/GetPriorityVersion()`, `serviceRoot/GetLoginName`, `serviceRoot/CUSTOMERS?$top=1`. **Unverified — check in your environment:** whether the browser shows a login prompt depends on the installation's authentication method.
2. Priority provides a Postman collection that runs against a public demo environment and can be pointed at your environment with variables.
3. Never paste real passwords or tokens into tickets or screenshots.
**How to confirm it's fixed:** If the test call works but the integration fails, the problem is in the other system's settings or data.
**Sources:**
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [REST API introduction](https://prioritysoftware.github.io/restapi/)

### 12. Sign-in method changing (Basic to OIDC)
**Symptoms:** The customer heard that password login for integrations is ending, or a vendor asks for a Client ID / Client Secret.
**Likely cause:** Priority is moving to OIDC. Basic authentication (user name/password) is deprecated. The public page gives no cutover date.
**Check and fix:**
1. Customers register the application: from v26.0 in *System Management > System Maintenance > Users > Manage IDs Externally > External Applications*; for versions 24.1–25.1 an add-on from Priority Software is needed. Partners register through Partner Enablement.
2. The Client ID and Client Secret must be kept server-side only.
3. If OIDC cannot be finished in time, Priority suggests moving users to PAT authentication as an interim step.
**How to confirm it's fixed:** The integration calls succeed with a Bearer token.
**Sources:**
- [OIDC Authentication Migration](https://prioritysoftware.github.io/OIDC_Authentication_Migration)

## What to ask the customer
- Which external system is it, and who built the integration?
- The full error response (status number and text) and the exact time.
- The URL called (without passwords or tokens) and the method (GET, POST, PATCH).
- Authentication method: Basic, PAT, OAuth2/OIDC? Was a password or token changed recently?
- Priority version, cloud or on-premises?
- Did it ever work? What changed (upgrade, new user, new form, more volume)?
- Does the same action work by hand in Priority?

## When to escalate
- **To the integrator/developer:** 400 with mapping issues, 409 duplicates, paging/limits, slow or too many calls. Attach the request, response and time.
- **To the customer's system manager / partner:** API user setup, privileges, *Limited Access/API Forms*, tokens, MAXAPILINES.
- **To Priority support / Customer Relations:** licence and transaction questions, repeated 500 errors on cloud, OIDC registration and add-on. Attach version, service root (no secrets), time stamps and trace if available.

## Sources
- [REST API introduction](https://prioritysoftware.github.io/restapi/)
- [Authenticating with the REST API](https://prioritysoftware.github.io/restapi/authenticate/)
- [Requesting Data](https://prioritysoftware.github.io/restapi/request/)
- [Modifying Data](https://prioritysoftware.github.io/restapi/modify/)
- [REST API Release Notes](https://prioritysoftware.github.io/restapi/releasenotes/)
- [Removed Forms](https://prioritysoftware.github.io/restapi/removed-forms/)
- [Before you Begin](https://prioritysoftware.github.io/general)
- [Webhooks](https://prioritysoftware.github.io/webhooks)
- [OIDC Authentication Migration](https://prioritysoftware.github.io/OIDC_Authentication_Migration)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
