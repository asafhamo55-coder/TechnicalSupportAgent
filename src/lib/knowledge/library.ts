import type { DocType } from './types'

/**
 * The Knowledge library's URL state: search words, filters and page, all in the query string so a
 * filtered view is linkable and the server does the work. Pure; the loader is ./library-load.ts.
 */

export const LIBRARY_PAGE_SIZE = 10
/** Search results considered before filters and paging are applied (one hybrid search). */
export const LIBRARY_SEARCH_K = 40
const MAX_QUERY = 200
const MAX_CATEGORY = 80

export const DOC_TYPES: readonly DocType[] = [
  'sop',
  'faq',
  'dev_doc',
  'release_note',
  'verified_fix',
  'playbook',
  'community',
  'vendor_doc',
  'user_saved',
]
export const LANGUAGES = ['he', 'en'] as const

export type LibraryParams = {
  q: string
  source: string | null
  category: string | null
  language: (typeof LANGUAGES)[number] | null
  type: DocType | null
  page: number
}

type RawParams = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? '')).trim()

/** Parses `?q=&source=&category=&language=&type=&page=`; anything malformed is dropped, never thrown. */
export function parseLibraryParams(raw: RawParams): LibraryParams {
  const q = first(raw.q).replace(/\s+/g, ' ').slice(0, MAX_QUERY).trim()
  const source = first(raw.source)
  const category = first(raw.category).slice(0, MAX_CATEGORY)
  const language = first(raw.language)
  const type = first(raw.type)
  const pageRaw = first(raw.page)
  const page = /^\d{1,4}$/.test(pageRaw) && Number(pageRaw) >= 1 ? Number(pageRaw) : 1
  return {
    q,
    source: /^[a-z0-9][a-z0-9_-]{0,39}$/.test(source) ? source : null,
    category: category || null,
    language: (LANGUAGES as readonly string[]).includes(language) ? (language as LibraryParams['language']) : null,
    type: (DOC_TYPES as readonly string[]).includes(type) ? (type as DocType) : null,
    page,
  }
}

export const isFiltered = (p: LibraryParams) => Boolean(p.q || p.source || p.category || p.language || p.type)

/** The library URL for these params (empty ones left out; page 1 left out). */
export function libraryHref(locale: string, p: LibraryParams, over: Partial<LibraryParams> = {}): string {
  const m = { ...p, ...over }
  const qs = new URLSearchParams()
  if (m.q) qs.set('q', m.q)
  if (m.source) qs.set('source', m.source)
  if (m.category) qs.set('category', m.category)
  if (m.language) qs.set('language', m.language)
  if (m.type) qs.set('type', m.type)
  if (m.page > 1) qs.set('page', String(m.page))
  const s = qs.toString()
  return `/${locale}/knowledge${s ? `?${s}` : ''}`
}

/** A passage split around its highlighted sentence, for rendering the highlight as <mark>. */
export type PassagePart = { text: string; mark?: true }

export function highlightParts(passage: string, highlight: string | undefined): PassagePart[] {
  if (!passage) return []
  const at = highlight ? passage.indexOf(highlight) : -1
  if (!highlight || at < 0) return [{ text: passage }]
  return [
    ...(at > 0 ? [{ text: passage.slice(0, at) }] : []),
    { text: highlight, mark: true as const },
    ...(at + highlight.length < passage.length ? [{ text: passage.slice(at + highlight.length) }] : []),
  ]
}

/** Plain-text preview of a stored body: markdown marks and screenshot markers removed, whole words. */
export function plainPreview(body: string, max = 280): string {
  const text = body
    .split('\n')
    .filter((l) => !/^\s*#{1,6}\s/.test(l) && !SCREENSHOT_LINE.test(l.trim()))
    .join(' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  const at = text.lastIndexOf(' ', max)
  return `${text.slice(0, at > 0 ? at : max)}…`
}

/** "[Screenshot 3]" / "[צילום מסך 3]" on its own line: where the item's third picture goes. */
export const SCREENSHOT_LINE = /^\[(?:Screenshot|צילום מסך) (\d{1,3})\]$/
