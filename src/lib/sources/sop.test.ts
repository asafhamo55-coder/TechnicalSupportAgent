import { readFileSync } from 'node:fs'
import path from 'node:path'
import { inflateSync } from 'node:zlib'
import { describe, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { SourceRepo } from './common'
import {
  captionFor,
  encodePng,
  fetchSop,
  footerDate,
  imageStoragePath,
  isChrome,
  itemsToLines,
  parseSop,
  planSop,
  selectImages,
  syncSop,
  type ImageCandidate,
  type ParsedPdf,
  type SopCursor,
  type SopImageStore,
} from './sop'
import { SOP_CATALOG, type SopCatalogEntry } from './sop-catalog'

const fixture = (name: string): ParsedPdf => JSON.parse(readFileSync(path.join(__dirname, '__fixtures__', name), 'utf8'))
const entryFor = (file: string) => SOP_CATALOG.find((e) => e.url.endsWith(`/${file}`))!

describe('itemsToLines', () => {
  test('joins items on one baseline, top to bottom, spacing only where there is a visible gap', () => {
    const lines = itemsToLines(1, [
      { str: 'Enter the', x: 90, y: 487, width: 50, fontSize: 12 },
      { str: 'Users', x: 142, y: 487.4, width: 30, fontSize: 12 },
      { str: 'Aim', x: 54, y: 686, width: 25, fontSize: 16 },
      { str: '.', x: 172, y: 487, width: 3, fontSize: 12 },
    ])
    expect(lines).toEqual([
      { page: 1, y: 686, size: 16, text: 'Aim' },
      { page: 1, y: 487, size: 12, text: 'Enter the Users.' },
    ])
  })

  test('Hebrew: a word split across two items stays whole; a brand word in a larger font does not change the size', () => {
    const lines = itemsToLines(2, [
      { str: 'קיימת גם אפשרות לה', x: 284, y: 620, width: 200, fontSize: 12 },
      { str: 'קצות הרשאות', x: 200, y: 620, width: 84, fontSize: 12 },
      { str: 'פריוריטי', x: 150, y: 620, width: 40, fontSize: 12.6 },
      { str: '‫שלום‬', x: 100, y: 600, width: 30, fontSize: 12 },
    ])
    expect(lines[0]).toEqual({ page: 2, y: 620, size: 12, text: 'קיימת גם אפשרות להקצות הרשאות פריוריטי' })
    expect(lines[1].text).toBe('שלום')
  })
})

describe('footers and chrome', () => {
  test('footer dates, English and Hebrew (yy/m/d)', () => {
    expect(footerDate('LB22000047 Ver. 1 Mar. 6, 22')).toBe('2022-03-06T00:00:00.000Z')
    expect(footerDate('LB Ver. 01 Jun. 1, 23')).toBe('2023-06-01T00:00:00.000Z')
    expect(footerDate('LBI2300339 Ver. 01 23/5/15')).toBe('2023-05-15T00:00:00.000Z')
    expect(footerDate('LB22000464 Ver. 1 22 / 9 / 19')).toBe('2022-09-19T00:00:00.000Z')
    expect(footerDate('Figure 1: Opening the tool')).toBeNull()
  })

  test('page numbers, footers and the website line are chrome', () => {
    const l = (text: string) => ({ page: 1, y: 0, size: 12, text })
    expect(isChrome(l('LB22000047 Ver. 1 Mar. 6, 22'))).toBe(true)
    expect(isChrome(l('12'))).toBe(true)
    expect(isChrome(l('www.priority-software.com |'))).toBe(true)
    expect(isChrome(l('1. Enter the Users form'))).toBe(false)
  })
})

describe('selectImages', () => {
  const c = (o: Partial<ImageCandidate>): ImageCandidate => ({ page: 1, key: null, width: 700, height: 300, x: 54, y: 400, w: 480, h: 200, hash: 'a', ...o })

  test('drops icons, tiny placements, the footer banner and repeats; keeps each picture once', () => {
    const kept = selectImages([
      c({ hash: 'banner', width: 1819, height: 259, x: 0, y: -11.5, w: 593.7, h: 107.25 }),
      c({ hash: 'shot1' }),
      c({ hash: 'icon', width: 32, height: 32 }),
      c({ hash: 'thumb', w: 30, h: 20 }),
      c({ hash: 'shot1', page: 2 }),
      c({ hash: 'logo', page: 1, y: 700 }),
      c({ hash: 'logo', page: 2, y: 700 }),
      c({ hash: 'logo', page: 3, y: 700 }),
      c({ hash: 'shot2', page: 3 }),
    ])
    expect(kept.map((k) => `${k.hash}@${k.page}`)).toEqual(['shot1@1', 'shot2@3'])
  })
})

describe('encodePng', () => {
  test('a valid RGBA PNG with the right size and pixels', () => {
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 1, 2, 3, 4])
    const png = Buffer.from(encodePng(rgba, 2, 2))
    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR')
    expect(png.readUInt32BE(16)).toBe(2)
    expect(png.readUInt32BE(20)).toBe(2)
    const idatLen = png.readUInt32BE(33)
    expect(png.subarray(37, 41).toString('ascii')).toBe('IDAT')
    const raw = inflateSync(png.subarray(41, 41 + idatLen))
    // Each row: filter byte 0, then the pixels.
    expect([...raw]).toEqual([0, ...rgba.slice(0, 8), 0, ...rgba.slice(8)])
  })
})

describe('parseSop (English layout: Customizing Word Templates)', () => {
  const docs = parseSop(fixture('sop-word-template-E.parsed.json'), entryFor('SOP_Word_Template_E.pdf'), 'Sun, 06 Mar 2022 10:00:00 GMT')

  test('one item per top-level heading; short "Aim" / "Working Assumptions" fold into the next one', () => {
    expect(docs.map((d) => d.title)).toEqual(['Customizing Word Templates: Setups', 'Customizing Word Templates: Procedure'])
    expect(docs[0].body).toMatch(/^# Setups\n\n## Aim\nTo customize document printouts/)
    expect(docs[0].body).toContain('## Working Assumptions')
    expect(docs[0].body).toContain('## Assigning Permissions for Document Design\n1. Enter the Users form')
    // The document title, footers and page numbers are not part of any body.
    expect(docs.every((d) => !d.body.includes('Ver. 1') && !d.body.includes('# Customizing Word Templates'))).toBe(true)
  })

  test('metadata', () => {
    expect(docs[1]).toMatchObject({
      sourceKey: 'sop',
      externalId: 'SOP_Word_Template_E.pdf#Procedure',
      sourceUrl: 'https://cdn.priority-software.com/docs/SOP_Word_Template_E.pdf',
      language: 'en',
      docType: 'sop',
      trustTier: 'official',
      priorityVersions: [],
      interface: 'any',
      category: 'printing',
      publishedAt: '2022-03-06T00:00:00.000Z',
      updatedAt: '2022-03-06T10:00:00.000Z',
    })
  })

  test('screenshots sit at their step, in order, with their Figure captions', () => {
    const proc = docs[1]
    expect(proc.images).toEqual([
      expect.objectContaining({ ord: 0, page: 2, width: 721, height: 323, caption: 'Figure 1: Opening the Design Word Template Tool' }),
      expect.objectContaining({ ord: 1, page: 3, width: 996, height: 1000, caption: 'Figure 2: Copying a predefined template' }),
    ])
    expect(proc.images[0].storagePath).toMatch(/^sop\/[0-9a-f]{2}\/[0-9a-f]{64}\.png$/)
    const body = proc.body
    expect(body.indexOf('Design Word Template.')).toBeLessThan(body.indexOf('[Screenshot 1]'))
    expect(body.indexOf('[Screenshot 1]')).toBeLessThan(body.indexOf('Figure 1: Opening'))
    expect(body.indexOf('3. Click on Clone Template')).toBeLessThan(body.indexOf('[Screenshot 2]'))
    expect(docs[0].images).toEqual([])
  })
})

describe('parseSop (Hebrew layout: users and permissions, web interface)', () => {
  const docs = parseSop(fixture('sop-users-permissions-H.parsed.json'), entryFor('SOP_Users_Permissions_23_0_web_H.pdf'))

  test('Hebrew titles, sections and metadata', () => {
    expect(docs.map((d) => d.title)).toEqual([
      'הקמת משתמשים והרשאות (בממשק הוובי): כללי',
      'הקמת משתמשים והרשאות (בממשק הוובי): הגדרות',
      'הקמת משתמשים והרשאות (בממשק הוובי): תהליך הקמת משתמש והרשאות',
    ])
    expect(docs[2]).toMatchObject({ language: 'he', interface: 'web', category: 'privileges', priorityVersions: ['23.0'], publishedAt: '2023-05-15T00:00:00.000Z' })
    expect(docs[1].body).toContain('## קביעת מדיניות סיסמאות')
    expect(docs[1].body).toContain('1. נפעיל את התוכנית קביעת מדיניות סיסמאות.')
    expect(docs[0].body).toContain('- החלפת משתמש')
  })

  test('the Privilege Explorer screenshot is tied to its step, captioned by the instruction above it', () => {
    const d = docs[2]
    expect(d.images).toHaveLength(1)
    expect(d.images[0]).toMatchObject({ ord: 0, page: 4, width: 1069, height: 405 })
    // The paragraph right above the picture (the step's explanation), joined top-down.
    expect(d.images[0].caption).toMatch(/^כאשר אין כלל הרשאות התפריטים יהיו סגורים, .*חסום כרגע למשתמש\.$/)
    expect(d.body.indexOf('חסום כרגע למשתמש.')).toBeLessThan(d.body.indexOf('[צילום מסך 1]'))
    expect(d.body.indexOf('[צילום מסך 1]')).toBeLessThan(d.body.indexOf('3. בשורת התפריט הראשי'))
  })
})

describe('captionFor', () => {
  const img = { page: 1, top: 500, bottom: 300, width: 800, height: 400, hash: 'x' }
  const l = (y: number, text: string) => ({ page: 1, y, size: 12, text })

  test('a Figure line wins; otherwise the step above (from its number); otherwise the line below', () => {
    expect(captionFor(img, [l(520, '1. Open the form.'), l(285, 'Figure 3: The form')])).toBe('Figure 3: The form')
    expect(captionFor(img, [l(560, 'Intro text.'), l(530, '2. Click Design and then'), l(516, 'Design Word Template.')])).toBe('2. Click Design and then Design Word Template.')
    expect(captionFor(img, [l(285, 'The form after saving')])).toBe('The form after saving')
    expect(captionFor(img, [l(700, 'Far away')])).toBeNull()
  })
})

// ---------------------------------------------------------------- sync

const catalog: SopCatalogEntry[] = ['A', 'B', 'C', 'D'].map((n) => ({
  url: `https://cdn.priority-software.com/docs/SOP_${n}_E.pdf`,
  title: `Doc ${n}`,
  language: 'en',
  topic: 'finance',
  version: '25.0',
  format: 'pdf',
  seen: 'search',
}))
const old = '2026-10-01T00:00:00.000Z'
const now = () => new Date('2026-12-17T00:00:00.000Z')

function memRepo(cursor: SopCursor | null = null, known: string[] = []) {
  const runs: unknown[] = []
  const repo: SourceRepo<SopCursor> & { cursor: SopCursor | null } = {
    cursor,
    getCursor: async () => repo.cursor,
    setCursor: async (c) => {
      repo.cursor = c
    },
    knownExternalIds: async () => new Set(known),
    recordRun: async (r) => void runs.push(r),
  }
  return { repo, runs }
}

const parsedDoc = (name: string): ParsedPdf => ({
  lines: [
    { page: 1, y: 700, size: 16, text: 'Procedure' },
    { page: 1, y: 680, size: 12, text: `1. Open ${name}. ${'Step text. '.repeat(40)}` },
    { page: 1, y: 300, size: 12, text: `Figure 1: The ${name} screen` },
    { page: 1, y: 80, size: 12, text: 'LB22000047 Ver. 1 Mar. 6, 22' },
  ],
  images: [{ page: 1, top: 650, bottom: 320, width: 800, height: 600, hash: `${name.toLowerCase()}`.padEnd(64, '0'), png: new Uint8Array([1, 2, 3]) }],
})

function cdn(lastModified: Record<string, string>, status: Record<string, number> = {}) {
  const calls: string[] = []
  const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url)
    calls.push(`${init?.method ?? 'GET'} ${u.split('/').pop()}`)
    if (u.endsWith('/robots.txt')) return new Response('', { status: 404 })
    const s = status[u] ?? 200
    return new Response(init?.method === 'HEAD' ? null : 'pdf', { status: s, headers: { 'last-modified': lastModified[u] ?? 'Mon, 01 Dec 2025 00:00:00 GMT' } })
  }) as unknown as typeof globalThis.fetch
  return { fetch, calls }
}

function memImages() {
  const put = new Map<string, Uint8Array>()
  const links = new Map<string, unknown[]>()
  const store: SopImageStore = {
    put: async (p, png) => void put.set(p, png),
    link: async (id, imgs) => void links.set(id, imgs),
  }
  return { store, put, links }
}

const noSleep = async () => {}

describe('planSop', () => {
  test('not-yet-loaded documents first, in catalog order, capped per run (no request needed)', async () => {
    const { repo } = memRepo({ files: { [catalog[0].url]: { lastModified: 'x', checkedAt: now().toISOString() } } })
    const { fetch, calls } = cdn({})
    const plan = await planSop({ upsert: vi.fn(), repo, catalog, fetch, maxFiles: 2, sleep: noSleep, now })
    expect(plan.files.map((f) => f.title)).toEqual(['Doc B', 'Doc C'])
    expect(plan.remaining).toBe(1)
    expect(calls).toEqual([])
  })

  test('with room left, stale documents get a HEAD: changed ones are queued, unchanged ones only get a new checkedAt', async () => {
    const files: SopCursor['files'] = Object.fromEntries(catalog.map((e) => [e.url, { lastModified: 'Mon, 01 Dec 2025 00:00:00 GMT', checkedAt: old }]))
    files[catalog[3].url] = { lastModified: 'whatever', checkedAt: old, error: 'HTTP 500' }
    const { repo } = memRepo({ files })
    const { fetch, calls } = cdn({ [catalog[1].url]: 'Tue, 02 Dec 2025 00:00:00 GMT' })
    const plan = await planSop({ upsert: vi.fn(), repo, catalog, fetch, sleep: noSleep, now })
    expect(plan.files.map((f) => f.title)).toEqual(['Doc B', 'Doc D'])
    expect(calls).toEqual(['GET robots.txt', 'HEAD SOP_A_E.pdf', 'HEAD SOP_B_E.pdf', 'HEAD SOP_C_E.pdf'])
    expect(repo.cursor!.files[catalog[0].url].checkedAt).toBe(now().toISOString())
    expect(repo.cursor!.files[catalog[1].url].checkedAt).toBe(old)
  })

  test('superseded and HTML catalog entries are never planned', async () => {
    const { repo } = memRepo()
    const extra: SopCatalogEntry[] = [
      { ...catalog[0], url: 'https://cdn.priority-software.com/docs/Old.pdf', superseded: true },
      { ...catalog[0], url: 'https://cdn.priority-software.com/docs/SOP.html', format: 'html' },
    ]
    const plan = await planSop({ upsert: vi.fn(), repo, catalog: extra, fetch: cdn({}).fetch, sleep: noSleep, now })
    expect(plan.files).toEqual([])
  })
})

describe('fetchSop', () => {
  test('uploads each kept screenshot once and returns plain JSON', async () => {
    const { store, put } = memImages()
    const res = await fetchSop(catalog[0], { upsert: vi.fn(), repo: memRepo().repo, images: store, fetch: cdn({}).fetch, readPdf: async () => parsedDoc('A'), sleep: noSleep })
    expect(res.error).toBeUndefined()
    expect(res.lastModified).toBe('Mon, 01 Dec 2025 00:00:00 GMT')
    expect([...put.keys()]).toEqual([imageStoragePath('a'.padEnd(64, '0'))])
    expect(res.docs[0].images[0]).toMatchObject({ caption: 'Figure 1: The A screen', ord: 0 })
    expect(JSON.parse(JSON.stringify(res))).toEqual(res)
  })

  test('an unreadable PDF or an HTTP error is reported for that file only', async () => {
    const deps = { upsert: vi.fn(), repo: memRepo().repo, sleep: noSleep }
    const bad = await fetchSop(catalog[0], { ...deps, fetch: cdn({}).fetch, readPdf: async () => Promise.reject(new Error('Invalid PDF structure')) })
    expect(bad).toMatchObject({ docs: [], error: 'unreadable PDF: Invalid PDF structure' })
    const gone = await fetchSop(catalog[0], { ...deps, fetch: cdn({}, { [catalog[0].url]: 404 }).fetch })
    expect(gone).toMatchObject({ docs: [], error: 'HTTP 404' })
  })

  test('a block (403) stops the run', async () => {
    const deps = { upsert: vi.fn(), repo: memRepo().repo, sleep: noSleep }
    await expect(fetchSop(catalog[0], { ...deps, fetch: cdn({}, { [catalog[0].url]: 403 }).fetch })).rejects.toThrow(/403/)
  })
})

describe('syncSop', () => {
  test('stores sections, links screenshots to each item, advances the cursor and records the run', async () => {
    const { repo, runs } = memRepo(null, ['SOP_B_E.pdf#Procedure'])
    const { store, put, links } = memImages()
    const upserted: KnowledgeInput[] = []
    const upsert = vi.fn(async (k: KnowledgeInput) => {
      upserted.push(k)
      return { id: `id-${k.externalId}`, changed: true }
    })
    const readPdf = vi.fn(async () => parsedDoc(readPdf.mock.calls.length === 1 ? 'A' : 'B'))
    const result = await syncSop({ upsert, repo, images: store, catalog, fetch: cdn({}).fetch, readPdf, maxFiles: 2, minIntervalMs: 0, sleep: noSleep, now })

    expect(result).toMatchObject({ added: 1, updated: 1, skipped: 0, remaining: 2, images: 2, failed: [] })
    expect(upserted.map((k) => k.externalId)).toEqual(['SOP_A_E.pdf#Procedure', 'SOP_B_E.pdf#Procedure'])
    // The knowledge item itself carries no image data.
    expect(upserted.every((k) => !('images' in k))).toBe(true)
    expect(put.size).toBe(2)
    expect(links.get('id-SOP_A_E.pdf#Procedure')).toEqual([expect.objectContaining({ ord: 0, caption: 'Figure 1: The A screen' })])
    expect(Object.keys(repo.cursor!.files)).toEqual([catalog[0].url, catalog[1].url])
    expect(runs).toEqual([expect.objectContaining({ added: 1, updated: 1, error: null })])
  })

  test('a broken file is recorded and skipped; the next file still loads', async () => {
    const { repo, runs } = memRepo()
    const readPdf = vi.fn(async () => {
      if (readPdf.mock.calls.length === 1) throw new Error('bad xref')
      return parsedDoc('B')
    })
    const upsert = vi.fn(async (k: KnowledgeInput) => ({ id: k.externalId, changed: true }))
    const result = await syncSop({ upsert, repo, catalog, fetch: cdn({}).fetch, readPdf, maxFiles: 2, minIntervalMs: 0, sleep: noSleep, now })
    expect(result.failed).toEqual([`${catalog[0].url}: unreadable PDF: bad xref`])
    expect(result.added).toBe(1)
    expect(repo.cursor!.files[catalog[0].url].error).toBe('unreadable PDF: bad xref')
    expect(runs[0]).toMatchObject({ error: expect.stringContaining('bad xref') })
  })
})
