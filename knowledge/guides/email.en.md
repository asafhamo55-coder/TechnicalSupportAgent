---
title: Sending email from Priority: troubleshooting guide
area: email
language: en
category: Email
interface: any
---

# Sending email from Priority: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Priority can send email to other Priority users and to customers, vendors and leads, for example when a user mails an invoice from the print dialog. Each user connects Priority to email in one of three ways: Gmail/Office 365 (through Priority Connect), Microsoft Outlook installed on the PC, or a general mail server (SMTP) called "Other Servers". Scheduled and automatic mail (TTS jobs, BPM rules, programs) is sent by the system user "tabula", which has its own mail account. Most email tickets come down to: which method is set up, has the mail provider changed its rules, and is the problem with one user or with automatic mail.

## Key terms
- **Mail Options**: the setup program under *Options Menu > Mail > Mail Options*, where each user picks a mail method.
- **Gmail/Office 365**: a direct connection to Gmail or Microsoft 365 using OAuth2 (a secure sign-in that does not store your password). It needs Priority Connect.
- **Priority Connect**: a Priority cloud registration. The OAuth2 connection requires signing up to it. The program in the Companies form is called **Register with Priority Connect** (renamed in 22.0).
- **Outlook method**: Priority works with Outlook installed on the PC. It needs the **Priority Plugin**.
- **Other Servers (SMTP)**: a general connection to any mail server with a username and password.
- **Mail Servers (MAILSERVERS)**: the form where the SMTP server name, address, domain, SMTP port and SSL/TLS are defined.
- **Send Test Message**: an option in each setup method that sends a test mail to confirm the connection works.
- **Record Email as Task / MAILCRM**: an option that records each email to a customer or vendor as a task. The MAILCRM system constant controls it for groups or all users.
- **tabula**: the system user that runs scheduled jobs (TTS, the Tabula Task Scheduler).
- **SMTP AUTH / basic authentication**: sending mail with a plain username and password. Microsoft is turning this off for Microsoft 365.

## Common problems

### 1. Mail stopped working after someone "set up email again"
**Symptoms:** Mail worked, then someone ran a mail setup (for example tried Outlook), and now mail no longer goes out through the old account.
**Likely cause:** Defining email again replaces the previous definition. The SOP's example: setting up Outlook after Gmail erases the Gmail settings, and mail stops sending through Gmail.
**Check and fix:**
1. Ask which method the user wants: Gmail/Office 365, Outlook, or Other Servers.
2. Run that method's setup again under *Options Menu > Mail > Mail Options* (see problems 2, 3 and 4).
3. Use **Send Test Message** at the end.
**How to confirm it's fixed:** The test message arrives, and a real document sent by mail arrives.
**Sources:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)

### 2. Gmail / Office 365 connection fails or was never completed
**Symptoms:** The user cannot finish the Gmail/Office 365 setup, or mail sent from a Gmail/Microsoft 365 account fails.
**Likely cause:** The company is not registered with Priority Connect, the user was not signed in to the mailbox in the browser, or the browser authorization was not approved.
**Check and fix:**
1. Confirm the company has signed up for **Priority Connect**. The OAuth2 connection needs it.
2. Ask the user to sign in to Gmail or Office 365 on the same workstation first.
3. In Priority: *Options Menu > Mail > Mail Options > Gmail/Office 365 > Mail Settings*. Choose the email service.
4. A browser tab opens asking to allow Priority to access the mailbox. The user must authorize it. When the OK message appears, return to Priority.
5. In the setup window, select **Send Test Message**, then click **OK**.
6. Background: Google changed its rules on October 3, 2022. From 22.1, Priority changed how it connects to Google and added Microsoft 365 support. The program was renamed from "Mail Options for Gmail" to "Setup Email - Gmail/Office 365". An older setup with a Google access code (as in the 18.1 guide) is out of date.
7. **Unverified — check in your environment:** if the Microsoft authorization page says that admin approval is required, the customer's Microsoft 365 administrator probably has to approve (consent to) the Priority app. Ask the customer's IT.
**How to confirm it's fixed:** The test message arrives in the connected mailbox.
**Sources:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 22.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 3. The Outlook option is missing, or mail does not open in Outlook
**Symptoms:** There is no Outlook option in the Mail menu, or nothing opens in Outlook when sending.
**Likely cause:** The Priority Plugin is not installed on this PC, or the user moved to New Outlook.
**Check and fix:**
1. The SOP says the Priority Plugin must be installed, and without it the Outlook option does not appear in the Mail menu. Ask IT to install it on this PC (new PC, Office reinstall and a different Windows user are common triggers — **Unverified — check in your environment**).
2. Setup path: *Options Menu > Mail > Mail Options > Outlook > Mail Options*. Choose the check options, then **OK**.
3. If emails from Priority should open in Priority instead of Outlook, flag **Use Compose Mail form**.
4. If Outlook shows security warnings when sending to many addresses, flag **Without Outlook security messages**.
5. **New Outlook:** from 25.1, Priority supports Microsoft's New Outlook. Run the **Initialize Outlook Definitions** program. After that, wherever mail used to open automatically in local Outlook, the email file now downloads to the computer, and the user opens it manually to edit and send it. Explain this to the user so they do not think it is broken.
**How to confirm it's fixed:** The Outlook option appears, and sending a document opens (or downloads) the message.
**Sources:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [Priority 25.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 4. "Other Servers" (SMTP) setup: test message fails
**Symptoms:** The user set up an SMTP server and the test message fails, or mail never arrives.
**Likely cause:** A wrong value in the Mail Servers form or in the Other Servers setup: address, port, SSL/TLS, username or password.
**Check and fix:**
1. Open the **Mail Servers** form. Check **Mail Server Name**, **Mail Server Address**, **Domain** (if needed) and **SMTP Port**. The SOP says these values come from the mail server provider. Check the **SSL** and **TLS** boxes.
2. Run *Options Menu > Mail > Mail Options > Other Servers*. Pick the mail server from step 1 and enter the username, password and email address of the mail account.
3. Select **Send Test Message** and click **OK**. Write down the exact error, if any.
4. If the provider is Microsoft 365, Microsoft's settings for this kind of sending are: server `smtp.office365.com` (not an IP address), port 587 (recommended) or 25, TLS on (TLS 1.2 or 1.3). Microsoft notes that a device or app that defaults to port 465 does not support the required TLS for Microsoft 365.
5. If the "from" address is different from the sign-in account, Microsoft requires **Send As** permission, otherwise the error is `5.7.60 ... Client doesn't have permissions to send as this sender`.
**How to confirm it's fixed:** The test message arrives.
**Sources:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [How to set up a multifunction device or application to send email using Microsoft 365 or Office 365 (Microsoft)](https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365)

### 5. Microsoft 365 SMTP stops working: "535 5.7.139 Authentication unsuccessful"
**Symptoms:** Mail through Other Servers with a Microsoft 365 mailbox worked for a long time and then stopped, often with `535 5.7.139 Authentication unsuccessful` and a reason such as "basic authentication is disabled" or "the user credentials were incorrect".
**Likely cause:** Microsoft is retiring SMTP AUTH with basic authentication (username and password). Microsoft's timeline: unchanged until December 2026; at the **end of December 2026** basic authentication for SMTP AUTH is disabled by default for existing tenants (admins can still turn it back on); new tenants created after December 2026 do not have it by default; the final removal date will be announced in the second half of 2027. Also, if Microsoft "security defaults" are on, SMTP AUTH is already disabled.
**Check and fix:**
1. First rule out a wrong or changed password. The variant "the user credentials were incorrect" points there.
2. Ask the customer's Microsoft 365 admin to check, in the Microsoft 365 admin center: **Users** > **Active users** > the sending user > **Mail** > **Manage email apps** > **Authenticated SMTP** is checked. SMTP AUTH can be turned off for the whole organization and turned on per mailbox.
3. Ask the admin whether security defaults are enabled, and whether the authentication policy disables basic authentication for SMTP. Either one blocks SMTP AUTH even when the mailbox setting is on.
4. Long-term fix: move the user to the **Gmail/Office 365** method (OAuth2 via Priority Connect, problem 2). Microsoft says it recommends OAuth (modern authentication).
5. **Unverified — check in your environment:** whether the Priority Other Servers setup can use OAuth instead of a password. The SOP only shows username and password fields. Confirm with Priority before promising it.
**How to confirm it's fixed:** Send Test Message succeeds, and mail keeps working after the tenant change.
**Sources:**
- [Updated Exchange Online SMTP AUTH Basic Authentication Deprecation Timeline (Microsoft)](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)
- [Enable or disable SMTP AUTH in Exchange Online (Microsoft)](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/authenticated-client-smtp-submission)
- [535 5.7.139 Authentication unsuccessful (Microsoft Q&A, community answers)](https://learn.microsoft.com/en-us/answers/questions/512954/535-5-7-139-authentication-unsuccessful)
- [How to set up a multifunction device or application to send email using Microsoft 365 or Office 365 (Microsoft)](https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365)
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)

### 6. Gmail through SMTP with an app password stopped working
**Symptoms:** A Gmail account set up through Other Servers with an app password suddenly fails.
**Likely cause:** The SOP mentions app passwords as an alternative to OAuth for Gmail/Office 365. Google says app passwords only work when 2-Step Verification is on, and Google revokes them when the account password changes. The option may also be unavailable for work or school accounts, accounts with security-key-only 2-Step Verification, or Advanced Protection.
**Check and fix:**
1. Ask whether the Google password was changed recently. If yes, create a new app password and enter it in the Other Servers setup.
2. Better: move to the Gmail/Office 365 method (problem 2).
**How to confirm it's fixed:** Send Test Message succeeds.
**Sources:**
- [Sign in with app passwords (Google Account Help)](https://support.google.com/accounts/answer/185833)
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)

### 7. Scheduled (TTS) or automatic (BPM / program) mail is not sent
**Symptoms:** A user can send mail by hand, but scheduled reports, BPM email rules or system notifications do not go out.
**Likely cause:** Automatic mail is sent by the system, not by the user's own mail setup. For cloud customers, scheduled emails from the TTS need a mail account defined for **tabula**.
**Check and fix:**
1. Cloud: from 24.1, when a master user sets up an email account, they can also set up a tabula email account and the sender name. From 25.1, a user with tabula group permissions can define the tabula email account. Check that it exists and passes a test.
2. Check the recipients. Programs that send mail (MAILMSG) send to Priority users or email addresses, and can use Priority groups. Check that the users in the group have email addresses.
3. For system notifications by email (24.0 and later), the user needs the **System Notifications** checkbox in the **User Permissions** form, and the **System Notifications** program must run (manually or in the TTS).
4. From 24.1, BPM can send to many recipients in one rule. If only some recipients get mail, check the rule's recipient list.
5. **Unverified — check in your environment:** how tabula mail is set up for on-premises customers (the release notes only describe cloud), and whether the TTS service is running.
**How to confirm it's fixed:** Run the scheduled job or trigger the BPM rule on a test record and check the mail arrives.
**Sources:**
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority 25.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Sending an Email from a Program (Priority SDK)](https://prioritysoftware.github.io/sdk/Send-Mail)

### 8. Emails are (or are not) recorded as tasks
**Symptoms:** Sent emails do not appear in the Tasks form, or the customer does not want them there.
**Likely cause:** The **Record Email as Task** option, controlled by the MAILCRM system constant.
**Check and fix:**
1. In the user's mail setup (Gmail/Office 365 or Outlook), check **Record Email as Task**. It records each email to a customer or vendor as a marketing task, searchable in the **Tasks** form.
2. If the option is greyed out or forced, the system manager can change the **MAILCRM** constant in **System Constants** for user groups or for all users.
**How to confirm it's fixed:** Send a test mail to a customer contact and check the Tasks form.
**Sources:**
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)

### 9. Internal Priority mail does not reach the user's normal inbox
**Symptoms:** A user does not see Priority's internal messages in Outlook or Gmail.
**Likely cause:** Internal mail is set to stay in the Priority mailbox only, or the employee's email address is missing.
**Check and fix:** (from the 18.1 User Guide; check the names in your version)
1. HR user: in the employee's **Personnel File**, **Address & Phone** tab, check the **E-mail** column.
2. System manager: in **User Permissions** (*System Management > System Maintenance > Users*), set **Redirect E-mail**: blank = Priority mailbox only, **E** = send internal mail to the external inbox, **B** = both.
3. From 25.0, new users must have an email address on the linked employee.
**How to confirm it's fixed:** Send an internal Priority message and check the external inbox.
**Sources:**
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

## What to ask the customer
- Which mail method is set up for this user: Gmail/Office 365, Outlook, or Other Servers? When was it last set up, and by whom?
- Which kind of mail fails: a document mailed by a user, a scheduled (TTS) job, a BPM rule, or internal Priority mail?
- One user or everyone? Did it ever work?
- The exact error text (full SMTP reply, for example `535 5.7.139 ...`) and a screenshot.
- Priority version, web or Windows client, cloud or on-premises.
- Mail provider (Microsoft 365, Gmail, other) and whether IT changed anything: password, MFA, security defaults, new PC, New Outlook.
- Result of **Send Test Message** right now.

## When to escalate
- **To the customer's IT / Microsoft 365 or Google admin:** authentication errors (`5.7.139`, `5.7.60`), security defaults, per-mailbox Authenticated SMTP, admin approval for OAuth, port/firewall problems, Outlook plugin installation. Attach: full error text, mailbox name (not password), time of the attempt.
- **To the customer's Priority partner or developer:** BPM rules, custom programs that send mail (MAILMSG), TTS jobs. Attach: rule or program name, test record, time.
- **To Priority support:** Priority Connect registration problems, OAuth setup that fails in Priority after IT confirms the tenant side is fine, tabula mail account issues in the cloud. Attach: version, method, screenshots of each step, test message result.

## Sources
- [Setting Up Email (SOP 22.1)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- [Sending an Email from a Program (Priority SDK)](https://prioritysoftware.github.io/sdk/Send-Mail)
- [Priority 18.1 User Guide (partner-hosted copy)](https://backoffice.eshbel.com/library/wizards/lang.3/181-userguide.pdf)
- [Priority 22.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority 22.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v22_1_E.pdf)
- [Priority 24.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority 24.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority 25.0 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority 25.1 Release Notes](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Updated Exchange Online SMTP AUTH Basic Authentication Deprecation Timeline (Microsoft)](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)
- [Enable or disable SMTP AUTH in Exchange Online (Microsoft)](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/authenticated-client-smtp-submission)
- [How to set up a multifunction device or application to send email using Microsoft 365 or Office 365 (Microsoft)](https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365)
- [535 5.7.139 Authentication unsuccessful (Microsoft Q&A, community answers)](https://learn.microsoft.com/en-us/answers/questions/512954/535-5-7-139-authentication-unsuccessful)
- [Sign in with app passwords (Google Account Help)](https://support.google.com/accounts/answer/185833)
