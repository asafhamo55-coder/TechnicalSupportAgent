/**
 * Error codes worth an exact keyword search on their own: a code mentioned once in a long ticket
 * must still find its article. Order: full SMTP replies, bare enhanced SMTP codes, COM/OLE DB
 * HRESULTs, Oracle errors.
 */
const SMTP_FULL = /\b[245]\d\d[ -][245]\.\d{1,3}\.\d{1,3}(?!\d|\.\d)/g
const SMTP_ENHANCED = /(?<![\d.])[245]\.\d{1,3}\.\d{1,3}(?!\d|\.\d)/g
const HRESULT = /\b8[0-9a-f]{7}\b/gi
const ORACLE = /\bORA-\d{5}\b/gi

export function extractErrorCodes(text: string): string[] {
  const full = text.match(SMTP_FULL) ?? []
  // Enhanced codes already inside a full SMTP reply are not repeated.
  const rest = full.reduce((t, m) => t.replace(m, ' '), text)
  const codes = [...full, ...(rest.match(SMTP_ENHANCED) ?? []), ...(text.match(HRESULT) ?? []), ...(text.match(ORACLE) ?? [])]
  return [...new Set(codes)]
}
