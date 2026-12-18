// @vitest-environment node
import { deflateSync } from 'node:zlib'
import { describe, expect, test } from 'vitest'
import { parseSop, readPdf } from './sop'
import { SOP_CATALOG } from './sop-catalog'

/**
 * The real reading path (unpdf / pdf.js, no canvas) on a small PDF built here: Helvetica text plus
 * Flate-encoded RGB images, laid out like Priority's SOPs (heading, steps, a screenshot with a Figure
 * caption under it, a small icon, the repeated footer banner and footer line).
 */
type Img = { name: string; px: [number, number]; at: [number, number, number, number]; rgb: [number, number, number] }
type Page = { texts: [number, number, number, string][]; images: Img[] }

function buildPdf(pages: Page[]): Uint8Array {
  const objects: (string | Buffer)[] = []
  const add = (o: string | Buffer) => objects.push(o) // object number = index + 1
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add('') // pages, filled in below
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  const pageRefs: number[] = []
  const imageObj = new Map<string, number>()
  for (const p of pages) {
    for (const img of p.images) {
      if (imageObj.has(img.name)) continue
      const [w, h] = img.px
      const raw = Buffer.alloc(w * h * 3)
      for (let i = 0; i < w * h; i++) raw.set(img.rgb.map((c, k) => (c + ((i % w) * (k + 1)) / 4) & 0xff), i * 3)
      const data = deflateSync(raw)
      add(Buffer.concat([
        Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>\nstream\n`),
        data,
        Buffer.from('\nendstream'),
      ]))
      imageObj.set(img.name, objects.length)
    }
    const ops = [
      ...p.images.map((i) => `q ${i.at[2]} 0 0 ${i.at[3]} ${i.at[0]} ${i.at[1]} cm /${i.name} Do Q`),
      ...p.texts.map(([x, y, size, s]) => `BT /F1 ${size} Tf ${x} ${y} Td (${s}) Tj ET`),
    ].join('\n')
    add(`<< /Length ${Buffer.byteLength(ops)} >>\nstream\n${ops}\nendstream`)
    const content = objects.length
    const xobjects = [...new Set(p.images.map((i) => i.name))].map((n) => `/${n} ${imageObj.get(n)} 0 R`).join(' ')
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /XObject << ${xobjects} >> >> /Contents ${content} 0 R >>`)
    pageRefs.push(objects.length)
  }
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.map((r) => `${r} 0 R`).join(' ')}] /Count ${pageRefs.length} >>`

  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n')]
  const offsets: number[] = []
  let at = parts[0].length
  objects.forEach((o, i) => {
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(o) ? o : Buffer.from(o), Buffer.from('\nendobj\n')])
    offsets.push(at)
    parts.push(b)
    at += b.length
  })
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)].join('')
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`))
  return new Uint8Array(Buffer.concat(parts))
}

const banner: Img = { name: 'Banner', px: [400, 60], at: [0, -11, 595, 107], rgb: [10, 80, 160] }
const footer: [number, number, number, string] = [54, 80, 12, 'LB22000047 Ver. 1 Mar. 6, 22']

const pdf = buildPdf([
  {
    texts: [
      [171, 760, 18, 'Customizing Word Templates'],
      [54, 700, 16, 'Procedure'],
      [66, 670, 12, '1. In the Main Menu, click the document printout.'],
      [66, 650, 12, '2. Click Design and then Design Word Template.'],
      [54, 380, 12, 'Figure 1: Opening the Design Word Template Tool'],
      [66, 350, 12, '3. Click Clone Template beside the predefined template.'],
      footer,
      [535, 38, 12, '1'],
    ],
    images: [
      { name: 'Shot', px: [300, 160], at: [54, 400, 480, 230], rgb: [200, 200, 200] },
      { name: 'Icon', px: [24, 24], at: [40, 650, 12, 12], rgb: [255, 0, 0] },
      banner,
    ],
  },
  {
    texts: [[54, 700, 16, 'Creating a New Word Template'], [66, 670, 12, '1. Open Word and add the XML tags you need to the new file.'], footer, [535, 38, 12, '2']],
    images: [banner],
  },
  { texts: [[66, 700, 12, 'Upload the template when done.'], footer, [535, 38, 12, '3']], images: [banner] },
])

describe('readPdf (unpdf, real PDF bytes)', () => {
  test('lines with sizes; only the screenshot is kept, as a PNG', async () => {
    const parsed = await readPdf(pdf.slice()) // pdf.js takes over (detaches) the buffer it is given
    expect(parsed.lines.filter((l) => l.page === 1).map((l) => [l.size, l.text])).toContainEqual([16, 'Procedure'])
    expect(parsed.lines.find((l) => l.text.startsWith('LB22000047'))?.text).toBe('LB22000047 Ver. 1 Mar. 6, 22')
    expect(parsed.images).toHaveLength(1)
    const [shot] = parsed.images
    expect(shot).toMatchObject({ page: 1, width: 300, height: 160, top: 630, bottom: 400 })
    expect(Buffer.from(shot.png!).subarray(1, 4).toString('ascii')).toBe('PNG')
  })

  test('end to end: the screenshot lands in its section, after its step, with its caption', async () => {
    const entry = SOP_CATALOG.find((e) => e.url.endsWith('/SOP_Word_Template_E.pdf'))!
    const docs = parseSop(await readPdf(pdf.slice()), entry)
    const proc = docs.find((d) => d.title.endsWith(': Procedure'))!
    expect(proc.images).toEqual([expect.objectContaining({ ord: 0, page: 1, caption: 'Figure 1: Opening the Design Word Template Tool' })])
    expect(proc.body).toMatch(/2\. Click Design and then Design Word Template\.\n\[Screenshot 1\]\nFigure 1: Opening/)
    expect(proc.publishedAt).toBe('2022-03-06T00:00:00.000Z')
    expect(docs.flatMap((d) => d.images)).toHaveLength(1)
  })
})
