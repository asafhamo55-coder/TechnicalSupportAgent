import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import { explainRunError } from '@/lib/knowledge/overview'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { SourceRepo } from './common'
import {
  SITES,
  parseSitemap,
  parseSitePage,
  planSite,
  siteByKey,
  siteHosts,
  syncSite,
  syncSitePage,
  wantedPage,
  type SiteConfig,
  type SiteCursor,
} from './websites'

const fixture = (name: string) => readFileSync(path.join(__dirname, '__fixtures__', name), 'utf8')
const guru = siteByKey('priority-guru')
const pitronim = siteByKey('pitronim')
const G = 'https://www.priority-guru.co.il'
const enc = (p: string) => G + encodeURI(p)

describe('parseSitePage', () => {
  test('guru article: the post-content widget only, headings and lists kept, chrome dropped', () => {
    const k = parseSitePage(guru, enc('/רשימות-מאשרים/'), fixture('guru-post.html'))!
    expect(k).toMatchObject({
      sourceKey: 'priority-guru',
      externalId: '/רשימות-מאשרים/',
      sourceUrl: enc('/רשימות-מאשרים/'),
      title: 'רשימות מאשרים',
      language: 'he',
      docType: 'community',
      trustTier: 'community',
      publishedAt: '2024-01-16T10:27:16.000Z',
      updatedAt: '2024-01-16T10:27:17.000Z',
    })
    expect(k.body).toMatch(/^# רשימות מאשרים\n\n/)
    expect(k.body).toContain('## הגדרת סטטוסים')
    expect(k.body).toContain('## הגדרת רשימת מאשרים')
    expect(k.body).toContain('- פותחים את המסך רשימות מאשרים.')
    expect(k.body).toContain('סטטוס "מחכה לאישור"')
    expect(k.body).toContain('ולכל רשימה מאפיינים משלה & מדרגות')
    expect(k.body).not.toContain('פוסט קשור')
    expect(k.body).not.toContain('כל הזכויות שמורות')
    expect(k.body).not.toContain('dataLayer')
  })

  test('guru FAQ page: questions become headings, type faq, site suffix cut from the title', () => {
    const k = parseSitePage(guru, enc('/מידע-כללי/שאלות-נפוצות/מנהל-מערכת/'), fixture('guru-faq.html'))!
    expect(k.title).toBe('מנהל מערכת')
    expect(k.docType).toBe('faq')
    expect(k.body).toContain('### מדוע שליחת מייל מהמערכת דרך Outlook מחזירה הודעת שגיאה?')
    expect(k.body).toContain('מריצים את הפעולה "איפוס סיסמה"')
  })

  test('pitronim article: <article> body, JSON-LD dates', () => {
    const k = parseSitePage(pitronim, 'https://www.pitronim.co.il/blog/bank-reconciliation-priority/', fixture('pitronim-post.html'))!
    expect(k.title).toBe('התאמות בנק בפריוריטי')
    expect(k.body).toMatch(/^# התאמות בנק בפריוריטי\n\n## 1\. טעינת דף הבנק/)
    expect(k.body).not.toContain('מדריכים')
    expect(k.publishedAt).toBe('2026-11-20T00:00:00.000Z')
    expect(k.updatedAt).toBe('2026-12-03T00:00:00.000Z')
  })

  test('pages without enough article text are skipped', () => {
    expect(parseSitePage(guru, enc('/x/'), '<html><article><p>קצר</p></article></html>')).toBeNull()
    expect(parseSitePage(guru, enc('/x/'), '<html><body>no container</body></html>')).toBeNull()
  })

  test('English pages are detected as English', () => {
    const html = `<title>Support | Priority</title><main><h1>Support</h1><p>${'Open a service call from the Priority Xpert portal. '.repeat(6)}</p></main>`
    const k = parseSitePage(siteByKey('priority-site'), 'https://www.priority-software.com/support/', html)!
    expect(k).toMatchObject({ language: 'en', title: 'Support', trustTier: 'official', docType: 'faq' })
  })
})

describe('sitemaps and filters', () => {
  test('parses urlset and sitemapindex', () => {
    const set = parseSitemap('<urlset><url><loc>https://a.com/x/?a=1&amp;b=2</loc><lastmod>2024-01-01</lastmod></url><url><loc> https://a.com/y/ </loc></url></urlset>')
    expect(set).toEqual({ index: false, entries: [{ loc: 'https://a.com/x/?a=1&b=2', lastmod: '2024-01-01' }, { loc: 'https://a.com/y/', lastmod: null }] })
    expect(parseSitemap('<sitemapindex><sitemap><loc>https://a.com/s.xml</loc></sitemap></sitemapindex>').index).toBe(true)
  })

  test('guru keeps how-to posts and FAQ pages, drops sales posts and hub pages', () => {
    for (const p of ['/רשימות-מאשרים/', '/ניהול-רכוש-קבוע-בתוכנת-פריוריטי/', '/מידע-כללי/שאלות-נפוצות/כספים/', '/התקנת-שרת-אפליקציה-פריוריטי/'])
      expect(wantedPage(guru, enc(p)), p).toBe(true)
    for (const p of ['/תוכנת-erp/', '/פריוריטי-מחיר/', '/zoho-crm-בעברית/', '/מידע-כללי/', '/צור-קשר/', '/', '/מידע-כללי/שאלות-נפוצות/'])
      expect(wantedPage(guru, enc(p)), p).toBe(false)
  })

  test('pitronim keeps blog guides only', () => {
    expect(wantedPage(pitronim, 'https://www.pitronim.co.il/blog/bank-reconciliation-priority/')).toBe(true)
    expect(wantedPage(pitronim, 'https://www.pitronim.co.il/blog/priority-vs-sap-business-one/')).toBe(false)
    expect(wantedPage(pitronim, 'https://www.pitronim.co.il/contact/')).toBe(false)
  })

  test('every configured site is polite', () => {
    for (const s of SITES) {
      expect(s.minIntervalMs).toBeGreaterThanOrEqual(3000)
      expect(s.maxPagesPerRun).toBeLessThanOrEqual(40)
    }
  })
})

// ---------------- sync ----------------

const TEST_SITE: SiteConfig = {
  key: 'test-site',
  name: 'Test',
  trustTier: 'community',
  sitemaps: ['https://t.co/sitemap-index.xml'],
  include: [/^\/blog\//],
  content: [/<article\b/],
  docType: () => 'community',
  maxPagesPerRun: 2,
  minIntervalMs: 4000,
  refreshDays: 30,
}
const article = (t: string) => `<title>${t}</title><article><h1>${t}</h1><p>${'Step by step guide text. '.repeat(12)}</p></article>`

function fakeSite(routes: Record<string, string | number>) {
  const calls: string[] = []
  const fetchFn = vi.fn(async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    const r = routes[url] ?? 404
    return typeof r === 'number' ? new Response('', { status: r }) : new Response(r, { status: 200 })
  }) as unknown as typeof fetch
  return { fetchFn, calls }
}

function fakeRepo(cursor: SiteCursor | null = null, known: string[] = []) {
  const state = { cursor, runs: [] as Parameters<SourceRepo<SiteCursor>['recordRun']>[0][] }
  const repo: SourceRepo<SiteCursor> = {
    getCursor: async () => state.cursor,
    setCursor: async (c) => void (state.cursor = c),
    knownExternalIds: async () => new Set(known),
    recordRun: async (r) => void state.runs.push(r),
  }
  return { repo, state }
}

const ROUTES = {
  'https://t.co/robots.txt': 'User-agent: *\nDisallow: /blog/private/',
  'https://t.co/sitemap-index.xml': '<sitemapindex><sitemap><loc>https://t.co/sitemap-0.xml</loc></sitemap></sitemapindex>',
  'https://t.co/sitemap-0.xml': `<urlset>
    <url><loc>https://t.co/blog/a/</loc><lastmod>2026-01-01</lastmod></url>
    <url><loc>https://t.co/blog/b/</loc><lastmod>2026-02-01</lastmod></url>
    <url><loc>https://t.co/blog/c/</loc></url>
    <url><loc>https://t.co/blog/private/x/</loc></url>
    <url><loc>https://t.co/about/</loc></url>
  </urlset>`,
  'https://t.co/blog/a/': article('A'),
  'https://t.co/blog/b/': article('B'),
  'https://t.co/blog/c/': article('C'),
}

describe('planSite', () => {
  const now = () => new Date('2026-12-17T00:00:00Z')

  test('follows the sitemap index, filters, obeys robots, puts never-seen pages first and caps the run', async () => {
    const { fetchFn, calls } = fakeSite(ROUTES)
    const { repo } = fakeRepo({ pages: { 'https://t.co/blog/a/': '2025-12-01' } })
    const plan = await planSite(TEST_SITE, { upsert: vi.fn(), repo, fetch: fetchFn, sleep: async () => {}, now })
    expect(plan.pages).toEqual([
      { url: 'https://t.co/blog/b/', marker: '2026-02-01' },
      { url: 'https://t.co/blog/c/', marker: 'fetched:2026-12-17T00:00:00.000Z' },
    ])
    expect(plan.remaining).toBe(1) // a changed, waits for the next run
    expect(calls).toEqual(['https://t.co/robots.txt', 'https://t.co/sitemap-index.xml', 'https://t.co/sitemap-0.xml'])
  })

  test('unchanged lastmod is skipped; pages without lastmod are refreshed after refreshDays', async () => {
    const { fetchFn } = fakeSite(ROUTES)
    const { repo } = fakeRepo({
      pages: {
        'https://t.co/blog/a/': '2026-01-01',
        'https://t.co/blog/b/': '2026-02-01',
        'https://t.co/blog/c/': 'fetched:2026-12-01T00:00:00.000Z',
      },
    })
    const plan = await planSite(TEST_SITE, { upsert: vi.fn(), repo, fetch: fetchFn, sleep: async () => {}, now })
    expect(plan.pages).toEqual([])
    const later = await planSite(TEST_SITE, { upsert: vi.fn(), repo, fetch: fetchFn, sleep: async () => {}, now: () => new Date('2027-02-01T00:00:00Z') })
    expect(later.pages.map((p) => p.url)).toEqual(['https://t.co/blog/c/'])
  })

  test('a fixed page list needs no sitemap', async () => {
    const { fetchFn, calls } = fakeSite({ 'https://t.co/robots.txt': '' })
    const site: SiteConfig = { ...TEST_SITE, sitemaps: undefined, pages: ['https://t.co/support/'] }
    const plan = await planSite(site, { upsert: vi.fn(), repo: fakeRepo().repo, fetch: fetchFn, sleep: async () => {}, now })
    expect(plan.pages.map((p) => p.url)).toEqual(['https://t.co/support/'])
    expect(calls).toEqual(['https://t.co/robots.txt'])
  })

  test('sitemap entries off the site’s hosts or not over https are never queued or fetched', async () => {
    const { fetchFn, calls } = fakeSite({
      'https://t.co/robots.txt': '',
      'https://t.co/sitemap-index.xml': `<sitemapindex>
        <sitemap><loc>https://evil.example/sitemap.xml</loc></sitemap>
        <sitemap><loc>http://t.co/sitemap-insecure.xml</loc></sitemap>
        <sitemap><loc>https://t.co/sitemap-0.xml</loc></sitemap>
      </sitemapindex>`,
      'https://t.co/sitemap-0.xml': `<urlset>
        <url><loc>https://t.co/blog/a/</loc></url>
        <url><loc>https://169.254.169.254/blog/meta/</loc></url>
        <url><loc>http://t.co/blog/insecure/</loc></url>
        <url><loc>https://t.co.evil.example/blog/x/</loc></url>
      </urlset>`,
    })
    const plan = await planSite(TEST_SITE, { upsert: vi.fn(), repo: fakeRepo().repo, fetch: fetchFn, sleep: async () => {}, now })
    expect(plan.pages.map((p) => p.url)).toEqual(['https://t.co/blog/a/'])
    expect(calls).toEqual(['https://t.co/robots.txt', 'https://t.co/sitemap-index.xml', 'https://t.co/sitemap-0.xml'])
  })

  test('the allowed hosts come from the configured sitemaps and pages', () => {
    expect([...siteHosts(guru)]).toEqual(['www.priority-guru.co.il'])
    expect(wantedPage(guru, 'https://evil.example/רשימות-מאשרים/')).toBe(false)
    expect(wantedPage(guru, 'http://www.priority-guru.co.il/רשימות-מאשרים/')).toBe(false)
  })
})

describe('syncSitePage hardening', () => {
  const page = { url: 'https://t.co/blog/a/', marker: 'm' }

  test('a page redirecting off the site fails the step without contacting the other host', async () => {
    const calls: string[] = []
    const fetchFn = (async (input: string | URL | Request) => {
      calls.push(String(input))
      return new Response(null, { status: 302, headers: { location: 'https://evil.example/' } })
    }) as unknown as typeof fetch
    const { repo, state } = fakeRepo()
    await expect(syncSitePage(TEST_SITE, page, { upsert: vi.fn(), repo, fetch: fetchFn, robots: { 'https://t.co': '' } })).rejects.toThrow(
      /outside the allowed hosts/,
    )
    expect(calls).toEqual(['https://t.co/blog/a/'])
    expect(state.cursor).toBeNull()
  })

  test('an oversized page fails the run with a too-big error', async () => {
    const big = fakeSite({ ...ROUTES, 'https://t.co/blog/a/': `<article>${'x'.repeat(6 * 1024 * 1024)}</article>` })
    const { repo, state } = fakeRepo()
    await expect(syncSite({ ...TEST_SITE, maxPagesPerRun: 1 }, { upsert: vi.fn(), repo, fetch: big.fetchFn, sleep: async () => {} })).rejects.toThrow(
      /truncated/,
    )
    expect(explainRunError(state.runs[0].error!)).toBe('tooBig')
  })
})

describe('syncSite', () => {
  test('fetches, upserts, counts, advances the cursor page by page and records the run', async () => {
    const { fetchFn, calls } = fakeSite(ROUTES)
    const { repo, state } = fakeRepo(null, ['/blog/b/'])
    const saved: KnowledgeInput[] = []
    const ids: string[] = []
    const res = await syncSite(TEST_SITE, {
      upsert: async (k) => (saved.push(k), { id: k.externalId, changed: true }),
      repo,
      fetch: fetchFn,
      sleep: async () => {},
      maxPages: 10,
      runner: { run: (id, fn) => (ids.push(id), fn()), sleep: async (id) => void ids.push(id) },
    })
    expect(saved.map((k) => k.externalId).sort()).toEqual(['/blog/a/', '/blog/b/', '/blog/c/'])
    expect(res).toEqual({ added: 2, updated: 1, skipped: 0, remaining: 0 })
    expect(Object.keys(state.cursor!.pages).sort()).toEqual(['https://t.co/blog/a/', 'https://t.co/blog/b/', 'https://t.co/blog/c/'])
    expect(state.runs).toMatchObject([{ added: 2, updated: 1, error: null }])
    // robots.txt is read once, in the plan; page steps reuse it.
    expect(calls.filter((c) => c.endsWith('robots.txt'))).toHaveLength(1)
    expect(ids.filter((i) => i.startsWith('gap-'))).toHaveLength(2)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('a page that disappeared is marked and skipped; a block stops the run with an error', async () => {
    const gone = fakeSite({ ...ROUTES, 'https://t.co/blog/a/': 404 })
    const r1 = fakeRepo()
    const res = await syncSite({ ...TEST_SITE, maxPagesPerRun: 1 }, { upsert: vi.fn(), repo: r1.repo, fetch: gone.fetchFn, sleep: async () => {} })
    expect(res.skipped).toBe(1)
    expect(r1.state.cursor?.pages['https://t.co/blog/a/']).toBe('2026-01-01')

    const blocked = fakeSite({ ...ROUTES, 'https://t.co/blog/a/': 403 })
    const r2 = fakeRepo()
    await expect(syncSite(TEST_SITE, { upsert: vi.fn(), repo: r2.repo, fetch: blocked.fetchFn, sleep: async () => {} })).rejects.toThrow(/403/)
    expect(r2.state.runs[0].error).toMatch(/403/)
    expect(r2.state.cursor).toBeNull()
  })
})
