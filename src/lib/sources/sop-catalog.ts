/**
 * Priority Software's public SOP / user-guide documents on its CDN, curated by hand.
 *
 * Every URL here was seen linked or indexed (cited in knowledge/guides/*.md, or returned by web
 * search for site:cdn.priority-software.com, 2026-12-17). None was guessed: the CDN has no index
 * (the directory listing answers 403), and file names are not enumerated by probing.
 * Release notes are a separate source (releasenotes.ts) and are not listed here.
 *
 * `superseded`: an older edition of a document listed here in a newer edition (same language);
 * kept for reference, skipped by the sync. `format: 'html'` documents are listed but not ingested
 * by the PDF adapter.
 */

export type SopTopic =
  | 'finance'
  | 'sales'
  | 'purchasing'
  | 'inventory'
  | 'production'
  | 'crm'
  | 'hr'
  | 'bpm'
  | 'printing'
  | 'privileges'
  | 'email'
  | 'interfaces'
  | 'tts'
  | 'web'
  | 'admin'
  | 'localization'
  | 'development'

export type SopCatalogEntry = {
  url: string
  title: string
  language: 'he' | 'en'
  topic: SopTopic
  /** Priority version the edition was written for, when the file name says so. */
  version: string | null
  format: 'pdf' | 'html'
  superseded?: boolean
  /** Where the URL was seen. */
  seen: 'guides' | 'search'
}

const CDN = 'https://cdn.priority-software.com/docs/'

type Row = [file: string, title: string, topic: SopTopic, version: string | null, seen: SopCatalogEntry['seen'], superseded?: true]

const en = (rows: Row[]): SopCatalogEntry[] => rows.map((r) => entry(r, 'en'))
const he = (rows: Row[]): SopCatalogEntry[] => rows.map((r) => entry(r, 'he'))

function entry([file, title, topic, version, seen, superseded]: Row, language: 'he' | 'en'): SopCatalogEntry {
  return {
    url: CDN + file,
    title,
    language,
    topic,
    version,
    format: file.endsWith('.html') ? 'html' : 'pdf',
    ...(superseded ? { superseded } : {}),
    seen,
  }
}

/** Ordered by usefulness for everyday Israeli support work: the sync takes files in this order. */
export const SOP_CATALOG: SopCatalogEntry[] = [
  // ------------------------------------------------------------ privileges, users, login
  ...he([
    ['SOP_Users_Permissions_23_0_web_H.pdf', 'הקמת משתמשים והרשאות (בממשק הוובי)', 'privileges', '23.0', 'search'],
    ['SOP_Priority_Accounts_25_1_H.pdf', 'Priority Accounts: חשבונות משתמשים', 'admin', '25.1', 'guides'],
  ]),
  ...en([
    ['SOP_Priority_Accounts_25_1_E.pdf', 'Priority Accounts', 'admin', '25.1', 'guides'],
    ['SOP_IdentityManagement_24_E.pdf', 'Identity Management (Priority Accounts)', 'admin', '24.0', 'search'],
  ]),

  // ------------------------------------------------------------ BPM, approvals, checklists
  ...he([
    ['SOP_BPM_24_1_H.pdf', 'ניהול תהליכים (BPM)', 'bpm', '24.1', 'guides'],
    ['SOP_Checklists_23_0_H.pdf', "ניהול צ'ק ליסט", 'crm', '23.0', 'search'],
  ]),
  ...en([
    ['SOP_BPM_24_1_E.pdf', 'Business Process Management (BPM)', 'bpm', '24.1', 'guides'],
    ['SOP_ApprovalList_22_1_E.pdf', 'Approval Lists', 'bpm', '22.1', 'search'],
    ['SOP_Checklists_23_0_E.pdf', 'Creating and Managing Checklists', 'crm', '23.0', 'search'],
  ]),

  // ------------------------------------------------------------ printing, Word templates
  ...he([
    ['Word_Template_SOP_23_1_H.pdf', 'עיצוב תבניות Word להדפסת מסמכים', 'printing', '23.1', 'search'],
    ['SOP-Printouts_in_Multiple_Translations-22_0_H.pdf', 'הדפסת תעודות בשפות שונות', 'printing', '22.0', 'search'],
    ['SOP_Numeration_Templates_23_0_H.pdf', 'הגדרת תבניות מספר לתעודות', 'admin', '23.0', 'search'],
  ]),
  ...en([
    ['SOP_Word_Template_E.pdf', 'Customizing Word Templates', 'printing', null, 'guides'],
    ['SOP_CopyText_23_0_E.pdf', 'Definitions for Copying Automatic Remarks', 'sales', '23.0', 'search'],
  ]),

  // ------------------------------------------------------------ email
  ...en([
    ['SOP_Setup_Email_22_1_E.pdf', 'Setting Up Email', 'email', '22.1', 'search'],
    ['GmailSetup_Sep_22_E.pdf', 'Setting Up Gmail for Version 22.0 and Below', 'email', '22.0', 'search'],
    ['SOP_Setup_Email_22_1_E.html', 'Setting Up Email (HTML edition)', 'email', '22.1', 'guides'],
  ]),
  ...he([
    ['GmailSetup_Sep_22_H.pdf', 'הגדרת דואר עם GMAIL לגרסאות 22.0 ומטה', 'email', '22.0', 'search'],
    ['SOP_Setup_Email_22_1_H.html', 'הגדרות דואר', 'email', '22.1', 'guides'],
  ]),

  // ------------------------------------------------------------ finance (Israel first)
  ...he([
    ['SOP_Tax_Authorities_IL_25_1_H.pdf', 'קבלת מספר הקצאה לחשבונית מרשות המסים', 'finance', '25.1', 'guides'],
    ['SOP_Tax_Authorities_IL_25_0_H.pdf', 'קבלת מספר הקצאה לחשבונית מרשות המסים', 'finance', '25.0', 'search', true],
    ['SOP_Tax_Authorities_IL_H_24_0.pdf', 'קבלת מספר הקצאה לחשבונית מרשות המסים', 'finance', '24.0', 'search', true],
    ['SOP_Tax_Authorities_IL_H_21_1.pdf', 'מספרי הקצאה מרשות המסים (גרסה 21.1 ומטה)', 'finance', '21.1', 'search', true],
    ['YearEnd2024_2025_H.pdf', 'הנחיות מעבר שנה ל-2025', 'finance', null, 'guides'],
    ['YearEnd2023_2024_H.pdf', 'הנחיות מעבר שנה ל-2024', 'finance', null, 'guides', true],
    ['SOP_VendPayment_23_0_H.pdf', 'תשלומים לספקים', 'finance', '23.0', 'guides'],
    ['SOP_SplitBankRecon_22_1_H.pdf', 'התאמות בנקים במשטח מפוצל', 'finance', '22.1', 'search'],
    ['SOP_ExchAdj23_H.pdf', 'הפרשי שער', 'finance', '23.0', 'search'],
    ['SOP_SHVA-H.pdf', 'מודול שידור שב"א (כרטיסי אשראי)', 'finance', null, 'search'],
    ['Priority_Payments_Guide_23_H.pdf', 'מדריך Priority Payments', 'finance', '23.0', 'search'],
    ['SOP_RevenueRecognition_23_0_H.pdf', 'הכרה בהכנסות לפי תקן ASC606', 'finance', '23.0', 'search'],
    ['SOP_Dividends_22_0_H.pdf', 'הגדרות מס לתשלומי דיבידנד', 'finance', '22.0', 'search'],
    ['SOP_COGS_23_0_H.pdf', 'תשתיות לרישום תנועות מלאי בהנה"ח (COGS)', 'finance', '23.0', 'search'],
    ['SOP_AgedReceivables_23_H.pdf', 'דוחות חובות פתוחים של לקוחות (גיול חובות)', 'finance', '23.0', 'search'],
    ['SOP_ProFormaInv_22_H.pdf', 'עבודה על בסיס מזומן (חשבוניות עסקה)', 'finance', '22.0', 'search'],
  ]),
  ...en([
    ['SOP_Tax_Authorities_IL_25_0_E.pdf', 'Invoice Allocation Numbers from the Israel Tax Authority', 'finance', '25.0', 'guides'],
    ['SOP_Tax_Authorities_IL_22_0_E.pdf', 'Invoice Allocation Numbers from the Israel Tax Authority', 'finance', '22.0', 'search', true],
    ['SOP_Year_End_2026_2027_E.pdf', 'Year End: Preparing for 2027', 'finance', null, 'search'],
    ['YearEnd2024_2025_E.pdf', 'Year End: Preparing for 2025', 'finance', null, 'guides', true],
    ['YearEnd2023_2024_E.pdf', 'Year End: Preparing for 2024', 'finance', null, 'search', true],
    ['SOP_VendPayment_23_0_E.pdf', 'Vendor Payments', 'finance', '23.0', 'guides'],
    ['SOP_VendPayment_22_0_E.pdf', 'Vendor Payments', 'finance', '22.0', 'search', true],
    ['SOP_FiscalPeriods22_1_E.pdf', 'Fiscal Periods', 'finance', '22.1', 'search'],
    ['SOP_FinanceStateGen_23_E.pdf', 'Financial Statement Generator', 'finance', '23.0', 'search'],
    ['SOP_RevenueRecognition_23_0_E.pdf', 'Revenue Recognition', 'finance', '23.0', 'search'],
    ['SOP_Priority_Payments_Guide_23_0_E.pdf', 'Priority Payments Guide', 'finance', '23.0', 'search'],
    ['SOP_Priority_Payments_Guide_22_1_E.pdf', 'Priority Payments Guide', 'finance', '22.1', 'search', true],
    ['SOP_Priority_Payments_Guide_22_0_E.pdf', 'Priority Payments Guide', 'finance', '22.0', 'search', true],
  ]),

  // ------------------------------------------------------------ sales
  ...en([
    ['SOP_Sales_Order_22_1_E.pdf', 'Sales Orders', 'sales', '22.1', 'search'],
    ['SOP_MultiShipment_Inv_22_1_E.pdf', 'Multi-Shipment Invoices', 'sales', '22.1', 'search'],
    ['SOP_Dropshipping_22_1_E.pdf', 'Dropshipping in Priority', 'sales', '22.1', 'search'],
    ['SOP_PriorityShipEngineInterface_23_0_E.pdf', 'ShipEngine Interface', 'sales', '23.0', 'search'],
  ]),

  // ------------------------------------------------------------ purchasing
  ...he([
    ['SOP_VendInvs_22_1_H.pdf', 'חשבוניות ספק', 'purchasing', '22.1', 'search'],
    ['SOP_OpenVendor_22_1_H.pdf', 'פתיחת ספק', 'purchasing', '22.1', 'search'],
  ]),
  ...en([['SOP_GRV_Returns_23_0_E.pdf', 'GRVs and Vendor Returns', 'purchasing', '23.0', 'search']]),

  // ------------------------------------------------------------ inventory, warehouse
  ...he([
    ['SOP_Inventory_Counts_21_1_H.pdf', 'ספירות מלאי', 'inventory', '21.1', 'search'],
    ['WMS_RCV_22_1_H.pdf', 'WMS: משימות קבלת סחורה (RCV)', 'inventory', '22.1', 'search'],
  ]),
  ...en([
    ['SOP_Inventory_Counts_21_1_E.pdf', 'Inventory Counts', 'inventory', '21.1', 'search'],
    ['WMS_RCV_22_1_E.pdf', 'WMS: Receiving (RCV) Tasks', 'inventory', '22.1', 'search'],
  ]),

  // ------------------------------------------------------------ production
  ...en([['SOP_ECO_22_1_E.pdf', 'ECOs and BOM Revisions', 'production', '22.1', 'search']]),

  // ------------------------------------------------------------ HR, payroll, attendance
  ...he([
    ['SOP_101_Digital_23_H.pdf', 'הפקת טופס 101 דיגיטלי', 'hr', '23.0', 'search'],
    ['SOP_Payroll_Funds_Interface_23_1_H.pdf', 'ממשק קופות גמל (קובץ אחיד)', 'hr', '23.1', 'search'],
    ['SOP_Funds_Payments_via_Masav_H_22_0_H.pdf', 'תשלומים לקופות גמל דרך מס"ב', 'hr', '22.0', 'search'],
  ]),
  ...en([['SOP_Timesheet_App_Config_21_1_E.pdf', 'Timesheet App Configuration', 'hr', '21.1', 'search']]),

  // ------------------------------------------------------------ interfaces, TTS, integrations
  ...he([
    ['SOP_InterfaceGenerator_22_H.pdf', 'מחולל ממשקים למסכים', 'interfaces', '22.0', 'search'],
    ['SOP_MDMDef_22_1_H.pdf', 'הגדרת והפצת ממשקי MDM', 'interfaces', '22.1', 'search'],
    ['SOP_Priority_Gateway_H.pdf', 'הפעלת Priority Gateway', 'interfaces', null, 'search'],
  ]),
  ...en([
    ['Pri_Scheduler21_E.pdf', 'Tabula Task Scheduler (TTS)', 'tts', '21.0', 'guides'],
    ['SOP_Priority_and_Zapier.pdf', 'Working with Priority via Zapier', 'interfaces', null, 'search'],
  ]),

  // ------------------------------------------------------------ web interface, mobile apps, analytics
  ...he([['Priority_App_Generator_H_23_0.pdf', 'מחולל היישומונים של פריוריטי', 'web', '23.0', 'search']]),
  ...en([
    ['Priority_App_Generator_23_0_E.pdf', 'Priority Mobile Application Generator', 'web', '23.0', 'search'],
    ['Priority_App_Generator_22_1_E.pdf', 'The Priority Application Generator', 'web', '22.1', 'search', true],
    ['SOP_Analytics_23_1_E.pdf', 'Priority Analytics', 'web', '23.1', 'guides'],
  ]),

  // ------------------------------------------------------------ installation, hardware, upgrades (admin)
  ...he([
    ['Pri_Hardware_23_1_H.pdf', 'Priority Pro 23.1: דרישות חומרה ומערכת', 'admin', '23.1', 'search'],
    ['Pri_Hardware_23_0_H.pdf', 'Priority Pro 23.0: דרישות חומרה ומערכת', 'admin', '23.0', 'search', true],
    ['PriPro_22_1_Install_H.pdf', 'התקנת מערכת Priority Pro - גרסה 22.1', 'admin', '22.1', 'search'],
    ['PriPro22_Install_H.pdf', 'התקנת מערכת Priority Pro - גרסה 22', 'admin', '22.0', 'search', true],
    ['Install_App_Server_22_0_H.pdf', 'התקנת שרת אפליקציה (ממשק וובי)', 'admin', '22.0', 'search'],
    ['Install_App_Server_21_0_H.pdf', 'התקנת שרת אפליקציה (ממשק וובי)', 'admin', '21.0', 'search', true],
  ]),
  ...en([
    ['Pri_Hardware_23_0_E.pdf', 'Priority Pro 23.0 Hardware and System Requirements', 'admin', '23.0', 'guides'],
    ['Pri_Hardware_22_0_E.pdf', 'Priority Pro 22.0 Hardware and System Requirements', 'admin', '22.0', 'search', true],
    ['Pri23_0_UpgInstr_E.pdf', 'Priority 23.0 Upgrade Instructions', 'admin', '23.0', 'search'],
    ['Install_LiteRich_Applic_Server_22_1_E.pdf', 'Installing the Application Server (Priority Web)', 'admin', '22.1', 'guides'],
    ['Install_LiteRich_Applic_Server_21_E.pdf', 'Installing the Application Server (Priority Web)', 'admin', '21.0', 'search', true],
  ]),

  // ------------------------------------------------------------ localization (non-Israeli)
  ...en([
    ['US_Localization_Map_22_0_E.pdf', 'US Localization Map', 'localization', '22.0', 'search'],
    ['SOP_Avalara_AvaTax_22_0_E.pdf', 'Avalara AvaTax for Priority', 'localization', '22.0', 'search'],
    ['E-Invoicing_Avalara_23_1_E.pdf', 'E-Invoicing with Avalara', 'localization', '23.1', 'search'],
    ['SOP_CAFT_23_1_E.pdf', 'Preparing CAFT Credit Payments (Canada)', 'localization', '23.1', 'search'],
    ['SOP_Intrastat_E_22_1.pdf', 'Intrastat Reports', 'localization', '22.1', 'search'],
    ['SOP_Intrastat_Italy_22_0_E.pdf', 'Intrastat: Italy', 'localization', '22.0', 'search'],
    ['SOP_Intrastat_Belgium_22_0_E.pdf', 'Generating the Intrastat Report: Belgium', 'localization', '22.0', 'search'],
    ['SOP_IVA_VAT_Management_Italy_23_1_E.pdf', 'IVA VAT Management: Italy', 'localization', '23.1', 'search'],
    ['SOP_F24_Italy_22_1_E.pdf', 'F24 Form: Italy', 'localization', '22.1', 'search'],
    ['SOP_Model770_23_1_E.pdf', 'Modello 770: Italy', 'localization', '23.1', 'search'],
    ['SOP_SAFT_Portugal_22_0_E.pdf', 'SAF-T File: Portugal', 'localization', '22.0', 'search'],
    ['SOP_Companyweb_22_0_E.pdf', 'Companyweb: Belgium', 'localization', '22.0', 'search'],
  ]),

  // ------------------------------------------------------------ development (large; last)
  ...en([
    ['PrioritySDK.pdf', 'Priority SDK', 'development', null, 'guides'],
    ['Priority21_1SDK.pdf', 'Priority SDK 21.1', 'development', '21.1', 'search', true],
  ]),
]

/** The documents the sync ingests: PDFs that are the newest edition in their language. */
export function activeSopEntries(catalog: SopCatalogEntry[] = SOP_CATALOG): SopCatalogEntry[] {
  return catalog.filter((e) => e.format === 'pdf' && !e.superseded)
}
