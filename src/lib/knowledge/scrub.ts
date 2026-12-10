/**
 * Safety-net scrub run before any text is written to knowledge_items.
 * Masks emails, phone numbers and IPv4 addresses. Error codes (`535 5.7.3`,
 * `80040e14`, `ORA-28000`) and version strings (`25.1`) are left intact.
 */

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi

const OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)'
// Not glued to other digits or dotted parts, so 4+-part version strings are not split into an IP.
const IPV4 = new RegExp(`(?<![\\d.])${OCTET}(?:\\.${OCTET}){3}(?!\\d|\\.\\d)`, 'g')

// Phone candidates: digit groups joined by single spaces, hyphens or parentheses,
// optionally starting with "+". Covers 05X-XXXXXXX, 0X-XXXXXXX, +972 5X XXX XXXX
// and generic runs. Must not touch letters or dots, so hex codes, versions and
// order numbers (SO2312345678) never match; a sentence-ending dot is fine. Masked only with 9+ digits in total.
const PHONE_CANDIDATE = /(?<![\w.+-])\+?\(?\d(?:\)?[ -]?\(?\d)*(?!\w|[.-]\w)/g
const MIN_PHONE_DIGITS = 9

export function scrub(text: string): string {
  return text
    .replace(EMAIL, '[email]')
    .replace(IPV4, '[ip]')
    .replace(PHONE_CANDIDATE, (m) => (m.replace(/\D/g, '').length >= MIN_PHONE_DIGITS ? '[phone]' : m))
}
