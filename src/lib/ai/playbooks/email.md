<!-- DRAFT — pending Asaf review -->
# Email playbook: Priority mail sending

Use this playbook for any ticket where Priority does not send, receive or record email: documents mailed from a form, mail from BPM/MAILMSG, TTS (scheduler) mail, or the Outlook integration. Work the sections in order. Section 1 always comes first, because the answer decides which later sections apply.

How to read this playbook:
- **Fact** = stated in a cited source.
- **Hypothesis** = experience-based or inferred; always run the confirm step before telling the customer it is the cause.
- Quote error text, form names and codes exactly as the customer reports them.

Main sources:
- Priority SOP, Setting Up Email (v22.1): https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html
- Priority SDK, Sending an Email from a Program (MAILMSG): https://prioritysoftware.github.io/sdk/Send-Mail
- Microsoft, Exchange Online SMTP AUTH basic authentication deprecation timeline: https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835
- Microsoft, Authenticate an IMAP, POP or SMTP connection using OAuth: https://learn.microsoft.com/en-us/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth
- Microsoft, Set up a multifunction device or application to send email using Microsoft 365: https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365

## 1. First question: which mail method, and when was it last defined?

Ask before anything else:
1. Which of the three methods is defined? Priority supports three **mutually exclusive** methods (Fact, SOP):
   - **Gmail / Office 365 via OAuth2.** Requires **Priority Connect**. Defined in *Options Menu > Mail > Mail Options*.
   - **Microsoft Outlook.** Requires the **Priority plugin** for Outlook to be installed on the workstation.
   - **Other Servers (SMTP).** The SMTP server is defined in the *Mail Servers* form (**MAILSERVERS**): server, SMTP port, SSL/TLS. It is then selected in *Mail Options > Other Servers*.
2. When was the method last defined or changed, and by whom? Did anything change around the time mail stopped (Microsoft 365 tenant policy, password change, Priority upgrade, new workstation, move to New Outlook)?
3. Which path fails: mail sent by a user from a form, mail from BPM/MAILMSG (server side, https://prioritysoftware.github.io/sdk/Send-Mail), or mail from TTS? Does it fail for every user or for one?
4. The exact error text, if any, and the Priority version and interface (Windows / web).

Key rule: the methods are mutually exclusive, so **defining one method wipes or replaces the previous one** (spec §7; the SOP describes them as alternatives). A customer who "just tried Outlook for a moment" may have removed a working SMTP or OAuth definition. Confirm: open *Mail Options* and record which method is currently selected and what is filled in; compare with what the customer believes is configured.

## 2. Microsoft basic SMTP AUTH is being disabled: `535 5.7.3` / `5.7.139`

Fact (Microsoft timeline post): Exchange Online disables **basic authentication for SMTP AUTH by default for existing tenants at the end of December 2026**. SMTP AUTH with **OAuth is not being retired**. https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835

Applies when the method is **Other Servers (SMTP)** pointing at Microsoft 365 (for example `smtp.office365.com`) with a username and password.

Symptoms:
- `535 5.7.3 Authentication unsuccessful`
- `5.7.139 Authentication unsuccessful, ...` with a reason such as basic authentication being disabled, SMTP client authentication being disabled for the tenant or mailbox, or the user being locked by security defaults.

Hypothesis: mail that worked for years stops around the cutoff date, or right after the tenant admin changed authentication policy, with no change on the Priority side.

Confirm:
- Ask the tenant admin whether basic authentication for SMTP AUTH is disabled for the tenant (or whether Security Defaults are on).
- Reproduce with *Send Test Message* (section 10) and capture the full server reply.

Fix:
- Preferred: move to **Gmail / Office 365 via OAuth2 (Priority Connect)** (section 1). The tenant admin may need to grant consent. An Office 365 "Approval required" pane during authorization is covered in Priority KB **FQI2500230_H**.
- Alternative for SMTP-only senders: one of the Microsoft options for devices and applications (SMTP AUTH client submission, direct send, or an SMTP relay connector): https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365 . SMTP AUTH with OAuth is described at https://learn.microsoft.com/en-us/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth . Hypothesis: the Priority *Other Servers* form takes a username and password, not an OAuth token, so OAuth SMTP is reached through Priority Connect, not MAILSERVERS. Confirm this with Priority before recommending it.
- `535 5.7.3` also appears for a plain wrong password or an expired or locked account. Rule that out before blaming the deprecation.

## 3. `5.7.57`: client not authenticated

Symptom: `5.7.57` (for example `530 5.7.57 Client not authenticated to send mail`).

Hypothesis, in order of likelihood:
1. The SMTP definition in MAILSERVERS has no username and password, or authentication is not enabled, so the server treats the sender as anonymous.
2. Wrong port or encryption: authentication is never reached because TLS was not negotiated first (see section 4).
3. The client is pointed at the Microsoft 365 SMTP AUTH endpoint while expecting an unauthenticated relay. Anonymous sending needs **direct send** or an **SMTP relay connector** instead (Microsoft MFP/app doc linked in section 2).

Confirm: open the MAILSERVERS record and check the credentials, port and SSL/TLS values; then run *Send Test Message* and capture the reply.

Fix: enter the mailbox credentials (if basic SMTP AUTH is still allowed for the tenant; see section 2), correct the port/TLS (section 4), or switch to OAuth via Priority Connect.

## 4. Port and TLS combinations: 587 STARTTLS vs 465 SSL

Port and encryption must match:
- **587 + STARTTLS (TLS).** The connection starts in plain text and upgrades. This is the port Microsoft documents for SMTP AUTH client submission to `smtp.office365.com` (Microsoft MFP/app doc, section 2).
- **465 + implicit SSL.** TLS from the first byte. Common for Gmail (`smtp.gmail.com`) and many hosted servers.
- **25.** Server-to-server or relay. Often blocked outbound by ISPs and cloud hosts.

Hypothesis: a mismatch (SSL selected with port 587, or TLS/STARTTLS with port 465) usually shows as a **timeout or handshake failure**, not as an authentication error. A firewall blocking the port shows as a connection timeout.

Confirm:
- Read the port and the SSL/TLS values in the MAILSERVERS record.
- From the Priority application server (on-prem), test that the port is reachable, e.g. PowerShell `Test-NetConnection smtp.office365.com -Port 587`.

Fix: set a matching pair (587 + TLS, or 465 + SSL, as the mail provider documents), then re-run *Send Test Message*.

## 5. Authenticated SMTP must be enabled per mailbox

Fact (Microsoft MFP/app doc): SMTP AUTH client submission requires SMTP AUTH to be enabled for the **sending mailbox**. It can be enabled or disabled at the tenant level and overridden per mailbox.

Symptom: `535 5.7.3` or `5.7.139` for one sending mailbox while other mailboxes in the same tenant work, or right after a new sending mailbox was created.

Confirm (tenant admin):
- Microsoft 365 admin center > Users > Active users > the sending user > Mail > Manage email apps > **Authenticated SMTP** is checked.
- Or PowerShell: `Get-CASMailbox <mailbox> | Format-List SmtpClientAuthenticationDisabled` (per mailbox) and `Get-TransportConfig | Format-List SmtpClientAuthenticationDisabled` (tenant).

Fix: enable Authenticated SMTP for that mailbox. Note that this only helps until basic SMTP AUTH is disabled for the tenant (section 2). Plan the move to OAuth at the same time.

## 6. App passwords die with basic auth

Fact (Microsoft timeline post): **app passwords are basic authentication**. When basic SMTP AUTH is disabled, an SMTP definition that uses a Microsoft 365 app password (often set up to bypass MFA) stops working, even if the password itself is correct.

Symptom: the same `535 5.7.3` / `5.7.139` errors as in section 2, on a setup that "has an app password, so MFA is not the problem".

Confirm: ask whether the MAILSERVERS password is an app password, and check the tenant's basic-auth status (section 2).

Fix: do not issue a new app password. Move to OAuth (Priority Connect) or to a Microsoft relay option (section 2).

Hypothesis (Gmail): Google app passwords are a separate mechanism and are not affected by the Microsoft change. Treat Gmail cases on their own facts.

## 7. Outlook option missing: plugin not installed

Fact (SOP): the **Microsoft Outlook** method requires the **Priority plugin** for Outlook.

Symptom: the Outlook option is missing or disabled in *Mail Options*, or mail opens nothing in Outlook.

Hypothesis: the plugin is not installed on this workstation (new PC, Office reinstall, a different Windows user), or the user moved to **New Outlook**.

Confirm: check the installed Office add-ins / installed programs for the Priority plugin on the user's machine; ask whether they use classic Outlook or New Outlook.

Fix: install the Priority plugin. For New Outlook, Priority release notes for 25.1 describe an **"Initialize Outlook Definitions"** action. Confirm the exact steps for the customer's version in the 25.1 release notes before quoting them.

## 8. Constant `MAILCRM` ("Record Email as Task")

Fact (SOP): the system constant **`MAILCRM`** controls the **"Record Email as Task"** behavior, i.e. whether a sent email is recorded as a task (CRM activity).

Symptom: emails are sent but do not appear as tasks, or appear as tasks when the customer does not want that.

Confirm: check the value of `MAILCRM` in the system constants and compare it with the expected behavior. Hypothesis: the change applies to mail sent after it is made, possibly only after the user logs in again. Confirm on a test mail.

Fix: set `MAILCRM` per the SOP.

## 9. TTS group mail not sent

Applies to mail sent by **TTS** (the scheduler), e.g. scheduled reports or BPM mail to a Priority group.

Source: Priority KB **FQ22000067_H** (TTS mail to a group is not sent).

Hypothesis: TTS runs as the system user (tabula), not as the person who scheduled the job. It therefore needs a **mail account defined for the tabula user**, plus group members with valid email addresses. A user-level mail setup that works interactively says nothing about TTS. Server-side MAILMSG sending (https://prioritysoftware.github.io/sdk/Send-Mail) depends on the same server-side mail definition.

Confirm:
- Does mail to a **single user** from TTS work, while mail to a **group** fails? Then check the group's members and their email addresses (FQ22000067_H).
- Does no TTS mail work at all? Then check the mail account defined for tabula, and the TTS service status.

Fix: follow FQ22000067_H. Define or repair the tabula email account, and correct group membership and addresses.

## 10. "Send Test Message": always close the loop

Fact (SOP): after defining the mail method, use **"Send Test Message"** to verify the setup.

Use it:
- **Before** changing anything, to capture the exact current error (it is the strongest evidence for sections 2 to 6).
- **After** every change, to prove the fix.

Hypothesis: if *Send Test Message* succeeds but real documents still fail, the problem is not the transport. Look at the sending path instead: TTS (section 9), server-side MAILMSG, recipients (group or contact addresses), or `MAILCRM` recording (section 8).

Before closing the case, record which method is now configured and the date. This is the answer to section 1 next time.
