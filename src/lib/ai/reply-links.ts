/**
 * Links inside the customer reply. The reply is copied and sent to a customer as-is, and the
 * diagnosis may draw on third-party text (partner sites, Stack Overflow, Telegram), so a link in it
 * could have been planted there. Only official Priority hosts are allowed.
 */
export const OFFICIAL_PRIORITY_HOSTS = ['priority-software.com', 'prioritysoftware.github.io', 'cdn.priority-software.com'] as const

// A scheme URL (https://…, ftp://…), a www. address, or a bare domain with a common lowercase TLD
// (so "ASP.NET" is not a link). A bare domain right after "@" (an email address) is not a link.
const TLDS = 'com|net|org|io|co|il|info|biz|me|app|dev|ru|cn|xyz|top|site|online|link|ly|gl|to|us|uk|de|fr|eu|ai|gg|cc|tk|ws'
const URL_RE = new RegExp(
  [
    String.raw`\b[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s<>"'\x60]+`,
    String.raw`\b[Ww]{3}\.[^\s<>"'\x60]+`,
    String.raw`(?<![@\w.-])(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+(?:${TLDS})\b(?:\/[^\s<>"'\x60]*)?`,
  ].join('|'),
  'gu',
)

const TRAILING = /[.,;:!?)\]}'"»”]+$/

/** Every link-looking substring in the text, with trailing sentence punctuation removed. */
export function findLinks(text: string): string[] {
  return [...text.matchAll(URL_RE)].map((m) => m[0].replace(TRAILING, '')).filter(Boolean)
}

/** The host of a link found by findLinks ("https://www.Evil.com/x" → "evil.com"). */
export function linkHost(link: string): string {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(link) ? link : `http://${link}`
  try {
    return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return link.toLowerCase()
  }
}

export function isOfficialPriorityLink(link: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(link)?.[1]?.toLowerCase()
  if (scheme && scheme !== 'https' && scheme !== 'http') return false
  return (OFFICIAL_PRIORITY_HOSTS as readonly string[]).includes(linkHost(link))
}

/** Distinct hosts of every link in the text, in order of appearance. */
export function linkHosts(text: string): string[] {
  return [...new Set(findLinks(text).map(linkHost))]
}

/** Links in the text that do not point at an official Priority host. */
export function disallowedLinks(text: string): string[] {
  return [...new Set(findLinks(text).filter((l) => !isOfficialPriorityLink(l)))]
}
