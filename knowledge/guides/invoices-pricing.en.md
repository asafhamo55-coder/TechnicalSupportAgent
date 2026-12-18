---
title: Invoices, pricing and payments: troubleshooting guide
area: invoices-pricing
language: en
category: Invoices & pricing
interface: any
---

# Invoices, pricing and payments: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
This area covers money documents in Priority: customer (sales) invoices, credit invoices, vendor invoices and the payments made to vendors. It also covers the Israeli rule that many invoices need an allocation number (מספר הקצאה) from the Tax Authority, plus VAT, currency and exchange rates, and closed periods at year end. Most problems here come from a missing setting, a closed date or period, or a failed connection to the Tax Authority, not from a bug.

## Key terms
- **Finalize (close) an invoice**: turn a draft invoice into a final one. In vendor invoices you run *Finalize Invoice/Memo* from the Actions list, and the *Final* field shows Y. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
- **Allocation number**: a number the Israel Tax Authority gives to an invoice so the customer can deduct the VAT. In Priority it appears in the **Tax Authorities ID** field of the invoice. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
- **Financial Constants**: a settings form with system-wide finance values, such as *AmountRequiringApp* (the minimum amount that needs an allocation number) and *AutoAllocation* (get the number automatically when the invoice closes). ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
- **Financial Documents form**: settings per financial document type, including date limits and the *Prevent Inv Close* checkbox. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf), [Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
- **Fiscal year / fiscal period**: the accounting year and its months, defined in the *Define Fiscal Years* form and its *Fiscal Periods* subform. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
- **Document Numeration Templates**: the numbering rules for documents, prepared each year by *Open Numeration Templates*. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
- **Flag Invoices for Payment**: the form and program that mark vendor invoices to be paid. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
- **Priority Connect**: the Priority service that links the company to the Tax Authority. On-prem sites need an application server connected to it. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))

## Common problems

### 1. Invoice did not get an allocation number, or the Tax Authority connection fails
**Symptoms:** "The invoice has no allocation number", an error 400, 401, 406 or 5XX, or a message that the request was rejected.
**Likely cause:** The connection to the Tax Authority expired (it must be renewed every three months), the user's authorization at the Tax Authority is not complete, the network blocks the Tax Authority address, or the invoice does not meet the rules (for example, it has no VAT or the customer's VAT file number is missing).
**Check and fix:**
1. Ask for the exact error number. According to the SOP: errors 400 and 401 mean a connection problem with Priority Connect or an authentication problem with the Tax Authority; errors 5XX mean a communication problem with Priority Connect or the Tax Authority; error 406 means the certification process was not completed. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
2. Check if the connection token expired. Version 25.0 added the *Check Token Expiry-Tax Authority* program, which shows the exact expiry date. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
3. To renew, run *Set Up Link to Tax Authority(IL)* (path: *Financials > General Ledger > Financial Statements > Taxes > Web Interfaces-Tax Authorities(IL)*). Leave company "000" for the main company, or run it for each subsidiary. Mark *Receive Reminders* and give an email to get reminders before expiry. The authorized employee logs in to the Tax Authority site and enters an SMS or email code. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf), [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
4. If it is a network issue, the network admin must allow access to `https://secapp.taxes.gov.il/` and `https://p.priority-connect.online`. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
5. Check the customer: the *VAT File No.* must be filled in the *Customers* form, and business customers need value 2 or 3 in *Type of Tax File*. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
6. If allocation happens automatically on closing (*AutoAllocation* = 1), failures go to the *Errors - Auto Submit to Tax Auth* form. Any authorized user can handle them there, not only the person who closed the invoice. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
7. To retry one invoice: open the final invoice and run *Get Invoice Alloc from Tax Auth* from the Actions list. For many invoices: run *Get Inv Allocations fr Tax Auth* from the same menu path. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
8. If the Tax Authority rejects the request, the user picks one of: continue without approval, cancel the invoice, cancel and create a zero-VAT invoice, or (from 2025) request a hearing. Warn the customer: after "cancel" or "cancel and zero-sum" they cannot ask again for that invoice. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
**How to confirm it's fixed:** The number appears in the *Tax Authorities ID* field of the invoice, and the request shows in the *Allocation History-Tax Authority* form.
**Sources:**
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 2. "Which invoices need an allocation number?" (threshold questions)
**Symptoms:** The customer asks why an invoice was or was not sent to the Tax Authority, or the amount threshold seems wrong.
**Likely cause:** The threshold amount (before VAT) in the *AmountRequiringApp* financial constant is out of date. The legal threshold changed several times.
**Check and fix:**
1. The rule applies when the amount before VAT is above the threshold, the invoice includes VAT, and the customer is a licensed dealer. You can still ask for a number for any invoice. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
2. Threshold history from Priority sources: 25,000 NIS lowered to 20,000 NIS (version 25.0 has a cloud program for this); Priority's Israeli page says 10,000 NIS from 1.1.26 and 5,000 NIS from 1.6.26. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf), [Priority IL allocation page](https://www.priority-software.com/il/erp/invoice-tax-regulation/))
3. Check the value of *AmountRequiringApp* in *Financial Constants*. The SOP says it must be updated according to Tax Authority publications. Since version 24.1 only the taxable amount counts against the threshold. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf), [Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf))
4. For cloud companies, the Hebrew year-end guide for 2025 says Priority updates the constant's value, and the IL page says cloud customers "do not need to do anything". The same guide warns the change takes effect immediately. ([Year End 2025, Hebrew](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf), [Priority IL allocation page](https://www.priority-software.com/il/erp/invoice-tax-regulation/)) **Unverified — check in your environment:** that the current value matches today's legal threshold.
**How to confirm it's fixed:** Run *Get Inv Allocations fr Tax Auth*; since version 25.0 it lists only invoices that need a number. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
**Sources:**
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [Priority | Invoice allocation numbers by the Tax Authority (Hebrew)](https://www.priority-software.com/il/erp/invoice-tax-regulation/)
- [הנחיות מעבר שנה ל-2025 (Year End 2025, Hebrew)](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 3. Vendor invoice will not finalize, or its allocation number fails validation
**Symptoms:** A vendor (purchase) invoice cannot be closed, or a message says the allocation number is not valid.
**Likely cause:** The *Prevent Inv Close* checkbox in *Financial Documents* blocks vendor invoices at or above the threshold that have no allocation number. Or the number typed is wrong, or the vendor's VAT number is missing.
**Check and fix:**
1. In the *Vendors* form, make sure *VAT Number-Vendor* is filled in (for a consolidated business, use the single business number). ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
2. In the invoice, fill *Vendor Number*, *Date* and *Invoice Number*. Then run *Get/Verify Allocation-Purch Inv* from the invoice to get or check the number. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
3. If validation fails, delete the number and run the program again. For a final invoice, delete it in the *Revision of Invoice Details* form; for a pending invoice, delete it in the invoice itself. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
4. To cancel a vendor invoice that has an allocation number, type the allocation number in the input of the *Cancel Document* action. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
**How to confirm it's fixed:** The invoice closes and the *Tax Authorities ID* field holds the number.
**Sources:**
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 4. Sales invoice will not finalize because of the credit limit
**Symptoms:** The invoice opened fine but fails when the user tries to close it, with a credit limit message.
**Likely cause:** From version 24.1 the credit check runs when the invoice is finalized, not when it is opened. The *CreditChkOnInvClose* constant can block finalizing invoices that exceed the credit limit.
**Check and fix:**
1. Confirm the version (24.1 or later) and the exact message.
2. Ask the customer's finance manager whether the customer's credit limit should be raised or the invoice approved another way. Do not change it yourself.
3. **Unverified — check in your environment:** the exact screen where the customer's credit limit is set.
**How to confirm it's fixed:** The invoice finalizes after the limit is changed or the balance is paid.
**Sources:**
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)

### 5. Cannot open documents for a date (new year, or a back-date)
**Symptoms:** "Cannot record documents for 1/1" or for last year; no document number is given.
**Likely cause:** The new fiscal year was not defined, numbering for the year was not opened, or the document type has a limit on how far back or forward it can be dated.
**Check and fix:**
1. Make sure the year exists in *Define Fiscal Years*. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
2. Run *Open Numeration Templates* for the year. Check the *Preview* field in *Document Numeration Templates*. Once the first document of a type is recorded in the new year, its numbering cannot change. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
3. Check the *Financial Documents* (or *Inv. Transaction Documents*) form for a pre- or post-date limit on that document type. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
4. If numbers run out, run *Extend Document No.* (from version 20.1) in *Document Numeration Templates*. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
**How to confirm it's fixed:** A test document for that date is created and gets a number.
**Sources:**
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 6. Cannot record a journal entry or invoice in a closed period
**Symptoms:** Posting to an earlier month or last year is refused; only the accountant should be allowed.
**Likely cause:** The fiscal period is closed, or the new period was never opened.
**Check and fix:**
1. For a new period: run *Open Fiscal Period* for the period of the entry. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
2. For a closed period: the accountant can be listed in *Users Authorized for Closed Per.* (a subform of *Fiscal Periods*, inside *Define Fiscal Years*). ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
3. If entries were added to last year: from version 22.1 opening balances update automatically; in 22.0 or lower, run *Transfer Opening Balances* again. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
**How to confirm it's fixed:** The authorized user can post; the trial balance agrees. If it does not, the SOP suggests *Update Account Balances*, then *Transfer Opening Balances*, then the *Check Journal Entries* report.
**Sources:**
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 7. Wrong VAT rate on an invoice
**Symptoms:** The invoice shows 17% instead of 18%, or the customer invoices old deliveries and wants the old rate.
**Likely cause:** The VAT rate was not updated, or the invoice date decides the rate when it should be the supply date.
**Check and fix:**
1. For cloud customers, version 25.0 added a program that changes VAT from 17% to 18% automatically. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
2. In version 25.1, sales invoice forms (not export invoices) have a *Tax Calculation Date* field, so the VAT rate of the supply date can be used, even per line. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
3. For a manual change, the Hebrew year-end guide for 2025 says to add new records in the VAT settings screen (*הגדרות מע"מ*) for each VAT type, valid from 1.1.25, and points to a separate Xpert SOP for the full process. Ask the partner or accountant to do this. ([Year End 2025, Hebrew](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf))
**How to confirm it's fixed:** A new test invoice shows the expected rate.
**Sources:**
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [הנחיות מעבר שנה ל-2025 (Year End 2025, Hebrew)](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 8. Wrong exchange rate or currency amount
**Symptoms:** A foreign-currency invoice or payment shows an old rate, or the paid amount differs from the invoice.
**Likely cause:** Exchange rates were not loaded for the day, or the payment uses a different currency or rate date than expected.
**Check and fix:**
1. Rates are loaded by *Get Exchange Rates* and, in Israel, *Import Israel Bank Exch. Rates*. In multi-company setups (version 25.1) these can run once every 10 minutes for companies marked *MultiCo Exch Rates*. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
2. For vendor payments, the *InvPayExch* constant decides which exchange-rate date adjusts the payment when the invoice currency differs from the payment currency. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
3. In *Prepare Payment*, the *Payment Currency* field offers the invoice currency, the vendor's billing currency, or the bank account currency. Ask which was chosen. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
**How to confirm it's fixed:** The rate for the date exists and a new document shows the right amount.
**Sources:**
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Vendor Payments](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf)

### 9. Vendor invoice is not picked up for payment, or a check prints wrong
**Symptoms:** *Flag Invoices for Payment* skips an invoice; a payment cannot be finalized; a check needs reprinting.
**Likely cause:** The invoice is not final, the vendor is blocked for payment, the vendor's *No Payment After* date passed, or the payment is in *Checking* status.
**Check and fix:**
1. The invoice must be closed (*Final* = Y). ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
2. In *Financial Parameters for Vendors*, check the vendor's status allows payment and the *No Payment After* date has not expired. Also check the invoice's *Checking* checkbox in *Flag Invoices for Payment* is not marked. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
3. A payment in *Checking* status cannot be finalized until the assigned person changes the status. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
4. Installments: only installments due inside the chosen period are flagged automatically. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
5. Reprint a check: in *Update Check Numbers*, delete the check number, then rerun the print program from *Check Payments*. If a check was spoiled, run *Void the Check* first. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
6. Only small fixes (for example *Details*) are allowed in a final payment, using *Revision of Payment Details*. ([Vendor Payments SOP](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf))
**How to confirm it's fixed:** The payment is final and a journal entry was posted automatically.
**Sources:**
- [Vendor Payments](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf)

### 10. Price missing or wrong on an order or invoice
**Symptoms:** The line shows price 0, an old price, or the wrong discount.
**Likely cause:** No public Priority source describing price lists was found.
**Check and fix:**
1. **Unverified — check in your environment:** which price list is linked to the customer, whether the part has a price in that list for the document's currency and date, and whether a customer-specific price or discount applies.
2. Ask for the document number, the customer, the part and the price they expected, and send it to the partner if the setup is unclear.
**How to confirm it's fixed:** A new test line takes the expected price.
**Sources:**
- None found in public Priority sources.

## What to ask the customer
- Priority version (*Help > About Priority*) and whether it is cloud or on-prem. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
- Web or Windows interface.
- Invoice type (sales, multi-shipment, credit, vendor) and the invoice number.
- The exact error text or number (for allocation: 400, 401, 406 or 5XX) and a screenshot.
- Is it one invoice, one user, or all? Is it one company or all subsidiaries?
- When did the Tax Authority connection last get renewed? Who is the authorized employee?
- What changed recently: an upgrade, a new year, a new VAT rate, new permissions?

## When to escalate
- **To IT/network:** Tax Authority errors 400/401/5XX that continue after renewing the link, or if the addresses `secapp.taxes.gov.il` and `p.priority-connect.online` are blocked. Attach the error text and time.
- **To the customer's Priority partner:** price list setup, constants such as *AmountRequiringApp*, *AutoAllocation*, *CreditChkOnInvClose*, *InvPayExch*, numbering templates, closed period rights. Attach screenshots of the document and settings.
- **To Priority support:** on-prem customers missing regulation updates (the CU file from Xpert), the *Check Journal Entries* report still finding bad entries (the Year End SOP says to open a service call with its output), or a need to request allocation for invoices with an external document number (this needs written Tax Authority approval and Priority Support to enable it). ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf), [Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
- **To the customer's accountant:** rejected allocation requests (which of the four options to pick) and anything about the legal threshold.

## Sources
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [Priority | Invoice allocation numbers by the Tax Authority (Hebrew)](https://www.priority-software.com/il/erp/invoice-tax-regulation/)
- [Vendor Payments](https://cdn.priority-software.com/docs/SOP_VendPayment_23_0_E.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)
- [הנחיות מעבר שנה ל-2025 (Year End 2025, Hebrew)](https://cdn.priority-software.com/docs/YearEnd2024_2025_H.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
