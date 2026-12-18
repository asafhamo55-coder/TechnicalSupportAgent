import type { KnowledgeInput } from '@/lib/knowledge/types'
import { detectLanguage, inlineRunner, stepId, type SyncResult } from './common'
import { extractPriorityVersions, scrubCommunity } from './community-common'
import { decodeEntities, extractElement, htmlToText, jsonLdValue, metaContent } from './html'
import { withImageMarkers } from './images'
import { MAX_HTML_BYTES, createPoliteFetcher, readText } from './polite'
import { pagePath, planSite, siteHosts, type SiteConfig, type SiteDeps, type SitePage } from './websites'

/**
 * Priority Forums (https://priority-forums.com/he/forums/), a public Hebrew bbPress forum about Priority
 * since 2008: ~6,400 topics in "שימוש במערכת" (using the system) and "אפיון ופיתוח" (design and
 * development), most with answers from other users and implementers. Reading needs no login.
 *
 * One topic with at least one answer → one community item: `## Problem`, the asker's follow-ups,
 * `## Answer N`, `## Status` (confirmed when the asker thanked / said it worked), `## Source`.
 * Author names, avatars and profile links are never read; text runs through `scrubCommunity`.
 * Topics come from the Yoast topic sitemaps and are planned like any site (websites.ts `planSite`):
 * robots.txt obeyed, new topics first, a page cap per run, re-read only when lastmod changes.
 *
 * Research: docs/research/2026-12-17-more-sources.md
 */

export const FORUM_SOURCE_KEY = 'priority-forums'

export const FORUM_SITE: SiteConfig = {
  key: FORUM_SOURCE_KEY,
  name: 'Priority Forums (פורום פריוריטי) Q&A',
  trustTier: 'community',
  // Listed one by one (not the index) so the reply sitemaps, which we do not need, use no request budget.
  // The site adds a topic sitemap per 1,000 topics; 7 existed on 2026-12-17.
  sitemaps: [1, 2, 3, 4, 5, 6, 7].map((n) => `https://priority-forums.com/he/topic-sitemap${n === 1 ? '' : n}.xml`),
  include: [/^\/he\/forums\/topic\/[^/]+\/$/],
  content: [/<main\b/],
  titleSuffix: /\s+-\s+פורום פריוריטי$/,
  docType: () => 'community',
  maxPagesPerRun: 40,
  minIntervalMs: 4000,
  refreshDays: 180,
}

/** Forums whose topics are not support questions. */
const SKIP_FORUMS = /דרושים|jobs/i

const THANKS = /תודה|עבד|עובד|הסתדר|נפתר|פתרת|עזר|מעולה|worked|thanks|thank you|solved/i

const SIGN_OFF = /\n+(?:תודה(?: רבה)?|תודה מראש|בברכה|thanks|thank you|regards)[,!.]?\s*\n+[^\n[]{1,30}\s*$/i

type Post = { asker: boolean; text: string }

function posts(html: string, url: string): Post[] {
  const starts = [...html.matchAll(/<div id="post-\d+" class="([^"]*)"/g)]
  const out: Post[] = []
  for (const [i, m] of starts.entries()) {
    const cls = m[1]
    if (!/\b(type-topic|type-reply)\b/.test(cls)) continue
    const slice = html.slice(m.index, starts[i + 1]?.index ?? html.length)
    const inner =
      extractElement(slice, /class="disputo-quote-wrapper"/) ?? extractElement(slice, /class="bbp-reply-content/) ?? extractElement(slice, /class="bbp-topic-content/)
    if (!inner) continue
    // Forum posts end with "תודה" and the author's first name on separate paragraphs; drop both.
    const raw = htmlToText(withImageMarkers(inner, url)).replace(SIGN_OFF, '')
    const text = scrubCommunity(raw)
    if (!text) continue
    out.push({ asker: /\btype-topic\b/.test(cls) || /\btopic-author\b/.test(cls), text })
  }
  return out
}

/** One topic page → one item; null for unanswered topics, job posts and pages that are not topics. */
export function parseForumTopic(url: string, html: string): KnowledgeInput | null {
  const forum = decodeEntities(/class="bbp-breadcrumb-forum"[^>]*>([^<]*)</.exec(html)?.[1] ?? '').trim()
  if (SKIP_FORUMS.test(forum)) return null
  const all = posts(html, url)
  if (all.length === 0 || !all[0].asker) return null
  const firstAnswer = all.findIndex((p) => !p.asker)
  if (firstAnswer < 0) return null

  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]
  const title =
    (h1 ? htmlToText(h1) : '') || (metaContent(html, 'og:title') ?? '').replace(FORUM_SITE.titleSuffix!, '').trim() || pagePath(url)
  const confirmed = all.slice(firstAnswer + 1).some((p) => p.asker && THANKS.test(p.text))

  const parts = [`# ${title}`, '', '## Problem', '', all[0].text]
  let n = 0
  for (const p of all.slice(1)) {
    parts.push('', p.asker ? '## Asker follow-up' : `## Answer ${++n}`, '', p.text)
  }
  parts.push(
    '',
    '## Status',
    '',
    confirmed ? 'Confirmed: the asker said this worked.' : 'Community answer, unverified.',
    '',
    '## Source',
    '',
    `${url} (Priority Forums${forum ? `, ${forum}` : ''})`,
  )
  const body = parts.join('\n')
  const date = (v: string | null) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null)
  const published = date(jsonLdValue(html, 'datePublished'))
  return {
    sourceKey: FORUM_SOURCE_KEY,
    externalId: pagePath(url),
    sourceUrl: url,
    title,
    language: detectLanguage(body),
    docType: 'community',
    trustTier: 'community',
    priorityVersions: extractPriorityVersions(body),
    interface: 'any',
    category: null,
    publishedAt: published,
    updatedAt: date(jsonLdValue(html, 'dateModified')) ?? published,
    body,
  }
}

/** Fetches, parses and stores one topic, then records it in the cursor (unanswered topics too, so they wait for lastmod). */
export async function syncForumTopic(page: SitePage, deps: SiteDeps & { robots?: Record<string, string> }): Promise<{ externalId: string | null; changed: boolean }> {
  const polite = createPoliteFetcher({
    fetch: deps.fetch,
    minIntervalMs: 0,
    maxRequests: 2,
    allowedHosts: [...siteHosts(FORUM_SITE)],
    robots: deps.robots,
    sleep: deps.sleep,
  })
  const res = await polite.get(page.url)
  let saved: { externalId: string | null; changed: boolean } = { externalId: null, changed: false }
  if (res.ok) {
    const doc = parseForumTopic(page.url, await readText(res, MAX_HTML_BYTES, page.url))
    if (doc) saved = { externalId: doc.externalId, changed: (await deps.upsert(doc)).changed }
  } else if (res.status !== 404 && res.status !== 410) {
    throw new Error(`${FORUM_SOURCE_KEY} ${res.status} for ${page.url}`)
  }
  const cursor = (await deps.repo.getCursor()) ?? { pages: {} }
  await deps.repo.setCursor({ pages: { ...cursor.pages, [page.url]: page.marker } })
  return saved
}

export async function syncForum(deps: SiteDeps): Promise<SyncResult> {
  const runner = deps.runner ?? inlineRunner
  const startedAt = await runner.run('start', async () => new Date().toISOString())
  const result: SyncResult = { added: 0, updated: 0, skipped: 0, remaining: 0 }
  try {
    const plan = await runner.run('plan', () => planSite(FORUM_SITE, deps))
    result.remaining = plan.remaining
    const known = await runner.run('known', async () => [...(await deps.repo.knownExternalIds())])
    for (const [i, page] of plan.pages.entries()) {
      if (i > 0) await runner.sleep(stepId('gap', page.url), FORUM_SITE.minIntervalMs)
      const r = await runner.run(stepId('topic', page.url), () => syncForumTopic(page, { ...deps, robots: plan.robots }))
      if (!r.changed) result.skipped++
      else if (r.externalId && known.includes(r.externalId)) result.updated++
      else result.added++
    }
    await runner.run('record', () => deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: null }))
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await runner.run('record-error', () =>
      deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: message }),
    )
    throw err
  }
}
