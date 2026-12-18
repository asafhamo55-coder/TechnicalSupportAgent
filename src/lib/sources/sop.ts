import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import { inlineRunner, stepId, type SourceRepo, type StepRunner, type SyncResult, type UpsertFn } from './common'
import { BudgetExceededError, createPoliteFetcher } from './polite'
import { respaceHebrew } from './releasenotes'
import { activeSopEntries, type SopCatalogEntry } from './sop-catalog'

/**
 * Priority's public SOP / user-guide PDFs (the curated list in sop-catalog.ts), one knowledge item
 * per section, with the screenshots embedded in each section stored alongside so a step can show
 * "the screen should look like this".
 *
 * Sections come from the headings (text set larger than the body text): one item per top-level
 * heading ("Aim", "Setups", "Procedure"...), split again at the next level when a block is long.
 * Images are the PDF's own embedded pictures (extracted with unpdf / pdf.js, no canvas or native
 * code): icons, logos and the repeated page banner are skipped, duplicates kept once.
 */

export const SOP_SOURCE_KEY = 'sop'
export const SOP_SOURCE_NAME = 'Priority SOPs and user guides (CDN PDFs)'
export const SOP_IMAGE_BUCKET = 'knowledge-images'

// ---------------------------------------------------------------- PDF reading

/** A text line on a page: baseline height (PDF units, origin bottom-left) and font size. */
export type PdfLine = { page: number; y: number; size: number; text: string }

/** An image kept after filtering. `top`/`bottom` are PDF units; width/height are pixels. */
export type PdfImage = { page: number; top: number; bottom: number; width: number; height: number; hash: string; png?: Uint8Array }

export type ParsedPdf = { lines: PdfLine[]; images: PdfImage[] }

export type TextItem = { str: string; x: number; y: number; width: number; fontSize: number }

/** Smallest picture side (pixels) kept: smaller ones are icons, bullets and logos. */
export const MIN_IMAGE_SIDE = 120
/** At most this many images per PDF (a guard for very long documents). */
export const MAX_IMAGES_PER_PDF = 300
/** PDFs larger than this are not downloaded. */
export const MAX_PDF_BYTES = 40 * 1024 * 1024

// Bidi controls that PDF text extraction leaves around mixed Hebrew/English runs.
const BIDI = /[‎‏‪-‮⁦-⁩]/g

/**
 * Groups a page's text items into lines (same baseline, ±2 units), top to bottom. Items keep their
 * content-stream order inside a line (pdf.js gives Hebrew in reading order). A space is added only
 * where the gap between two items is visible, so words split across items ("לה" + "קצות") stay whole.
 */
export function itemsToLines(page: number, items: TextItem[]): PdfLine[] {
  const rows: { y: number; items: TextItem[] }[] = []
  for (const it of items) {
    if (!it.str) continue
    const row = rows.find((r) => Math.abs(r.y - it.y) <= 2)
    if (row) row.items.push(it)
    else rows.push({ y: it.y, items: [it] })
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((row) => {
      let text = ''
      let prev: TextItem | null = null
      for (const it of row.items) {
        if (prev && text && !/\s$/.test(text) && !/^\s/.test(it.str)) {
          const gap = Math.min(Math.abs(it.x - (prev.x + prev.width)), Math.abs(prev.x - (it.x + it.width)))
          if (gap > Math.max(prev.fontSize, it.fontSize) * 0.15) text += ' '
        }
        text += it.str
        prev = it
      }
      // The line's size is the size of its longest run (a slightly larger brand word does not make a heading).
      const main = row.items.reduce((a, b) => (b.str.trim().length > a.str.trim().length ? b : a))
      return { page, y: row.y, size: Math.round(main.fontSize * 2) / 2, text: text.replace(BIDI, '').replace(/\s+/g, ' ').trim() }
    })
    .filter((l) => l.text.length > 0)
}

// Page footers: "LB22000047 Ver. 1 Mar. 6, 22", "LB Ver. 01 Jun. 1, 23", "LBI2300339 Ver. 01 23 / 5 / 15".
const FOOTER = /^[A-Z]{2,4}\d*\s+Ver\.?\s*\d+\b/
const FOOTER_EN_DATE = /\b([A-Z][a-z]{2})\.? (\d{1,2}), (\d{2,4})\b/
const FOOTER_HE_DATE = /\b(\d{2}) ?\/ ?(\d{1,2}) ?\/ ?(\d{1,2})\b/
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function footerDate(line: string): string | null {
  if (!FOOTER.test(line)) return null
  const en = FOOTER_EN_DATE.exec(line)
  if (en) {
    const month = MONTHS.indexOf(en[1])
    if (month < 0) return null
    const year = en[3].length === 2 ? 2000 + Number(en[3]) : Number(en[3])
    return iso(year, month, Number(en[2]))
  }
  // Hebrew editions write yy / m / d.
  const he = FOOTER_HE_DATE.exec(line)
  if (he) return iso(2000 + Number(he[1]), Number(he[2]) - 1, Number(he[3]))
  return null
}

function iso(year: number, month: number, day: number): string | null {
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  return new Date(Date.UTC(year, month, day)).toISOString()
}

/** Page chrome: footers, page and footnote numbers, the website line. */
export function isChrome(line: PdfLine): boolean {
  return FOOTER.test(line.text) || /^\d{1,3}$/.test(line.text) || /^(www\.)?priority-software\.com\s*\|?$/i.test(line.text)
}

export type ImageCandidate = { page: number; key: string | null; width: number; height: number; x: number; y: number; w: number; h: number; hash: string }

/**
 * Which pictures to keep: at least MIN_IMAGE_SIDE pixels on both sides, not painted smaller than
 * 40 units on the page, not a decoration (the same picture on 3+ pages, or one in the bottom
 * footer band), and each picture once (the first time it appears).
 */
export function selectImages(candidates: ImageCandidate[]): ImageCandidate[] {
  const pagesByHash = new Map<string, Set<number>>()
  for (const c of candidates) pagesByHash.set(c.hash, (pagesByHash.get(c.hash) ?? new Set()).add(c.page))
  const seen = new Set<string>()
  const kept: ImageCandidate[] = []
  for (const c of candidates) {
    if (c.width < MIN_IMAGE_SIDE || c.height < MIN_IMAGE_SIDE) continue
    if (c.w < 40 || c.h < 40) continue
    if ((pagesByHash.get(c.hash)?.size ?? 0) >= 3) continue
    // Footer banner: starts at (or below) the page's bottom edge and stays in the lowest band.
    if (c.y <= 5 && c.y + c.h <= 130) continue
    if (seen.has(c.hash)) continue
    seen.add(c.hash)
    kept.push(c)
    if (kept.length >= MAX_IMAGES_PER_PDF) break
  }
  return kept
}

/** RGBA pixels → PNG bytes (zlib from Node; no native image libraries). */
export function encodePng(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const row = width * 4
  const raw = Buffer.alloc((row + 1) * height)
  for (let y = 0; y < height; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * row, row).copy(raw, y * (row + 1) + 1)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'ascii')
  let crc = 0xffffffff
  for (const b of Buffer.concat([head.subarray(4), data])) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8)
  const tail = Buffer.alloc(4)
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0)
  return Buffer.concat([head, data, tail])
}

/**
 * Reads a PDF with unpdf: positioned text lines per page plus the kept images as PNG.
 * Pixels are hashed before encoding, so the repeated banner and duplicates are encoded once at most.
 */
export async function readPdf(data: Uint8Array): Promise<ParsedPdf> {
  const { extractImages, extractTextItems, getDocumentProxy } = await import('unpdf')
  // Off in Node anyway; set so pdf.js always hands out pixels rather than bitmaps.
  const pdf = await getDocumentProxy(data, { isOffscreenCanvasSupported: false, isImageDecoderSupported: false })
  try {
    const { items } = await extractTextItems(pdf)
    const lines = items.flatMap((pageItems, i) => itemsToLines(i + 1, pageItems))
    const candidates: ImageCandidate[] = []
    const pixels = new Map<string, { rgba: Uint8Array; width: number; height: number }>()
    for (let page = 1; page <= pdf.numPages; page++) {
      for (const img of await extractImages(pdf, page)) {
        const hash = createHash('sha256').update(`${img.width}x${img.height}:`).update(img.data).digest('hex')
        const { x, y, width: w, height: h } = img.bounds
        candidates.push({ page, key: img.key, width: img.width, height: img.height, x, y, w, h, hash })
        // Keep pixels only for pictures that can pass the size filter.
        if (img.width >= MIN_IMAGE_SIDE && img.height >= MIN_IMAGE_SIDE && !pixels.has(hash)) pixels.set(hash, { rgba: img.data, width: img.width, height: img.height })
      }
    }
    const images = selectImages(candidates).map((c) => {
      const px = pixels.get(c.hash)!
      return { page: c.page, top: c.y + c.h, bottom: c.y, width: c.width, height: c.height, hash: c.hash, png: encodePng(px.rgba, px.width, px.height) }
    })
    return { lines, images }
  } finally {
    await pdf.loadingTask.destroy()
  }
}

// ---------------------------------------------------------------- sections

export type SopImageRef = { storagePath: string; page: number; ord: number; caption: string | null; width: number; height: number }

export type SopDoc = KnowledgeInput & { images: SopImageRef[] }

export const imageStoragePath = (hash: string) => `sop/${hash.slice(0, 2)}/${hash}.png`

const FIGURE = /^(figure|fig\.|איור|תמונה|צילום מסך)\s*\d*\s*[:.\-–]?/i

const CAPTION_MAX = 200

/**
 * The image's caption, from the same page: a "Figure N: ..." / "איור" line just below (or above)
 * it; else the instruction just above it (the paragraph ending there, at most three lines, read
 * top-down); else the line just below it.
 */
export function captionFor(img: PdfImage, lines: PdfLine[]): string | null {
  const page = lines.filter((l) => l.page === img.page && !isChrome(l))
  const below = page.filter((l) => l.y < img.bottom && img.bottom - l.y <= 40).sort((a, b) => b.y - a.y)
  const above = page.filter((l) => l.y > img.top).sort((a, b) => a.y - b.y)
  const figure = [...below, ...above.filter((l) => l.y - img.top <= 40)].find((l) => FIGURE.test(l.text))
  if (figure) return figure.text

  const para: PdfLine[] = []
  for (const l of above) {
    const prev = para[para.length - 1]
    const gap = prev ? l.y - prev.y : l.y - img.top
    if (gap > (prev ? prev.size * 1.6 : 36)) break
    para.push(l)
    // A numbered step or bullet starts the paragraph.
    if (para.length === 3 || /^(\d{1,2}[.)]|[•●▪◦-])\s?/.test(l.text)) break
  }
  const text = para.reverse().map((l) => l.text).join(' ')
  if (text) return text.length > CAPTION_MAX ? `${text.slice(0, CAPTION_MAX - 1)}…` : text
  return below[0] && img.bottom - below[0].y <= 28 ? below[0].text.slice(0, CAPTION_MAX) : null
}

type Node =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'image'; image: PdfImage; caption: string | null }

/** Body font size: the size carrying the most characters. */
function bodySize(lines: PdfLine[]): number {
  const chars = new Map<number, number>()
  for (const l of lines) chars.set(l.size, (chars.get(l.size) ?? 0) + l.text.length)
  return [...chars.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12
}

/** Lines and images in reading order (page by page, top to bottom), headings marked by size. */
function toNodes(parsed: ParsedPdf): { nodes: Node[]; published: string | null; docTitle: string | null } {
  const published = parsed.lines.map((l) => footerDate(l.text)).find(Boolean) ?? null
  const lines = parsed.lines.filter((l) => !isChrome(l))
  const body = bodySize(lines)
  const isHeading = (l: PdfLine) => l.size >= body + 1.5 && l.text.length <= 120 && /\p{L}/u.test(l.text)
  // The document title: the largest heading on page 1 (only when it is larger than every other heading).
  const headingSizes = [...new Set(lines.filter(isHeading).map((l) => l.size))].sort((a, b) => b - a)
  const titleLine = lines.find((l) => l.page === 1 && isHeading(l) && l.size === headingSizes[0])
  const titleIsOwnSize = titleLine && lines.filter((l) => l.size === titleLine.size).length <= 2 && headingSizes.length > 1
  const levels = titleIsOwnSize ? headingSizes.slice(1) : headingSizes

  type Placed = { page: number; y: number; node: Node }
  const placed: Placed[] = []
  for (const l of lines) {
    if (titleIsOwnSize && l.size === titleLine!.size) continue
    if (isHeading(l)) placed.push({ page: l.page, y: l.y, node: { kind: 'heading', level: levels.indexOf(l.size), text: l.text } })
    else placed.push({ page: l.page, y: l.y, node: { kind: 'text', text: l.text } })
  }
  for (const image of parsed.images) placed.push({ page: image.page, y: image.top, node: { kind: 'image', image, caption: captionFor(image, parsed.lines) } })
  // Stable sort: page ascending, then top to bottom; on a tie an image goes after the text line.
  placed.sort((a, b) => a.page - b.page || b.y - a.y)
  return { nodes: placed.map((p) => p.node), published, docTitle: titleIsOwnSize ? titleLine!.text : null }
}

/** `headed`: the lines already start with the block's own heading(s) (a merged block). */
type Block = { path: string[]; lines: string[]; images: { image: PdfImage; caption: string | null }[]; chars: number; headed?: boolean }

/** A block longer than this is split at its next heading level. */
const SPLIT_CHARS = 4000
/** A block shorter than this (and without images) is folded into the next one. */
const MIN_CHARS = 300

function bullet(text: string): string {
  return /^[•●▪◦]/.test(text) ? text.replace(/^[•●▪◦]\s*/, '- ') : text.replace(/^[–-]\s+(?=\S)/, '  - ')
}

/** Cuts the node stream at headings of `level` (deeper headings become markdown sub-headings). */
function cut(nodes: Node[], level: number, parent: string[], hebrew: boolean): Block[] {
  const blocks: Block[] = []
  let cur: Block = { path: parent, lines: [], images: [], chars: 0 }
  const push = () => {
    if (cur.lines.length || cur.images.length) blocks.push(cur)
  }
  for (const n of nodes) {
    if (n.kind === 'heading' && n.level <= level) {
      push()
      cur = { path: [...parent, n.text], lines: [], images: [], chars: 0 }
    } else if (n.kind === 'heading') {
      cur.lines.push(`${'#'.repeat(Math.min(6, n.level - level + 1))} ${n.text}`)
      cur.chars += n.text.length
    } else if (n.kind === 'text') {
      cur.lines.push(bullet(n.text))
      cur.chars += n.text.length
    } else {
      cur.images.push({ image: n.image, caption: n.caption })
      cur.lines.push(hebrew ? `[צילום מסך ${cur.images.length}]` : `[Screenshot ${cur.images.length}]`)
    }
  }
  push()
  return blocks
}

function sections(nodes: Node[], hebrew: boolean): Block[] {
  const maxLevel = Math.max(-1, ...nodes.map((n) => (n.kind === 'heading' ? n.level : -1)))
  if (maxLevel < 0) return cut(nodes, -1, [], hebrew)
  // Level 0 first; a long top-level block is split once more at level 1.
  const top: { heading: string | null; nodes: Node[] }[] = [{ heading: null, nodes: [] }]
  for (const n of nodes) {
    if (n.kind === 'heading' && n.level === 0) top.push({ heading: n.text, nodes: [] })
    else top[top.length - 1].nodes.push(n)
  }
  const blocks: Block[] = []
  for (const t of top) {
    const parent = t.heading ? [t.heading] : []
    const whole = cut(t.nodes, 0, parent, hebrew)
    const chars = whole.reduce((s, b) => s + b.chars, 0)
    const hasSub = t.nodes.some((n) => n.kind === 'heading' && n.level === 1)
    blocks.push(...(chars > SPLIT_CHARS && hasSub ? cut(t.nodes, 1, parent, hebrew) : whole))
  }
  return foldSmall(blocks)
}

/** Short text-only blocks ("Aim", "Working Assumptions") join the next block under their own heading. */
function foldSmall(blocks: Block[]): Block[] {
  const out: Block[] = []
  let carry: Block | null = null
  for (const b of blocks) {
    const next: Block = carry ? merge(carry, b) : b
    carry = null
    if (next.chars < MIN_CHARS && next.images.length === 0) carry = next
    else out.push(next)
  }
  if (carry) {
    const last = out.pop()
    out.push(last ? merge(last, carry, true) : carry)
  }
  return out
}

function merge(first: Block, second: Block, keepFirstTitle = false): Block {
  const head = (b: Block) => (b.headed || !b.path.length ? [] : [`## ${b.path[b.path.length - 1]}`])
  const renumber = (lines: string[], offset: number) =>
    lines.map((l) => l.replace(/^\[(Screenshot|צילום מסך) (\d+)\]$/, (_, w: string, n: string) => `[${w} ${Number(n) + offset}]`))
  return {
    path: keepFirstTitle ? first.path : second.path,
    lines: [...head(first), ...first.lines, ...head(second), ...renumber(second.lines, first.images.length)],
    images: [...first.images, ...second.images],
    chars: first.chars + second.chars,
    headed: true,
  }
}

/** One knowledge item per section, each with its screenshots in reading order. */
export function parseSop(parsed: ParsedPdf, entry: SopCatalogEntry, lastModified: string | null = null): SopDoc[] {
  const { nodes, published } = toNodes(parsed)
  const hebrew = entry.language === 'he'
  const fix = (s: string) => (hebrew ? respaceHebrew(s) : s)
  const name = entry.url.split('/').pop() ?? entry.url
  const overview = hebrew ? 'כללי' : 'Overview'
  const updatedAt = lastModified && !Number.isNaN(Date.parse(lastModified)) ? new Date(lastModified).toISOString() : published
  const used = new Map<string, number>()
  return sections(nodes, hebrew).map((s) => {
    const section = s.path.length ? s.path.map(fix).join(' › ') : overview
    const n = (used.get(section) ?? 0) + 1
    used.set(section, n)
    const body = `# ${section}\n\n${s.lines.map(fix).join('\n')}`.trim()
    return {
      sourceKey: SOP_SOURCE_KEY,
      externalId: `${name}#${section}${n > 1 ? ` (${n})` : ''}`,
      sourceUrl: entry.url,
      title: `${entry.title}: ${section}`,
      language: entry.language,
      docType: 'sop',
      trustTier: 'official',
      priorityVersions: entry.version ? [entry.version] : [],
      interface: /_web_/i.test(name) ? 'web' : 'any',
      category: entry.topic,
      publishedAt: published,
      updatedAt,
      body,
      images: s.images.map(({ image, caption }, ord) => ({
        storagePath: imageStoragePath(image.hash),
        page: image.page,
        ord,
        caption: caption ? fix(caption) : null,
        width: image.width,
        height: image.height,
      })),
    } satisfies SopDoc
  })
}

// ---------------------------------------------------------------- sync

export type SopFileState = { lastModified: string; checkedAt: string; error?: string }
export type SopCursor = { files: Record<string, SopFileState> }

/** Where screenshots go: Supabase Storage plus public.knowledge_images in production (sop-images.ts). */
export interface SopImageStore {
  /** Stores one PNG at a content-addressed path (idempotent). */
  put(path: string, png: Uint8Array): Promise<void>
  /** Replaces the images linked to a knowledge item. */
  link(itemId: string, images: SopImageRef[]): Promise<void>
}

export type SopDeps = {
  upsert: UpsertFn
  repo: SourceRepo<SopCursor>
  /** Without a store, sections are loaded without their screenshots. */
  images?: SopImageStore
  catalog?: SopCatalogEntry[]
  /** PDF bytes → lines and images. Defaults to unpdf (pdf.js), loaded only when needed. */
  readPdf?: (data: Uint8Array) => Promise<ParsedPdf>
  fetch?: typeof fetch
  runner?: StepRunner
  /** PDFs downloaded per run (default 3); the rest wait for the next run. */
  maxFiles?: number
  /** Already-loaded PDFs re-checked with a HEAD request per run (default 10). */
  maxChecks?: number
  /** A loaded PDF is re-checked after this many days (default 30). */
  refreshDays?: number
  /** Gap between requests to Priority's CDN (default 5 s). */
  minIntervalMs?: number
  sleep?: (ms: number) => Promise<void>
  now?: () => Date
}

export type SopPlan = { files: SopCatalogEntry[]; remaining: number; robots: Record<string, string> }

/**
 * Not-yet-loaded documents first, in catalog order; then, while there is room, loaded documents
 * whose last check is older than `refreshDays` get a HEAD request and are re-fetched when their
 * Last-Modified changed. Unchanged ones only get a fresh `checkedAt`.
 */
export async function planSop(deps: SopDeps): Promise<SopPlan> {
  const entries = activeSopEntries(deps.catalog)
  const cursor = (await deps.repo.getCursor()) ?? { files: {} }
  const maxFiles = deps.maxFiles ?? 3
  const now = (deps.now ?? (() => new Date()))()
  const fresh = entries.filter((e) => !cursor.files[e.url])

  const polite = createPoliteFetcher({ fetch: deps.fetch, minIntervalMs: deps.minIntervalMs ?? 5000, maxRequests: (deps.maxChecks ?? 10) + 1, sleep: deps.sleep })
  const changed: SopCatalogEntry[] = []
  const touched: Record<string, SopFileState> = {}
  if (fresh.length < maxFiles) {
    const cutoff = now.getTime() - (deps.refreshDays ?? 30) * 86_400_000
    const stale = entries
      .filter((e) => cursor.files[e.url] && Date.parse(cursor.files[e.url].checkedAt) < cutoff)
      .sort((a, b) => Date.parse(cursor.files[a.url].checkedAt) - Date.parse(cursor.files[b.url].checkedAt))
      .slice(0, deps.maxChecks ?? 10)
    try {
      for (const e of stale) {
        if (fresh.length + changed.length >= maxFiles) break
        // A file that failed last time is simply tried again.
        if (cursor.files[e.url].error) {
          changed.push(e)
          continue
        }
        const res = await polite.get(e.url, { method: 'HEAD' })
        const lm = res.ok ? (res.headers.get('last-modified') ?? res.headers.get('etag') ?? '') : null
        if (lm !== null && lm !== cursor.files[e.url].lastModified) changed.push(e)
        else touched[e.url] = { ...cursor.files[e.url], checkedAt: now.toISOString(), ...(res.ok ? {} : { error: `HEAD ${res.status}` }) }
      }
    } catch (e) {
      // Out of budget: the rest are checked next time. Blocks and robots refusals stop the run.
      if (!(e instanceof BudgetExceededError)) throw e
    }
  }
  if (Object.keys(touched).length) await deps.repo.setCursor({ files: { ...cursor.files, ...touched } })

  const queue = [...fresh, ...changed]
  return { files: queue.slice(0, maxFiles), remaining: Math.max(0, queue.length - maxFiles), robots: polite.robotsCache() }
}

export type SopFetched = { docs: SopDoc[]; lastModified: string; error?: string }

/**
 * Downloads one PDF (a single request), splits it into sections and uploads the screenshots.
 * Returns plain JSON (no image bytes) so it can be an Inngest step's result.
 * A PDF that cannot be read is reported as an error for that file only; the run goes on.
 */
export async function fetchSop(entry: SopCatalogEntry, deps: SopDeps & { robots?: Record<string, string> }): Promise<SopFetched> {
  const polite = createPoliteFetcher({ fetch: deps.fetch, minIntervalMs: 0, maxRequests: 2, robots: deps.robots, sleep: deps.sleep })
  const res = await polite.get(entry.url)
  const lastModified = res.headers.get('last-modified') ?? res.headers.get('etag') ?? ''
  if (!res.ok) return { docs: [], lastModified, error: `HTTP ${res.status}` }
  if (Number(res.headers.get('content-length') ?? 0) > MAX_PDF_BYTES) return { docs: [], lastModified, error: 'too large' }
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.byteLength > MAX_PDF_BYTES) return { docs: [], lastModified, error: 'too large' }

  let parsed: ParsedPdf
  try {
    parsed = await (deps.readPdf ?? readPdf)(bytes)
  } catch (e) {
    return { docs: [], lastModified, error: `unreadable PDF: ${e instanceof Error ? e.message : String(e)}` }
  }
  const docs = parseSop(parsed, entry, lastModified || null)
  if (deps.images) {
    const wanted = new Set(docs.flatMap((d) => d.images.map((i) => i.storagePath)))
    for (const img of parsed.images) {
      const path = imageStoragePath(img.hash)
      if (img.png && wanted.delete(path)) await deps.images.put(path, img.png)
    }
  } else {
    for (const d of docs) d.images = []
  }
  return { docs, lastModified }
}

export async function syncSop(deps: SopDeps): Promise<SyncResult & { images: number; failed: string[] }> {
  const runner = deps.runner ?? inlineRunner
  const startedAt = await runner.run('start', async () => new Date().toISOString())
  const result = { added: 0, updated: 0, skipped: 0, remaining: 0, images: 0, failed: [] as string[] }
  try {
    const plan = await runner.run('plan', () => planSop(deps))
    result.remaining = plan.remaining
    const known = await runner.run('known', async () => [...(await deps.repo.knownExternalIds())])
    for (const [i, entry] of plan.files.entries()) {
      if (i > 0) await runner.sleep(stepId('gap', entry.url), deps.minIntervalMs ?? 5000)
      const fetched = await runner.run(stepId('fetch', entry.url), () => fetchSop(entry, { ...deps, robots: plan.robots }))
      if (fetched.error) result.failed.push(`${entry.url}: ${fetched.error}`)
      for (const doc of fetched.docs) {
        const { changed } = await runner.run(stepId('upsert', doc.externalId), async () => {
          const { images, ...input } = doc
          const saved = await deps.upsert(input)
          // Linked every time the file is processed, so a failure after the upsert heals on the next run.
          if (deps.images) await deps.images.link(saved.id, images)
          return saved
        })
        result.images += doc.images.length
        if (!changed) result.skipped++
        else if (known.includes(doc.externalId)) result.updated++
        else result.added++
      }
      // Marked only after every section is stored, so a failure re-fetches the whole file next time.
      await runner.run(stepId('done', entry.url), async () => {
        const cursor = (await deps.repo.getCursor()) ?? { files: {} }
        const state: SopFileState = { lastModified: fetched.lastModified, checkedAt: new Date().toISOString(), ...(fetched.error ? { error: fetched.error } : {}) }
        await deps.repo.setCursor({ files: { ...cursor.files, [entry.url]: state } })
      })
    }
    await runner.run('record', () =>
      deps.repo.recordRun({
        startedAt,
        finishedAt: new Date().toISOString(),
        added: result.added,
        updated: result.updated,
        error: result.failed.length ? result.failed.join('; ') : null,
      }),
    )
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await runner.run('record-error', () =>
      deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: message }),
    )
    throw err
  }
}
