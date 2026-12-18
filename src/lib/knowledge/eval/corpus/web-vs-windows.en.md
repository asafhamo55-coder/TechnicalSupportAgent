---
title: Web interface vs Windows client: troubleshooting guide
area: web-vs-windows
language: en
category: Web vs Windows
interface: any
---

# Web interface vs Windows client: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
Priority can be used in two ways: the **web interface** (Priority Web, opened in a browser) and the older **Windows interface** (a program installed on the PC). Both connect to the same data, but some features, menus and file handling work differently. The web interface runs through an **application server** (IIS plus Priority services). If that server or its services are down, the web interface stops working while the Windows client may still work. Many "it works for me but not for the customer" cases come from this difference.

## Key terms
- **Web interface (Priority Web)**: Priority opened in a supported browser at a URL defined when the application server was installed. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **Windows interface**: the installed Priority client program. Some tasks name it directly, for example "open Priority as an administrator" on the Windows interface before installing an upgrade. ([Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations))
- **Application server**: the server (IIS) that delivers Priority to browsers. It is installed with the *Install Application Server* program. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **Priority app service** and **Priority Redis**: two Windows services added to the server. Both must be running for the web interface to work. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **CDN**: the web interface is loaded from Priority's CDN (content network on the internet) unless this was cancelled with the REMOTEH5 system constant. ([Installing the Application Server](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf))
- **system/mail**: the attachments folder on the server. In the web interface, users can only work with files located there. ([Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web))
- **Priority Cloud**: Priority hosted by Priority Software. File handling has extra limits compared with an on-premises installation. ([Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud))
- **Priority Connect**: a Priority cloud service. The *Register with Priority Connect* program (in the Companies form) creates an external unique identifier for a company, used in links Priority generates, such as invoice payment links. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))

## Common problems

### 1. Web interface does not open at all, but the Windows client works
**Symptoms:** The browser shows an error or a blank page at the Priority URL. Users of the Windows client can still work.
**Likely cause:** One of the application server services is stopped, or IIS has a problem.
**Check and fix:**
1. Ask IT to open the list of Windows services on the application server and check that **Priority app service** and **Priority Redis** are both running. The guide states both must be running to access the web interface.
2. Check that the user trying to connect has full server permissions for the Priority directories.
3. Ask IT to check whether a `tabula.ini` file exists in `C:\Users\{username}\AppData\Local\VirtualStore\Windows` (where {username} is the user who installed the application server). If it does, the guide says to delete it.
4. **Unverified — check in your environment:** for cloud customers, the server is managed by Priority, so this goes straight to Priority support.
**How to confirm it's fixed:** The guide's own test: log in as administrator through the URL and open a form such as *Personnel File* (menu: Human Resources), then open a Dashboard (menu path: *Executive Reports > Sales*). Repeat as a regular user.
**Sources:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 2. Browser shows a certificate / security warning
**Symptoms:** "Your connection is not private", certificate error, or the site is blocked on some PCs only.
**Likely cause:** On an intranet, the application server may use a self-signed SSL certificate that was not installed as trusted on that PC. For internet access, the guide requires a certificate from a Certificate Authority with TLS 1.2 or higher, matching the DNS record.
**Check and fix:**
1. Ask whether the customer works on an internal network (intranet) or over the internet.
2. Intranet with self-signed certificate: the guide describes installing the certificate on each workstation into *Trusted Root Certification Authorities*. This is IT work.
3. Internet: the certificate must be from a Certificate Authority, TLS 1.2 or higher. An expired certificate is IT's job to renew. **Unverified — check in your environment:** whether the certificate has simply expired.
4. Note: the Priority Mobile app does not work without a CA certificate (TLS 1.2+), even on the intranet.
**How to confirm it's fixed:** The browser opens the Priority URL with no warning on the affected PC.
**Sources:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 3. Web interface fails on a site that has no internet access (intranet only)
**Symptoms:** Users on a closed network cannot load the web interface or it loads only partly.
**Likely cause:** By default the web interface is loaded from Priority's CDN on the internet.
**Check and fix:**
1. The guide says to cancel CDN use for intranet-only sites: open the *System Constants* form (menu path: *System Management > System Maintenance > Constant Forms*) and change the **REMOTEH5** constant to 0 or 2.
2. After changing the constant, the application server must be reinstalled. This is partner/IT work.
**How to confirm it's fixed:** The web interface loads on the closed network.
**Sources:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 4. A feature or menu exists in one interface but not the other
**Symptoms:** "I can't find X in the browser" or "the instructions say Tools menu but I don't have it."
**Likely cause:** Some features are web-only, some menu names differ, and some programs were Windows-only in older versions.
**Check and fix:**
1. Ask which interface the customer uses, and which version.
2. Known differences from public sources:
   - Running an entity directly: in the Windows interface it is the **Tools** menu; in the web interface it is the **Run** menu, then **Run Entity (Advanced)**. ([Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools))
   - The Automations Hub (macros, business rules, autofill rules) was released as "Supported in the Web interface, only" in v22.0. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
   - From v25.1, the *Run Integrity Checks-SQL Server* program can run in the Web interface "as well as in Windows". ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
   - From v24.0, color themes are no longer supported in the web interface. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
   - An entity whose *Application* value is 4 characters long and ends in 0 is not displayed in the web interface. ([Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web))
3. If a custom screen or program is missing only in the web, send it to the partner/developer with the entity name.
**How to confirm it's fixed:** The customer finds the feature in the interface they use, or understands it is not available there.
**Sources:**
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)

### 5. A custom program works in Windows but fails or does nothing in the web
**Symptoms:** A private (custom) program, document print or "open form" button works in the Windows client but fails, hangs or does nothing in the browser.
**Likely cause:** Priority Web has rules that custom code must follow. The developer portal lists several: EXECUTE cannot run entities that need user input or show output; WINACTIV cannot run entities from a trigger step; EXECUTE WINFORM is not allowed in a procedure step to open a form; and EXECUTE WINACTIV with `-P` and WWWSHOWORDER must be replaced by WINHTML. Files on the user's PC must be moved with an UPLOAD or DOWNLOAD step.
**Check and fix:**
1. Note the exact program name and the steps to reproduce.
2. Confirm the same steps work in the Windows client (if the customer has it).
3. Send it to the partner/developer and mention the [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web) page. This is a code fix, not a user setting.
**How to confirm it's fixed:** The program runs in the browser with the same result as in Windows.
**Sources:**
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)

### 6. Attachments: cannot open, upload or find a file in the web interface
**Symptoms:** A file created by a program is "missing", an attachment link does nothing, or a file on the user's PC cannot be used by a program.
**Likely cause:** In the web interface, users can only work with files in the **system/mail** folder (the attachments folder). Files on the user's own PC must be uploaded to the server first. On Priority Cloud, files cannot be saved directly to system/mail or system/sync, and files in system/sync must have lowercase names.
**Check and fix:**
1. For normal attachments, use the document's **Attachments** button (on the right side of the document from v23.1). There you can drag and drop, view, add, delete, rename or download files. ([Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf))
2. If a file produced by a custom program is not reachable, tell the developer that web users can only access files in system/mail. ([Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web))
3. Cloud customers: if a file uploaded by SFTP to system/sync is ignored, check its name. Priority expects all files and folders there to be entirely lowercase. ([Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud))
**How to confirm it's fixed:** The file opens from the Attachments window or the program finds it.
**Sources:**
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)
- [Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud)

### 7. First-time setup on a PC fails (older web client installation)
**Symptoms:** The first login from a new PC fails, or the web setup page asks to install something and stops.
**Likely cause:** The application server guide says that to install Priority Web on a local client, or run it for the first time, the user must be logged in to Windows with an administrator-level account. It also lists client privileges: full rights to the installation folder (usually `c:\program files\priority`), to the `%TEMP%` folder and to the registry key `HKEY_CURRENT_USER\Software\priority`.
**Check and fix:**
1. Ask IT to run the first login with a Windows administrator account.
2. Ask IT to check the folder and registry privileges listed above.
3. Check that a password is defined for the Priority user. The guide says a password must be defined for each user before they can log in.
4. **Unverified — check in your environment:** whether the customer's current version still installs a local component; newer versions may run fully in the browser.
**How to confirm it's fixed:** The user logs in from that PC and opens a form.
**Sources:**
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)

### 8. Email from Priority opens differently (Outlook)
**Symptoms:** After switching to Microsoft's New Outlook, emails from print programs no longer open automatically; a file downloads instead.
**Likely cause:** From v25.1 Priority supports New Outlook. After running the *Initialize Outlook Definitions* program, where emails used to open in local Outlook, the email file now downloads and must be opened manually, because New Outlook has reduced capabilities.
**Check and fix:**
1. Confirm the customer uses New Outlook and is on v25.1 or later.
2. Explain that the downloaded file is expected behaviour. Open it, edit, and send.
**How to confirm it's fixed:** The user can send the email from the downloaded file.
**Sources:**
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 9. Links from a custom button no longer open in the browser
**Symptoms:** A custom action that used to open a website or a file now does nothing.
**Likely cause:** The developer portal notes that SHELLEX now runs only on files within Priority folders and no longer opens URLs in the browser, reflecting v24.1 security restrictions.
**Check and fix:**
1. Note the button or program name and the customer's version.
2. Send to the developer with a link to the SDK release notes entry.
**How to confirm it's fixed:** The developer's replacement opens the expected file or link.
**Sources:**
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)

## What to ask the customer
- Web interface (browser) or Windows client? Does the problem happen in both?
- Which browser and version? (**Unverified — check in your environment:** the official supported browser list was not found in a public source.)
- Priority version, and cloud or on-premises?
- Internal network only, or over the internet?
- One user / one PC, or everyone? Does it work from another PC or browser?
- The exact error text and a screenshot, including the browser address bar.
- Did anything change: new certificate, server restart, Windows update, Priority upgrade, switch to New Outlook?
- For attachments: file name, size, and where the file is (on the PC or already in Priority)?

## When to escalate
- **To IT:** services stopped (Priority app service, Priority Redis), IIS problems, SSL certificate issues, Windows folder/registry privileges. Attach the error screenshot and the time it happened.
- **To the partner/developer:** a custom program behaves differently in web vs Windows, file paths in custom code, SHELLEX/WINACTIV/EXECUTE issues. Attach the program name, steps, and the result in each interface.
- **To Priority support:** cloud customers whose web interface is down, or application server reinstall questions (for example after changing REMOTEH5). Attach version, URL (without passwords), and screenshots.

## Sources
- [Installing the Application Server (v22.1)](https://cdn.priority-software.com/docs/Install_LiteRich_Applic_Server_22_1_E.pdf)
- [Programming for Priority Web](https://prioritysoftware.github.io/sdk/Priority-Web)
- [Priority Cloud](https://prioritysoftware.github.io/sdk/Priority-Cloud)
- [Debug Tools](https://prioritysoftware.github.io/sdk/Debug-Tools)
- [Installing Your Customizations](https://prioritysoftware.github.io/sdk/Installing-Customizations)
- [Priority SDK Release Notes](https://prioritysoftware.github.io/sdk/Release-Notes)
- [Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
