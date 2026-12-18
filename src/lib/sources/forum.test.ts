import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { SourceRepo } from './common'
import { FORUM_SITE, parseForumTopic, syncForum } from './forum'
import { wantedPage, type SiteCursor } from './websites'

const fixture = (name: string) => readFileSync(path.join(__dirname, '__fixtures__', name), 'utf8')
const URL1 = 'https://priority-forums.com/he/forums/topic/' + encodeURI('שינוי-תקופת-דווח-למעמ') + '/'

describe('parseForumTopic', () => {
  const k = parseForumTopic(URL1, fixture('forum-topic.html'))!

  test('one answered topic → one community item with problem, answer, status and source', () => {
    expect(k).toMatchObject({
      sourceKey: 'priority-forums',
      externalId: '/he/forums/topic/שינוי-תקופת-דווח-למעמ/',
      sourceUrl: URL1,
      title: 'שינוי תקופת דיווח למע"מ',
      language: 'he',
      docType: 'community',
      trustTier: 'community',
      publishedAt: '2009-01-11T10:00:00.000Z',
      updatedAt: '2009-01-12T08:30:00.000Z',
    })
    expect(k.body).toMatch(/^# שינוי תקופת דיווח למע"מ\n\n## Problem\n\nשלום, החברה עברה מדיווח חודשי/)
    expect(k.body).toContain('## Answer 1\n\nנכנסים למסך חברות (מנהל המערכת > תחזוקת מערכת)')
    expect(k.body).toContain('## Asker follow-up\n\nעבד, תודה רבה!')
    expect(k.body).toContain('## Status\n\nConfirmed: the asker said this worked.')
    expect(k.body).toContain(`## Source\n\n${URL1} (Priority Forums, שימוש במערכת)`)
  })

  test('screenshots stay in place as image markers', () => {
    expect(k.body).toContain('ל-2.\n\n[image: https://priority-forums.com/he/wp-content/uploads/2009/01/vat-period.png]\n\nלאחר השינוי')
  })

  test('no author names, avatars, phone numbers or emails; no page chrome', () => {
    for (const s of ['ישראל ישראלי', 'מנהל הפורום', 'משתתף', 'gravatar', '052-1234567', 'someone@example.com', 'Quote', 'התחבר', 'כל הזכויות'])
      expect(k.body, s).not.toContain(s)
    // The sign-off ("תודה" + first name) is cut from the question.
    expect(k.body).not.toMatch(/\nישראל\n/)
  })

  test('unanswered topics, job posts and non-topic pages are skipped', () => {
    const html = fixture('forum-topic.html')
    const unanswered = html.replace(/<ul id="topic-84-replies"[\s\S]*?<\/li><\/ul>/, '')
    expect(parseForumTopic(URL1, unanswered)).toBeNull()
    expect(parseForumTopic(URL1, html.replace('>שימוש במערכת<', '>דרושים<'))).toBeNull()
    expect(parseForumTopic(URL1, '<html><main><h1>x</h1></main></html>')).toBeNull()
  })

  test('without a thank-you from the asker the answer is unverified', () => {
    const html = fixture('forum-topic.html').replace('עבד, תודה רבה!', 'ועדיין לא מצליח, יש עוד רעיון?')
    const u = parseForumTopic(URL1, html)!
    expect(u.body).toContain('Community answer, unverified.')
  })
})

describe('FORUM_SITE', () => {
  test('topic pages only', () => {
    expect(wantedPage(FORUM_SITE, URL1)).toBe(true)
    expect(wantedPage(FORUM_SITE, 'https://priority-forums.com/he/forums/forum/x/')).toBe(false)
    expect(wantedPage(FORUM_SITE, 'https://priority-forums.com/he/buildrepspart1/')).toBe(false)
    expect(FORUM_SITE.minIntervalMs).toBeGreaterThanOrEqual(3000)
    expect(FORUM_SITE.maxPagesPerRun).toBeLessThanOrEqual(40)
    expect(FORUM_SITE.sitemaps).toHaveLength(7)
  })
})

describe('syncForum', () => {
  test('plans from the topic sitemaps, stores answered topics, marks every topic in the cursor', async () => {
    const T2 = 'https://priority-forums.com/he/forums/topic/empty/'
    const routes: Record<string, string> = {
      'https://priority-forums.com/robots.txt': 'User-agent: *\nDisallow: /he/wp-admin/',
      'https://priority-forums.com/he/topic-sitemap.xml': `<urlset><url><loc>${URL1}</loc><lastmod>2009-01-12</lastmod></url><url><loc>${T2}</loc><lastmod>2026-11-29</lastmod></url></urlset>`,
      ...Object.fromEntries([2, 3, 4, 5, 6].map((n) => [`https://priority-forums.com/he/topic-sitemap${n}.xml`, '<urlset></urlset>'])),
      // topic-sitemap7.xml is missing (404): recorded by planSite, not fatal.
      [URL1]: fixture('forum-topic.html'),
      [T2]: fixture('forum-topic.html').replace(/<ul id="topic-84-replies"[\s\S]*?<\/li><\/ul>/, ''),
    }
    const calls: string[] = []
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      calls.push(url)
      return url in routes ? new Response(routes[url], { status: 200 }) : new Response('', { status: 404 })
    }) as unknown as typeof fetch
    const state: { cursor: SiteCursor | null; runs: unknown[] } = { cursor: null, runs: [] }
    const repo: SourceRepo<SiteCursor> = {
      getCursor: async () => state.cursor,
      setCursor: async (c) => void (state.cursor = c),
      knownExternalIds: async () => new Set(),
      recordRun: async (r) => void state.runs.push(r),
    }
    const saved: KnowledgeInput[] = []
    const res = await syncForum({
      upsert: async (k) => (saved.push(k), { id: k.externalId, changed: true }),
      repo,
      fetch: fetchFn,
      sleep: async () => {},
      runner: { run: (_id, fn) => fn(), sleep: async () => {} },
    })
    expect(saved.map((k) => k.externalId)).toEqual(['/he/forums/topic/שינוי-תקופת-דווח-למעמ/'])
    expect(res).toEqual({ added: 1, updated: 0, skipped: 1, remaining: 0 })
    expect(Object.keys(state.cursor!.pages).sort()).toEqual([URL1, T2].sort())
    // Only robots.txt and the 7 topic sitemaps are planned; reply sitemaps are never requested.
    expect(calls.filter((c) => c.endsWith('.xml') || c.endsWith('robots.txt'))).toHaveLength(8)
    expect(calls.some((c) => c.includes('reply-sitemap'))).toBe(false)
    // Every request stays on the forum's own host.
    expect(calls.every((c) => c.startsWith('https://priority-forums.com/'))).toBe(true)
    expect(state.runs).toMatchObject([{ added: 1, error: null }])
  })
})
