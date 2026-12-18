/**
 * Small, dependency-free HTML helpers for server-rendered article pages (WordPress/Elementor,
 * static sites). Not a general HTML parser: enough to cut out the article and keep its
 * headings (as `#` lines, which the chunker splits on), lists and paragraphs.
 */

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', laquo: '«', raquo: '»', bull: '•', middot: '·',
  shy: '', zwnj: '', zwj: '', lrm: '', rlm: '', times: '×', copy: '©', reg: '®', trade: '™', shekel: '₪',
}

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }
    return NAMED[e.toLowerCase()] ?? whole
  })
}

/**
 * Inner HTML of the first element whose opening tag matches `openTag` (e.g. /<article\b/),
 * balancing nested tags of the same name. Null when not found.
 */
export function extractElement(html: string, openTag: RegExp): string | null {
  const start = new RegExp(openTag.source, openTag.flags.replace('g', '')).exec(html)
  if (!start) return null
  // The element is the tag the match sits in (the pattern may match an attribute): walk back to its '<'.
  const lt = html.lastIndexOf('<', start.index)
  const name = /^<([a-zA-Z][\w-]*)/.exec(html.slice(lt))?.[1]?.toLowerCase()
  if (!name) return null
  const openEnd = html.indexOf('>', lt)
  if (openEnd < 0) return null
  const re = new RegExp(`<(/?)${name}\\b[^>]*?(/?)>`, 'gi')
  re.lastIndex = openEnd + 1
  let depth = 1
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[2] === '/') continue // self-closing
    depth += m[1] ? -1 : 1
    if (depth === 0) return html.slice(openEnd + 1, m.index)
  }
  return html.slice(openEnd + 1)
}

/** `<meta property|name="key" content="...">`, either attribute order. */
export function metaContent(html: string, key: string): string | null {
  const k = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html)
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i').exec(html)
  const v = (a ?? b)?.[1]
  return v === undefined ? null : decodeEntities(v).trim()
}

/** First `"key":"value"` in embedded JSON-LD (dates are what we need it for). */
export function jsonLdValue(html: string, key: string): string | null {
  return new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`).exec(html)?.[1] ?? null
}

const DROP = ['script', 'style', 'noscript', 'svg', 'nav', 'header', 'footer', 'form', 'aside', 'iframe', 'button', 'template', 'select']

/** HTML fragment → plain text with `#` headings, `- ` list items and blank lines between blocks. */
export function htmlToText(html: string): string {
  let s = html.replace(/<!--[\s\S]*?-->/g, '')
  for (const tag of DROP) s = s.replace(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}\\s*>`, 'gi'), ' ')
  s = s
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi, (_, level: string, inner: string) => {
      const text = inline(inner)
      return text ? `\n\n${'#'.repeat(Number(level))} ${text}\n\n` : '\n\n'
    })
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<(td|th)\b[^>]*>/gi, ' ')
    .replace(/<\/(p|div|section|article|ul|ol|li|tr|table|blockquote|pre|dl|dt|dd|figure|figcaption|main)\s*>/gi, '\n\n')
  return decodeEntities(s.replace(/<[^>]+>/g, ''))
    .split('\n')
    .map((l) => l.replace(/[\t  ]+/g, ' ').trim())
    .join('\n')
    .replace(/^- *$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function inline(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}
