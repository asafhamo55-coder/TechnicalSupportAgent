import { decodeEntities } from './html'

/**
 * Screenshots inside how-to articles are a large part of their value for a non-technical reader.
 * Before an article's HTML becomes text, every real content image is turned into its own
 * paragraph, in place:
 *
 *   [image: <alt text or figure caption> — <absolute url>]
 *   [image: <absolute url>]            (when the image has neither)
 *
 * so a later step can show the screenshot next to the step it belongs to. Only the URL is kept;
 * images are never downloaded. Icons, avatars, emoji, logos, tracking pixels and inline data
 * URIs are dropped.
 */

export const IMAGE_MARKER = /^\[image: (?:(.+) — )?(\S+)\]$/

const SKIP_CLASS = /\b(avatar|emoji|icon|logo|gravatar|wp-smiley|site-logo|custom-logo|profile-img)\b/i
const SKIP_URL = /(gravatar\.com|s\.w\.org\/images\/core\/emoji|\/emoji\/|blogblog\.com\/img\/|pixel|spacer|blank\.gif|\/icons?\/)/i

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag)
  if (!m) return null
  return decodeEntities(m[1] ?? m[2] ?? m[3] ?? '').trim()
}

/** The real image URL of an `<img>` tag (lazy-loading attributes first), absolute; null when it is not a content image. */
export function imageUrl(tag: string, baseUrl: string): string | null {
  if (SKIP_CLASS.test(attr(tag, 'class') ?? '') || SKIP_CLASS.test(attr(tag, 'alt') ?? '')) return null
  const width = Number(attr(tag, 'width'))
  const height = Number(attr(tag, 'height'))
  if ((width > 0 && width <= 32) || (height > 0 && height <= 32)) return null
  const candidates = ['data-src', 'data-lazy-src', 'data-original', 'src'].map((a) => attr(tag, a))
  const raw = candidates.find((v) => v && !v.startsWith('data:'))
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw, baseUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (SKIP_URL.test(url.href)) return null
  return url.href
}

function label(s: string | null): string {
  return decodeEntities((s ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/[[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
}

export function imageMarker(text: string, url: string): string {
  const t = label(text)
  return t ? `[image: ${t} — ${url}]` : `[image: ${url}]`
}

function markersFor(html: string, baseUrl: string, caption: string | null): string {
  const out: string[] = []
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const url = imageUrl(m[0], baseUrl)
    if (!url) continue
    // A generic alt ("click to enlarge", the file name) says less than the caption.
    const alt = label(attr(m[0], 'alt'))
    const useful = alt && !/^(לחץ להגדלה|click to enlarge|image|תמונה|screenshot|\S+\.(png|jpe?g|gif|webp))$/i.test(alt)
    out.push(`<p>${imageMarker((useful ? alt : '') || caption || attr(m[0], 'title') || '', url)}</p>`)
  }
  return out.join('')
}

/** Replaces every content image (with its figure caption, when there is one) by an `[image: …]` paragraph. */
export function withImageMarkers(html: string, baseUrl: string): string {
  // Figures first, so the caption is used once and not repeated as loose text.
  const figures = html.replace(/<figure\b[^>]*>([\s\S]*?)<\/figure\s*>/gi, (whole, inner: string) => {
    if (!/<img\b/i.test(inner)) return whole
    const caption = label(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption\s*>/i.exec(inner)?.[1] ?? null) || null
    const rest = inner.replace(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption\s*>/gi, '').replace(/<img\b[^>]*>/gi, '')
    return markersFor(inner, baseUrl, caption) + rest
  })
  return figures.replace(/<img\b[^>]*>/gi, (tag) => markersFor(tag, baseUrl, null))
}
