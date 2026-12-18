/**
 * `ltr`: a Latin/code run, drawn isolated left-to-right.
 * `quoted`: a short quoted Hebrew name ("נתח ב-Claude"), drawn as one isolated, unbroken unit with
 * its own Latin runs isolated inside (`children`).
 */
export type BidiRun = { text: string; ltr?: true; quoted?: true; children?: BidiRun[] }

const HEBREW = /[֐-׿יִ-ﭏ]/

// A Latin/number run: starts with a Latin letter or digit and continues through Latin letters,
// digits, spaces and the punctuation found in codes, versions, paths and product names
// ("535 5.7.3 / 5.7.139", "Gmail/Office 365", "System > Mail Options", "ODATA (REST)").
const RUN = /[A-Za-z0-9][A-Za-z0-9 \t.,:;/\\_\-+#&@%=*'"()[\]<>|~^$!?]*/g

// A quoted button or screen name: straight quotes, opened at a word start (optionally after a
// one-letter Hebrew prefix, as in ב"נתח ב-Claude"), so gershayim inside a word (שב"א) never open one.
const QUOTED = /(?<=^|[\s(]|(?:^|[\s(])[בלהומשכ])"([^"\n]{1,40})"(?=$|[\s.,:;!?)])/g

// Trailing spaces and punctuation belong to the surrounding Hebrew sentence, not the run.
const TRAILING = /[\s.,:;!?'"\-(\[<]+$/

function trimRun(run: string): string {
  let out = run.replace(TRAILING, '')
  // A closing bracket stays only when the run opened it ("ODATA (REST)"); otherwise it closes a
  // Hebrew parenthesis around the run ("(דרך Priority Connect)").
  for (;;) {
    const last = out.at(-1)
    const open = last === ')' ? '(' : last === ']' ? '[' : null
    if (!open) break
    const opens = out.split(open).length - 1
    const closes = out.split(last!).length - 1
    if (closes <= opens) break
    out = out.slice(0, -1).replace(TRAILING, '')
  }
  return out
}

function latinRuns(text: string): BidiRun[] {
  const out: BidiRun[] = []
  let last = 0
  for (const m of text.matchAll(RUN)) {
    const run = trimRun(m[0])
    if (!run) continue
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    out.push({ text: run, ltr: true })
    last = m.index + run.length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}

/**
 * Splits mixed Hebrew/Latin text so each Latin or code run can be drawn isolated, left-to-right
 * (`<bdi dir="ltr">`). Without it, codes and English names inside a Hebrew sentence are reordered by
 * the bidi algorithm ("535 5.7.3 / 5.7.139" comes out scrambled). Quoted Hebrew names that contain
 * Latin text become one isolated unit, so the quote marks stay around the name. Text without Hebrew
 * is returned as one plain run: it already displays in order.
 */
export function splitBidiRuns(text: string): BidiRun[] {
  if (!text) return []
  if (!HEBREW.test(text)) return [{ text }]
  const out: BidiRun[] = []
  let last = 0
  for (const m of text.matchAll(QUOTED)) {
    const inner = m[1]
    if (!HEBREW.test(inner) || !/[A-Za-z0-9]/.test(inner)) continue
    if (m.index > last) out.push(...latinRuns(text.slice(last, m.index)))
    out.push({ text: m[0], quoted: true, children: [{ text: '"' }, ...latinRuns(inner), { text: '"' }] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(...latinRuns(text.slice(last)))
  return out
}
