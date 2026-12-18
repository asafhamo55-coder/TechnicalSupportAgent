---
title: Inventory and warehouses: troubleshooting guide
area: inventory
language: en
category: Inventory
interface: any
---

# Inventory and warehouses: troubleshooting guide

> Compiled by AI from public Priority Software sources on 2026-12-17. Every claim cites its source. Items marked **Unverified** could not be confirmed in a public source: check them in your environment before relying on them.

## What this area is
This area covers stock in Priority: parts (items), warehouses and bins, the documents that move stock (goods receipts, shipping documents, returns, transfers), inventory counts, and lot and serial numbers. Many companies also post inventory to the general ledger ("perpetual inventory"), so a stock problem can show up as a finance problem. Most issues come from a control that blocks a move on purpose (negative stock, serial number rules, a closed date), or from a count or posting that was not finished.

## Key terms
- **Part / item**: anything the company stocks or sells. Finance settings per part are in the *Financial Parameters for Parts* form. ([Tax Authority SOP](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf))
- **Goods Receiving Voucher (GRV)**: the document that records goods arriving from a vendor. ([Priority blog: warehouse inventory](https://www.priority-software.com/blog/how-to-manage-warehouse-inventory/), [Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
- **Inv. Transaction Documents**: the settings form per type of inventory document (date limits, posting options). ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf), [Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
- **Inventory Count**: the form for a stock count. It compares the *Calculated Qty* (what Priority thinks) with the counted quantity. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
- **Bins in Warehouse**: the sublevel of the *Warehouses* form that lists storage locations (bins). ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
- **Catalogue of Parts w/Serial Nos.**: the form that holds each serial number and its history. ([Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf))
- **Logistic Constants**: system-wide logistics settings, for example *ISerialTrans* (how strictly serial number moves are controlled). ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
- **Perpetual inventory**: posting inventory movements to the ledger with the *Post Inventry Accounting Entries* program (spelled this way in Priority). ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))

## Common problems

### 1. "Cannot record the transaction: stock would go negative"
**Symptoms:** A shipment, issue or transfer is refused because the warehouse does not have enough stock.
**Likely cause:** From version 23.1, companies working with *online perpetual inventory* get an automatic block on inventory transactions that would make a warehouse balance negative. This is on purpose, to keep the ledger and stock value in step.
**Check and fix:**
1. Confirm the version (23.1 or later) and whether the company uses online perpetual inventory. ([Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf))
2. Check the real stock: was the goods receipt or transfer into this warehouse recorded and finalized? Often the receipt is still pending, or was recorded to a different warehouse.
3. Record the missing receipt or transfer first, then retry.
4. **Unverified — check in your environment:** the exact setting that turns this block on or off, and whether any user group is exempt. Do not ask to disable it without the finance manager.
**How to confirm it's fixed:** The original transaction saves, and the warehouse balance is zero or positive.
**Sources:**
- [Priority Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)

### 2. Cannot record an inventory document for a date (new year or back-dated)
**Symptoms:** A receipt or shipment cannot be dated 1/1 or last year; no document number is given.
**Likely cause:** The new fiscal year or numbering is not ready, the document type has a date limit, or someone ran *Calculate Balance for Date* to lock earlier transactions.
**Check and fix:**
1. Check the year exists in *Define Fiscal Years* and that *Open Numeration Templates* was run for it. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
2. In *Inv. Transaction Documents*, check for a pre- or post-date limit on that document type. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
3. The year-end SOP says that to prevent inventory transactions in the old year, companies run a past balance for 31 December with *Calculate Balance for Date*. If this was done, back-dating before that date is expected to fail. Ask the finance team before changing anything. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
**How to confirm it's fixed:** A test document for the allowed date gets a number.
**Sources:**
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 3. Inventory count does not match the balance
**Symptoms:** After a count, the stock report shows a different quantity than what was counted; or the user wants to approve all count lines at once.
**Likely cause:** Inventory transactions were recorded for the same period after the count was prepared, so the *Calculated Qty* is out of date.
**Check and fix:**
1. Make sure the lines of the last count are not selected in *Approve Counted Qty*. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
2. Run *Prepare for Recount*. It updates the *Calculated Qty* field in a new inventory count. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
3. To approve all lines at once, run *Approve Inventory Count* from the Direct Activations (Actions) of the *Inventory Count* form. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
4. For WMS counts: version 25.0 added a definition so items found in an unexpected location get their own line instead of overwriting the planned line. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
5. The full process is in the *Inventory Counts* SOP in Xpert (not public). ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
**How to confirm it's fixed:** The new count's calculated quantity matches the stock report before approval.
**Sources:**
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

### 4. Serial number movement is blocked, or a serial is in the wrong place
**Symptoms:** "The serial number does not match", a transaction with a serialized part is refused, or the user cannot edit the location of a serial number.
**Likely cause:** The *ISerialTrans* logistic constant is set to 2 (tight control). Then Priority blocks inventory transactions that do not match the serial number records (value 1 only warns).
**Check and fix:**
1. Check *ISerialTrans* in *Logistic Constants*. Different values can be set per user or group in the *Logistic Constant per Group/User* sublevel, for example 2 for everyone and 1 for the system manager. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
2. Look at the serial number's history in *Catalogue of Parts w/Serial Nos.*. From version 24.1 its *Audit Trail for Item* shows *From Warehouse* and *To Warehouse*. ([Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf))
3. From version 25.1, with *ISerialTrans* = 2, location fields in *Catalogue of Parts w/Serial Nos.* cannot be changed by hand; move the serial with a proper inventory transaction instead. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
4. For count differences, version 25.0 added the *Discrepancies in Calc Serial Qty* report, and blocks approving counts that would break serial inventory. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
5. Multi-company: the *Multi-Co. Serial Number Location* form finds a serial in all companies. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
**How to confirm it's fixed:** The serial's current warehouse in its history matches the document's "from" warehouse, and the transaction saves.
**Sources:**
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)

### 5. Warning about a blocked bin when starting a warehouse task
**Symptoms:** A WMS warehouse task shows a warning that a bin is blocked.
**Likely cause:** Someone marked the bin as temporarily unavailable with the *Blocked Bin* checkbox.
**Check and fix:**
1. Open *Warehouses* > *Bins in Warehouse* and look at the *Blocked Bin* checkbox for that bin. ([Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf))
2. Ask the warehouse manager whether the bin is ready again. If yes, they clear the checkbox; if not, pick from another bin.
3. In version 24.0, a worker can choose a *Target Bin* in *Warehouse Tasks > Target Document Details*; if none is chosen, the normal logic picks one. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
**How to confirm it's fixed:** The task starts without the warning.
**Sources:**
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 6. Stock value in the ledger does not match the inventory valuation
**Symptoms:** The accountant says the inventory account balance is different from the inventory value report.
**Likely cause:** Some inventory transactions were not posted by *Post Inventry Accounting Entries* (for example because of invalid data), entries are still pending, or a warehouse is linked to the wrong account.
**Check and fix:**
1. Run *Check Detailed Part Invent Value*. It compares the ledger balance with the logistic valuation and shows, per part, the account definition, accounting family and warehouse. You can include pending journal entries. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
2. Run *Perpetual Inventory Transactions* or *Perp. Inv. Transactions -Details* with the input that finds transactions that could not be posted. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
3. Check the *PostInvent Accounting Entry Log* for when the posting program ran and for which periods. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
4. From version 23.1, a finalized inventory document can be reopened for editing even after posting; its journal entry is cancelled. ([Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf))
5. Version 25.1 blocks linking warehouses that are not included in inventory value to inventory-type balance sheet accounts. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
6. Valuation reports are in the Financial menu, under *Cost Analysis for Businesses*. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
**How to confirm it's fixed:** After posting, *Check Detailed Part Invent Value* shows no difference (or an explained one).
**Sources:**
- [Priority Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 7. Goods receipt and vendor invoice quantities do not match
**Symptoms:** The vendor invoice was entered before the goods arrived, or goods came in several receipts, and the GRV cannot be linked to the invoice.
**Likely cause:** One invoice line covers quantities from several receipts.
**Check and fix:**
1. In version 25.1, use the *Split Invoice Line* form to divide an invoice line into several lines with different quantities and link each to its GRV. Prices, discounts and currency are kept. ([Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf))
2. At year end, run the *Unbilled GRV's* report on the last day; it only shows the current date. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
**How to confirm it's fixed:** Each invoice line is linked to a receipt and the GRV no longer shows as unbilled.
**Sources:**
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)

### 8. Delivery note or return has a temporary number starting with "T" (version 26.0, Israel)
**Symptoms:** After upgrade, a new shipping document or return shows a number like "T…" and is missing from the unified-format file.
**Likely cause:** Version 26.0 added controls to shipping documents, customer returns and returns to vendors: a new document gets a temporary number (T) until it is closed with a final status, and only final documents are included in the unified-format file.
**Check and fix:**
1. Explain that this is expected. Finalize the document to get its real number. ([Priority IL allocation page](https://www.priority-software.com/il/erp/invoice-tax-regulation/))
2. **Unverified — check in your environment:** the exact action name for finalizing each document type.
**How to confirm it's fixed:** After finalizing, the document has a permanent number.
**Sources:**
- [Priority | Invoice allocation numbers by the Tax Authority (Hebrew)](https://www.priority-software.com/il/erp/invoice-tax-regulation/)

### 9. A service item (for example a shipping fee) is missing from the shipping document or invoice
**Symptoms:** The sales order has a non-stock line, but it does not appear on the shipping document.
**Likely cause:** Non-inventory items are not picked in WMS, so they are left out unless set otherwise.
**Check and fix:**
1. From version 24.0, the *Inventory Parameters for Parts* form can define that non-inventory items from sales orders appear on shipping documents or invoices. ([Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf))
**How to confirm it's fixed:** A new shipping document from the same order shows the line.
**Sources:**
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)

### 10. Lot number from a vendor barcode was not recorded
**Symptoms:** A GS1 barcode with a lot was scanned, but the lot is empty on the transaction.
**Likely cause:** From version 25.0, if the scanned lot number exists in Priority it is updated in the transaction; otherwise the system ignores it.
**Check and fix:**
1. Check if the lot already exists in Priority. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
2. GS1 field mapping is set in the *WMS Application Generator*; send mapping questions to the partner. ([Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf))
**How to confirm it's fixed:** A new scan fills the lot.
**Sources:**
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)

## What to ask the customer
- Priority version (*Help > About Priority*), cloud or on-prem, web or Windows, desktop or WMS mobile app. ([Year End 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf))
- Document type and number, part number, warehouse (and bin), quantity, date.
- Exact error text and a screenshot.
- Is the part managed by lot or serial number?
- Does the company use perpetual inventory (posting stock to the ledger)?
- One user or all? One warehouse or all? What changed (upgrade, new year, a count, new settings)?

## When to escalate
- **To the customer's Priority partner:** changing *ISerialTrans*, negative-stock controls, WMS definitions, GS1 mapping, document type date limits. Attach screenshots of the document, the part and the setting.
- **To the customer's finance team or accountant:** ledger vs valuation gaps, reopening finalized documents, *Calculate Balance for Date* locks. Attach the *Check Detailed Part Invent Value* output.
- **To Priority support:** a confirmed product error (same steps fail on a clean test), with version, steps to reproduce and screenshots.
- **To IT:** WMS handheld devices that cannot connect or scan (network or device problem).

## Sources
- [Year End: Preparing for 2025](https://cdn.priority-software.com/docs/YearEnd2024_2025_E.pdf)
- [Priority Release Notes v22.0](https://cdn.priority-software.com/docs/Release_Notes_v22_0_E.pdf)
- [Priority Release Notes v23.1](https://cdn.priority-software.com/docs/Release_Notes_v23_1_E.pdf)
- [Priority Release Notes v24.0](https://cdn.priority-software.com/docs/Release_Notes_v24_0_E.pdf)
- [Priority Release Notes v24.1](https://cdn.priority-software.com/docs/Release_Notes_v24_1_E.pdf)
- [Priority Release Notes v25.0](https://cdn.priority-software.com/docs/Release_Notes_v25_0_E.pdf)
- [Priority Release Notes v25.1](https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf)
- [Receiving Invoice Allocation Numbers from the Tax Authority (IL)](https://cdn.priority-software.com/docs/SOP_Tax_Authorities_IL_25_0_E.pdf)
- [Priority | Invoice allocation numbers by the Tax Authority (Hebrew)](https://www.priority-software.com/il/erp/invoice-tax-regulation/)
- [Priority blog: How to manage warehouse inventory](https://www.priority-software.com/blog/how-to-manage-warehouse-inventory/)
