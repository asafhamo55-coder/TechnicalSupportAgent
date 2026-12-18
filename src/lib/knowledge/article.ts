import { SCREENSHOT_LINE } from './library'

/**
 * A knowledge item's stored body (markdown-ish text: headings, lists, numbered steps, code fences and
 * "[Screenshot N]" markers from the SOP PDFs) as plain blocks, rendered as React text by the article
 * view. Nothing here produces HTML, so nothing in a body can inject markup. Pure.
 */

export type ListItem = { text: string; depth: number; n?: number }

export type ArticleBlock =
  | { kind: 'heading'; level: number; text: string; id: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: ListItem[] }
  | { kind: 'code'; text: string }
  | { kind: 'image'; n: number }

const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/
const BULLET = /^(\s*)[-*•●▪◦]\s+(.+)$/
const NUMBERED = /^(\s*)(\d{1,3})[.)]\s+(.+)$/
const FENCE = /^\s*```/

export function parseArticle(body: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let para: string[] = []
  let headings = 0
  const flush = () => {
    if (para.length) blocks.push({ kind: 'paragraph', text: para.join(' ') })
    para = []
  }
  const addItem = (ordered: boolean, item: ListItem) => {
    const last = blocks[blocks.length - 1]
    // A nested bullet under a numbered step stays in that step's list.
    if (last?.kind === 'list' && (last.ordered === ordered || item.depth > 0)) last.items.push(item)
    else blocks.push({ kind: 'list', ordered, items: [item] })
  }

  const lines = body.replace(/\r\n?/g, '\n').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const line = raw.trim()
    if (FENCE.test(raw)) {
      flush()
      const code: string[] = []
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i])
      blocks.push({ kind: 'code', text: code.join('\n') })
      continue
    }
    if (!line) {
      flush()
      continue
    }
    const marker = SCREENSHOT_LINE.exec(line)
    if (marker) {
      flush()
      blocks.push({ kind: 'image', n: Number(marker[1]) })
      continue
    }
    const h = HEADING.exec(line)
    if (h) {
      flush()
      blocks.push({ kind: 'heading', level: h[1].length, text: h[2], id: `section-${++headings}` })
      continue
    }
    const num = NUMBERED.exec(raw)
    if (num) {
      flush()
      addItem(true, { text: num[3].trim(), depth: num[1].length >= 2 ? 1 : 0, n: Number(num[2]) })
      continue
    }
    const b = BULLET.exec(raw)
    if (b) {
      flush()
      addItem(false, { text: b[2].trim(), depth: b[1].length >= 2 ? 1 : 0 })
      continue
    }
    para.push(line)
  }
  flush()
  return blocks
}

export type TocEntry = { id: string; text: string; level: number }

/** Contents for a long item: its headings, minus a leading top heading that repeats the title. */
export function tableOfContents(blocks: ArticleBlock[]): TocEntry[] {
  const heads = blocks.filter((b): b is Extract<ArticleBlock, { kind: 'heading' }> => b.kind === 'heading')
  const skipFirst = blocks[0]?.kind === 'heading' && blocks[0].level === 1
  return heads.slice(skipFirst ? 1 : 0).map((h) => ({ id: h.id, text: h.text, level: h.level }))
}

/** Contents are shown only when they help: three or more sections. */
export const TOC_MIN_ENTRIES = 3

/**
 * Where each screenshot goes: marker N shows the item's picture with ord N-1 (both in reading order).
 * Pictures no marker points at are returned as `rest`, shown after the text; markers without a picture
 * are dropped.
 */
export function placeImages<T extends { ord: number }>(
  blocks: ArticleBlock[],
  images: T[],
): { blocks: (ArticleBlock | { kind: 'figure'; image: T; n: number })[]; rest: T[] } {
  const byOrd = new Map(images.map((img) => [img.ord, img]))
  const used = new Set<number>()
  const out: (ArticleBlock | { kind: 'figure'; image: T; n: number })[] = []
  for (const b of blocks) {
    if (b.kind !== 'image') {
      out.push(b)
      continue
    }
    const img = byOrd.get(b.n - 1)
    if (!img || used.has(img.ord)) continue
    used.add(img.ord)
    out.push({ kind: 'figure', image: img, n: b.n })
  }
  return { blocks: out, rest: images.filter((i) => !used.has(i.ord)).sort((a, b) => a.ord - b.ord) }
}

export type InlinePart = { kind: 'text' | 'code' | 'strong'; text: string } | { kind: 'link'; text: string; href: string }

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g

/** Inline code, bold and links. Only http(s) links stay links; anything else is plain text. */
export function inlineParts(text: string): InlinePart[] {
  const out: InlinePart[] = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) })
    if (m[1] !== undefined) out.push({ kind: 'code', text: m[1] })
    else if (m[2] !== undefined) out.push({ kind: 'strong', text: m[2] })
    else if (/^https?:\/\//i.test(m[4])) out.push({ kind: 'link', text: m[3], href: m[4] })
    else out.push({ kind: 'text', text: m[3] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

/** Plain text of a step (for the copy button): inline marks removed. */
export const plainText = (text: string) => inlineParts(text).map((p) => p.text).join('')
