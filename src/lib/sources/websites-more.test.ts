import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import type { SourceRepo } from './common'
import { looksLikeSteps, parseSitemap, parseSitePage, planSite, siteByKey, wantedPage, type SiteConfig, type SiteCursor } from './websites'

/** The sites added on 2026-12-17 (docs/research/2026-12-17-more-sources.md). */

const fixture = (name: string) => readFileSync(path.join(__dirname, '__fixtures__', name), 'utf8')

describe('freetech', () => {
  const site = siteByKey('freetech')
  const url = `https://freetech.co.il/${encodeURI('איך-לעדכן-שערי-מטבע-קודמים')}/`

  test('the page-content block only, site suffix cut, figure screenshot kept with its caption', () => {
    const k = parseSitePage(site, url, fixture('freetech-post.html'))!
    expect(k).toMatchObject({
      sourceKey: 'freetech',
      externalId: '/איך-לעדכן-שערי-מטבע-קודמים/',
      title: 'איך לעדכן שערי מטבע קודמים?',
      language: 'he',
      docType: 'community',
      trustTier: 'community',
      publishedAt: '2021-04-01T14:03:19.000Z',
    })
    expect(k.body).toMatch(/^# איך לעדכן שערי מטבע קודמים\?\n\nשערי מטבע לתאריכים שעברו/)
    expect(k.body).toContain('(כספים > תחזוקת כספים > שערי מטבע > מטבעות)')
    expect(k.body).toContain('[image: משטח טעינת שערי מטבע — https://freetech.co.il/wp-content/uploads/2021/04/rates.png]')
    expect(k.body).not.toContain('logo.png')
    expect(k.body).not.toContain('כתיבת תגובה')
    expect(k.body).not.toContain('קטגוריות')
  })

  test('how-to posts from the sitemap, marketing and course posts left out', () => {
    expect(site.sitemaps).toEqual(['https://freetech.co.il/post-sitemap.xml'])
    expect(wantedPage(site, url)).toBe(true)
    expect(wantedPage(site, `https://freetech.co.il/${encodeURI('איפוס-שחזור-סיסמא')}/`)).toBe(true)
    for (const p of ['priority-erp-business-efficiency', 'trends-in-priority', encodeURI('טעויות-ביישום-erp-פריוריטי'), encodeURI('לימוד-עצמי-פריוריטי')])
      expect(wantedPage(site, `https://freetech.co.il/${p}/`), p).toBe(false)
    expect(wantedPage(site, 'https://evil.example/איפוס/')).toBe(false)
  })

  test('a short tip with a menu path is kept; equally short text without steps is not', () => {
    const page = (p: string) =>
      `<html><head><meta property="og:title" content="טיפ | פריטק מערכות מידע" /></head><body><main><h1>טיפ</h1><div class="page-content">${p}</div></main></body></html>`
    // The real "past exchange rates" post: 176 characters of text.
    const tip =
      '<p>טעינת שערי מטבע קודמים מתאפשר במסך הבן <strong>משטח לטעינת שערי מטבע</strong> שתחת מסך <strong>מטבעות</strong> (כספים &gt; תחזוקת כספים &gt; שערי מטבע &gt; מטבעות)<br />לאחר מכן להריץ בהפעלה ישירה ממסך מטבעות את התוכנית עדכון שערי מטבע לפי משטח הטעינה.</p>'
    expect(parseSitePage(site, url, page(tip))?.title).toBe('טיפ')
    const teaser = `<p>${'אנחנו מומחים ביישום ופיתוח פריוריטי לעסקים בכל הגדלים. '.repeat(3)}</p>`
    expect(parseSitePage(site, url, page(teaser))).toBeNull()
    // Image markers do not count as text.
    const images = `<p>קצר מאוד.</p>${'<img src="/a.png" alt="מסך מטבעות עם הרבה מאוד מילים בתיאור התמונה הזאת">'.repeat(6)}`
    expect(parseSitePage(site, url, page(images))).toBeNull()
  })
})

describe('progpitfalls', () => {
  const site = siteByKey('progpitfalls')
  const url = 'https://progpitfalls.blogspot.com/2026/07/sending-reports-via-email-in-web.html'

  test('Blogger post body only, English, image kept, sidebar and footer icons dropped', () => {
    const k = parseSitePage(site, url, fixture('progpitfalls-post.html'))!
    expect(k).toMatchObject({ title: 'Sending reports via email in the Web interface', language: 'en', externalId: '/2026/07/sending-reports-via-email-in-web.html' })
    expect(k.body).toMatch(/^# Sending reports via email in the Web interface\n\nA user complained/)
    expect(k.body).toContain('[image: https://blogger.googleusercontent.com/img/b/R29v/s640/procedure-steps.png]')
    expect(k.body).not.toContain('profile.jpg')
    expect(k.body).not.toContain('icon18')
    expect(k.body).not.toContain('font-size')
  })

  test('dated posts only', () => {
    expect(wantedPage(site, url)).toBe(true)
    expect(wantedPage(site, 'https://progpitfalls.blogspot.com/2020/04/welcome.html')).toBe(false)
    expect(wantedPage(site, 'https://progpitfalls.blogspot.com/search/label/web')).toBe(false)
  })
})

describe('priority-forums-blog', () => {
  const site = siteByKey('priority-forums-blog')
  test('tutorial posts, not the forum, contact or promotional pages', () => {
    expect(wantedPage(site, 'https://priority-forums.com/he/buildrepspart1/')).toBe(true)
    expect(wantedPage(site, `https://priority-forums.com/he/${encodeURI('בניית-דוחות-בפריוריטי-מפתחות')}/`)).toBe(true)
    for (const p of ['whatsapp-business-priority', 'priority-portal', 'forums', encodeURI('יצירת-קשר')])
      expect(wantedPage(site, `https://priority-forums.com/he/${p}/`), p).toBe(false)
    expect(wantedPage(site, 'https://priority-forums.com/he/forums/topic/x/')).toBe(false)
  })

  test('the disputo article body is the content', () => {
    const html = `<html><head><meta property="og:title" content="בניית דוחות בפריוריטי - חלק 1 - פורום פריוריטי" /></head><body><main class="disputo-main-container"><nav>תפריט</nav><article class="disputo-post-content"><p>${'במחולל הדוחות בוחרים טבלאות ומקשרים ביניהן לפי עמודות מפתח. '.repeat(5)}</p><p><img src="images/stories/reptitle.png" alt="לחץ להגדלה" width="250" /></p></article><aside>פוסטים אחרונים</aside></main></body></html>`
    const k = parseSitePage(site, 'https://priority-forums.com/he/buildrepspart1/', html)!
    expect(k.title).toBe('בניית דוחות בפריוריטי - חלק 1')
    expect(k.body).toContain('[image: https://priority-forums.com/he/buildrepspart1/images/stories/reptitle.png]')
    expect(k.body).not.toContain('פוסטים אחרונים')
  })
})

describe('priority-ninja', () => {
  const site = siteByKey('priority-ninja')
  const url = 'https://priority.ninja/priority-cheat-sheet'

  test('the cheat sheet body only, as a community dev_doc; header nav and footer dropped', () => {
    const k = parseSitePage(site, url, fixture('priority-ninja-cheat-sheet.html'))!
    expect(k).toMatchObject({
      sourceKey: 'priority-ninja',
      externalId: '/priority-cheat-sheet',
      title: 'Priority Cheat Sheet — SQL, Triggers, Procedures & Best Practices',
      language: 'en',
      docType: 'dev_doc',
      trustTier: 'community',
    })
    expect(k.body).toContain('SQL.TMPFILE')
    expect(k.body).toContain(':SQL.NET')
    expect(k.body).toContain('FROM DUMMY;')
    expect(k.body).not.toContain('API Toolbox')
    expect(k.body).not.toContain('Content created by developers')
    expect(k.body).not.toContain('dataLayer')
  })

  test("the Hebrew page's generic og:title gives way to its h1", () => {
    const html = `<html lang="he"><head><meta property="og:title" content="פריוריטי נינג&#x27;ה - הבית של מפתחי פריוריטי" /></head><body><main class="pn-main"><div class="pn-container pn-docs"><h1>דף עזר למפתחי Priority</h1><p>${'משתנים מתחילים ב-: ויכולים להיות פרמטרים, משתני טופס או משתני מערכת. '.repeat(4)}</p></div></main></body></html>`
    const k = parseSitePage(site, 'https://priority.ninja/he/priority-cheat-sheet', html)!
    expect(k).toMatchObject({ title: 'דף עזר למפתחי Priority', language: 'he', externalId: '/he/priority-cheat-sheet' })
  })

  test('reference pages from the sitemap; tools, download, about, legal and home pages left out', () => {
    expect(site.sitemaps).toEqual(['https://priority.ninja/sitemap.xml'])
    expect(wantedPage(site, url)).toBe(true)
    expect(wantedPage(site, 'https://priority.ninja/he/priority-cheat-sheet')).toBe(true)
    for (const p of ['', 'he', 'ninja-api-toolbox', 'he/ninja-api-toolbox', 'download', 'he/download', 'about', 'privacy', 'Terms-of-Use', 'he/terms-of-use', 'disclaimer', 'login'])
      expect(wantedPage(site, `https://priority.ninja/${p}`), p).toBe(false)
    expect(wantedPage(site, 'https://api.priority.ninja/api/Utils/GetGUID')).toBe(false)
    expect(wantedPage(site, 'http://priority.ninja/priority-cheat-sheet')).toBe(false)
  })
})

describe('looksLikeSteps', () => {
  test('lists, numbered steps or a menu path of three levels', () => {
    expect(looksLikeSteps('פותחים:\n- מסך א\n- מסך ב')).toBe(true)
    expect(looksLikeSteps('1. Open the form\n2) Run the program')).toBe(true)
    expect(looksLikeSteps('(כספים > תחזוקת כספים > מטבעות)')).toBe(true)
    expect(looksLikeSteps('- one item only')).toBe(false)
    expect(looksLikeSteps('a > b')).toBe(false)
    expect(looksLikeSteps('Contact us today for a demo of our Priority services.')).toBe(false)
  })
})

describe('sitemap hardening', () => {
  test('CDATA-wrapped <loc> and <lastmod> (All in One SEO) are read', () => {
    const xml = `<sitemapindex><sitemap><loc><![CDATA[https://freetech.co.il/post-sitemap.xml]]></loc><lastmod><![CDATA[2026-03-19T20:02:22+00:00]]></lastmod></sitemap></sitemapindex>`
    expect(parseSitemap(xml)).toEqual({ index: true, entries: [{ loc: 'https://freetech.co.il/post-sitemap.xml', lastmod: '2026-03-19T20:02:22+00:00' }] })
    const set = parseSitemap('<urlset><url><loc>\n <![CDATA[ https://freetech.co.il/איפוס-שחזור-סיסמא/ ]]>\n</loc></url><url><loc><![CDATA[]]></loc></url></urlset>')
    expect(set.entries).toEqual([{ loc: 'https://freetech.co.il/איפוס-שחזור-סיסמא/', lastmod: null }])
  })

  test('a listed sitemap that is gone (404) is recorded and skipped; the other sitemaps still plan', async () => {
    const site: SiteConfig = {
      key: 't',
      name: 'T',
      trustTier: 'community',
      sitemaps: ['https://t.co/a.xml', 'https://t.co/gone.xml', 'https://t.co/b.xml'],
      content: [/<article\b/],
      docType: () => 'community',
      maxPagesPerRun: 10,
      minIntervalMs: 3000,
      refreshDays: 30,
    }
    const routes: Record<string, string> = {
      'https://t.co/robots.txt': '',
      'https://t.co/a.xml': '<urlset><url><loc>https://t.co/x/</loc></url></urlset>',
      'https://t.co/b.xml': '<urlset><url><loc><![CDATA[https://t.co/y/]]></loc></url></urlset>',
    }
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const u = String(input)
      return u in routes ? new Response(routes[u], { status: 200 }) : new Response('', { status: 404 })
    }) as unknown as typeof fetch
    const repo: SourceRepo<SiteCursor> = { getCursor: async () => null, setCursor: async () => {}, knownExternalIds: async () => new Set(), recordRun: async () => {} }
    const plan = await planSite(site, { upsert: vi.fn(), repo, fetch: fetchFn, sleep: async () => {} })
    expect(plan.pages.map((p) => p.url)).toEqual(['https://t.co/x/', 'https://t.co/y/'])
    expect(plan.missingSitemaps).toEqual(['https://t.co/gone.xml'])

    // Any other failure still stops the run.
    routes['https://t.co/gone.xml'] = ''
    const broken = vi.fn(async (input: string | URL | Request) => {
      const u = String(input)
      return u === 'https://t.co/gone.xml' ? new Response('', { status: 500 }) : u in routes ? new Response(routes[u], { status: 200 }) : new Response('', { status: 404 })
    }) as unknown as typeof fetch
    await expect(planSite(site, { upsert: vi.fn(), repo, fetch: broken, sleep: async () => {} })).rejects.toThrow(/sitemap 500/)
  })
})
