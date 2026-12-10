/**
 * Splits text into chunks of at most `maxChars`: first at markdown headings,
 * then at blank-line paragraphs, then between words. Drops no text (only
 * whitespace at split points). A word longer than the budget is the only
 * thing ever cut. With `overlap`, each chunk after the first starts with up
 * to `overlap` chars from the end of the previous chunk, cut at a word boundary.
 */
export function chunk(text: string, opts: { maxChars?: number; overlap?: number } = {}): string[] {
  const maxChars = opts.maxChars ?? 1800
  const overlap = Math.max(0, Math.min(opts.overlap ?? 200, Math.floor(maxChars / 2)))
  const budget = maxChars - (overlap > 0 ? overlap + 2 : 0) // room for overlap + "\n\n"

  const units = splitSections(text).flatMap((s) => splitToFit(s, budget))
  const packed = pack(units, budget)
  if (overlap === 0) return packed

  return packed.map((c, i) => {
    if (i === 0) return c
    const tail = overlapTail(packed[i - 1], overlap)
    return tail ? `${tail}\n\n${c}` : c
  })
}

function splitSections(text: string): string[] {
  return text
    .split(/\n(?=#{1,6}\s)/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Breaks one section into units no longer than `budget`: paragraphs, then words. */
function splitToFit(section: string, budget: number): string[] {
  if (section.length <= budget) return [section]
  const paragraphs = section
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return paragraphs.flatMap((p) => (p.length <= budget ? [p] : splitWords(p, budget)))
}

function splitWords(paragraph: string, budget: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const word of paragraph.split(/\s+/).filter(Boolean)) {
    for (const piece of hardSplit(word, budget)) {
      if (!cur) cur = piece
      else if (cur.length + 1 + piece.length <= budget) cur += ` ${piece}`
      else {
        out.push(cur)
        cur = piece
      }
    }
  }
  if (cur) out.push(cur)
  return out
}

/** Only for single words longer than the budget (e.g. a pasted base64 blob). */
function hardSplit(word: string, budget: number): string[] {
  if (word.length <= budget) return [word]
  const parts: string[] = []
  for (let i = 0; i < word.length; i += budget) parts.push(word.slice(i, i + budget))
  return parts
}

/** Greedily joins consecutive units with blank lines while staying within budget. */
function pack(units: string[], budget: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const u of units) {
    if (!cur) cur = u
    else if (cur.length + 2 + u.length <= budget) cur += `\n\n${u}`
    else {
      out.push(cur)
      cur = u
    }
  }
  if (cur) out.push(cur)
  return out
}

function overlapTail(prev: string, overlap: number): string {
  if (prev.length <= overlap) return prev
  const start = prev.length - overlap
  const boundary = prev.slice(start).search(/\s/)
  return boundary === -1 ? '' : prev.slice(start + boundary).trim()
}
