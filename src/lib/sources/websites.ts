import type { DocType, KnowledgeInput, TrustTier } from '@/lib/knowledge/types'
import { detectLanguage, inlineRunner, stepId, type SourceRepo, type StepRunner, type SyncResult, type UpsertFn } from './common'
import { decodeEntities, extractElement, htmlToText, jsonLdValue, metaContent } from './html'
import { withImageMarkers } from './images'
import { BudgetExceededError, MAX_HTML_BYTES, createPoliteFetcher, isAllowedUrl, readText } from './polite'

/**
 * Public web pages that explain Priority to users: Hebrew how-to articles and FAQs from Priority
 * partners, and Priority's own support / regulation pages. One adapter, configured per site.
 * Pages come from the site's sitemap (or a fixed list), are fetched slowly within a per-run
 * page cap, and are re-fetched only when the sitemap's lastmod changes (or after `refreshDays`
 * for pages without one).
 */

export type SiteConfig = {
  key: string
  name: string
  trustTier: TrustTier
  /** Sitemaps (urlset or sitemapindex). Ignored when `pages` is set. */
  sitemaps?: string[]
  /** A fixed page list instead of a sitemap. */
  pages?: string[]
  /** Decoded pathname filters: a page must match one `include` and no `exclude`. */
  include?: RegExp[]
  exclude?: RegExp[]
  /** The element that holds the article: the first one whose opening tag matches, in order. */
  content: RegExp[]
  /** Site name appended to page titles, cut off when present. */
  titleSuffix?: RegExp
  docType(path: string): DocType
  maxPagesPerRun: number
  minIntervalMs: number
  /** Pages without a sitemap lastmod are re-fetched after this many days. */
  refreshDays: number
}

// Sales posts ("which ERP is best", pricing, CRM, Zoho) rather than how-tos.
const marketing =
  /^\/(תוכנה|תוכנת|מערכת|למה|איזה|חשיבות|השוואת|סקירת|מיישם|אוטומציה|קורס)-|zoho|erp|crm|מחיר|לעסקים|בענן|מסחרית/i

export const SITES: SiteConfig[] = [
  {
    // Yazamco Guru, a Priority partner: ~100 Hebrew how-to articles plus Q&A pages per module.
    // robots.txt allows all pages to all agents (Content-Signal ai-input=yes); /wp-json/ is disallowed and not used.
    key: 'priority-guru',
    name: 'Priority Guru (Yazamco) articles and FAQ',
    trustTier: 'community',
    sitemaps: ['https://www.priority-guru.co.il/post-sitemap.xml', 'https://www.priority-guru.co.il/page-sitemap.xml'],
    // Every post, but of the pages only the FAQ ones; product/marketing posts are left out.
    include: [/^\/[^/]+\/$/, /^\/מידע-כללי\/שאלות-נפוצות\/.+/],
    exclude: [
      marketing,
      /^\/(מאמרים|מפת-אתר|צור-קשר|פריורטי|דוקה|לקוחות|פריוריטי-זום|פריוריטי-הדרכה|פיתוח-פריוריטי|יישום-פריוריטי|הכל-אודות-מערכת-פריוריטי)\//,
      /^\/(מידע-כללי|מוצרים|שירותי-החברה)\/$/,
    ],
    content: [/data-widget_type="theme-post-content/, /<article\b/, /<main\b/],
    titleSuffix: /\s+-\s+יזמקו גורו.*$/,
    docType: (path) => (path.includes('שאלות-נפוצות') ? 'faq' : 'community'),
    maxPagesPerRun: 40,
    minIntervalMs: 4000,
    refreshDays: 90,
  },
  {
    // Pitronim, a Priority implementer: Hebrew guides on its /blog/. robots.txt allows all.
    key: 'pitronim',
    name: 'Pitronim Priority guides',
    trustTier: 'community',
    sitemaps: ['https://www.pitronim.co.il/sitemap-index.xml'],
    include: [/^\/blog\/[^/]+\/$/],
    // Sales and implementation-project posts; keep the how-to ones.
    exclude: [/choos|erp|implement|partner|training|course|learn-|-vs-|hashavshevet|hashbshevet|what-is|consulting|inhouse|cost|cloud|zoom/i],
    content: [/<article\b/, /<main\b/],
    docType: () => 'community',
    maxPagesPerRun: 40,
    minIntervalMs: 4000,
    refreshDays: 90,
  },
  {
    // Priority's own public pages: support policy and the Israeli invoice allocation-number regulation.
    key: 'priority-site',
    name: 'priority-software.com support and regulation pages',
    trustTier: 'official',
    pages: [
      'https://www.priority-software.com/il/erp/invoice-tax-regulation/',
      'https://www.priority-software.com/il/support/',
      'https://www.priority-software.com/support/',
    ],
    content: [/<main\b/],
    docType: () => 'faq',
    maxPagesPerRun: 5,
    minIntervalMs: 5000,
    refreshDays: 30,
  },
  // ---- added 2026-12-17, research in docs/research/2026-12-17-more-sources.md ----
  {
    // Freetech (פריטק), a Priority partner: ~38 short Hebrew posts, most of them how-tos (reset password, past
    // exchange rates, adding fields to screens, mail through Gmail, copying permissions, production reports...).
    // robots.txt allows everything and explicitly welcomes AI agents. Its All-in-One-SEO sitemap wraps <loc> in CDATA.
    key: 'freetech',
    name: 'Freetech Priority tips',
    trustTier: 'community',
    sitemaps: ['https://freetech.co.il/post-sitemap.xml'],
    include: [/^\/[^/]+\/$/],
    // Marketing, implementation-project and course posts.
    exclude: [
      /^\/(priority-erp-productivity-efficiency|priority-erp-business-efficiency|trends-in-priority|priority_development_specification|priority-blog|מערכת-1000)\/$/,
      /^\/(טעויות-ביישום|מדריך-לכתיבת-אפיון|הבלוג-שלנו|לימוד-עצמי|חתימה-דיגיטלית)/,
    ],
    content: [/<div class="page-content"/, /<main\b/],
    titleSuffix: /\s+\|\s+פריטק.*$/,
    docType: () => 'community',
    maxPagesPerRun: 30,
    minIntervalMs: 4000,
    refreshDays: 90,
  },
  {
    // "Programming Pitfalls in Priority", a long-time Priority developer's English blog (~145 posts since 2020):
    // error messages, report/procedure bugs, web-interface quirks, mail and printing problems.
    // Blogger; robots.txt disallows only /search and /share-widget.
    key: 'progpitfalls',
    name: 'Programming Pitfalls in Priority (blog)',
    trustTier: 'community',
    sitemaps: ['https://progpitfalls.blogspot.com/sitemap.xml'],
    include: [/^\/\d{4}\/\d{2}\/[^/]+\.html$/],
    exclude: [/\/welcome\.html$/],
    content: [/class=['"]post-body entry-content['"]/],
    docType: () => 'community',
    maxPagesPerRun: 40,
    minIntervalMs: 4000,
    refreshDays: 180,
  },
  {
    // Priority Forums (פורום פריוריטי): the site's own tutorial posts (report building in parts, cash flow).
    // The Q&A topics of the same site are a separate adapter (forum.ts). robots.txt blocks only system folders.
    key: 'priority-forums-blog',
    name: 'Priority Forums tutorial posts',
    trustTier: 'community',
    sitemaps: ['https://priority-forums.com/he/post-sitemap.xml'],
    include: [/^\/he\/[^/]+\/$/],
    exclude: [/^\/he\/(whatsapp-business-priority|priority-portal|priority-forums|יצירת-קשר|forums)\/$/],
    content: [/class="disputo-post-content"/, /<article\b/],
    titleSuffix: /\s+-\s+פורום פריוריטי$/,
    docType: () => 'community',
    maxPagesPerRun: 10,
    minIntervalMs: 4000,
    refreshDays: 180,
  },
  {
    // Priority Ninja, an independent Priority developer's site: a developer cheat sheet in English and Hebrew
    // (SQL.* system values, :RETVAL / :SQL.NET and other variables, triggers, procedure steps, cursor and
    // LINK/UNLINK snippets, naming rules). robots.txt allows all; the sitemap has no lastmod.
    // The rest is interactive tools (API toolbox), a desktop-agent download, about and legal pages: left out by
    // path, so a reference page added later is picked up without a config change.
    key: 'priority-ninja',
    name: 'Priority Ninja developer cheat sheet',
    trustTier: 'community',
    sitemaps: ['https://priority.ninja/sitemap.xml'],
    include: [/^\/(he\/)?[^/]+$/],
    exclude: [/^\/(he\/)?(ninja-api-toolbox|download|about|privacy|terms-of-use|disclaimer|login|account|pricing|api)(\/|$)/i, /^\/he$/],
    content: [/class="pn-container pn-docs"/, /<main\b/],
    // The Hebrew pages carry the site's generic og:title; the h1 is used instead.
    titleSuffix: /^פריוריטי נינג'ה - הבית של מפתחי פריוריטי$|\s+[—-]\s+Priority Ninja$/,
    docType: () => 'dev_doc',
    maxPagesPerRun: 10,
    minIntervalMs: 4000,
    refreshDays: 60,
  },
]

export function siteByKey(key: string): SiteConfig {
  const site = SITES.find((s) => s.key === key)
  if (!site) throw new Error(`unknown site source: ${key}`)
  return site
}

// ---------------------------------------------------------------- parsing

export type SitemapEntry = { loc: string; lastmod: string | null }

/** One `<loc>` / `<lastmod>` value, plain or wrapped in CDATA (All in One SEO); null when empty or not one token. */
function sitemapField(xml: string, tag: string): string | null {
  const raw = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i').exec(xml)?.[1]
  const v = raw?.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '').trim()
  return v && !/[\s<]/.test(v) ? v : null
}

/** Both `<urlset>` and `<sitemapindex>`; `index` tells which. */
export function parseSitemap(xml: string): { index: boolean; entries: SitemapEntry[] } {
  const index = /<sitemapindex\b/i.test(xml)
  const entries: SitemapEntry[] = []
  for (const m of xml.matchAll(/<(url|sitemap)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const loc = sitemapField(m[2], 'loc')
    if (!loc) continue
    entries.push({ loc: decodeEntities(loc), lastmod: sitemapField(m[2], 'lastmod') })
  }
  return { index, entries }
}

export function pagePath(url: string): string {
  const p = new URL(url).pathname
  try {
    return decodeURIComponent(p)
  } catch {
    return p
  }
}

/** The hosts a site may be crawled on: those of its configured sitemaps and pages. */
export function siteHosts(site: SiteConfig): Set<string> {
  const hosts = new Set<string>()
  for (const u of [...(site.sitemaps ?? []), ...(site.pages ?? [])]) {
    try {
      hosts.add(new URL(u).host)
    } catch {
      // A malformed configured URL adds no host.
    }
  }
  return hosts
}

/** https and one of the site's own hosts: sitemaps cannot send the crawler anywhere else. */
export function onSite(site: SiteConfig, url: string): boolean {
  return isAllowedUrl(url, siteHosts(site))
}

export function wantedPage(site: SiteConfig, url: string): boolean {
  if (!onSite(site, url)) return false
  if (site.pages) return site.pages.includes(url)
  const path = pagePath(url)
  return (site.include ?? [/.*/]).some((r) => r.test(path)) && !(site.exclude ?? []).some((r) => r.test(path))
}

function cleanTitle(site: SiteConfig, t: string): string {
  if (site.titleSuffix && site.titleSuffix.test(t)) return t.replace(site.titleSuffix, '').trim()
  // "Title | Site name" / "Title - Site name"
  return t.replace(/\s+[|–-]\s+[^|–-]+$/, '').trim()
}

const MIN_BODY_CHARS = 200
/** Short tips are kept from this length when they read as instructions (see `looksLikeSteps`). */
const MIN_STEPS_BODY_CHARS = 120

/**
 * Instructions rather than chrome: two or more list items / numbered steps, or a Priority menu path
 * ("כספים > תחזוקת כספים > מטבעות", three levels or more). Teasers, contact pages and cookie notices have neither.
 */
export function looksLikeSteps(text: string): boolean {
  const steps = text.match(/^(?:- |\d{1,2}[.)] )\S/gm)?.length ?? 0
  const menuPath = /[^\s>][^\n>]{0,40} > [^\n>]{1,40} > [^\n>]{1,40}/.test(text)
  return steps >= 2 || menuPath
}

/** One page → one knowledge item; null when the page has no real article text. */
export function parseSitePage(site: SiteConfig, url: string, html: string): KnowledgeInput | null {
  const inner = site.content.map((r) => extractElement(html, r)).find((x) => x !== null && x.trim() !== '')
  if (!inner) return null
  const text = htmlToText(withImageMarkers(inner, url))
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]
  // Text only: image markers do not count towards the minimum.
  const chars = text.replace(/^\[image: .*\]$/gm, '').replace(/\s/g, '').length
  const heading = Boolean(h1?.trim()) || metaContent(html, 'og:title') !== null
  if (chars < MIN_BODY_CHARS && !(heading && chars >= MIN_STEPS_BODY_CHARS && looksLikeSteps(text))) return null

  const title =
    cleanTitle(site, metaContent(html, 'og:title') ?? '') ||
    (h1 ? htmlToText(h1) : '') ||
    cleanTitle(site, decodeEntities(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '')) ||
    pagePath(url)
  // Keep the page title in the body when the article does not start with it.
  const body = text.startsWith('# ') ? text : `# ${title}\n\n${text}`
  const date = (v: string | null) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null)
  const published = date(metaContent(html, 'article:published_time') ?? jsonLdValue(html, 'datePublished'))
  const modified = date(metaContent(html, 'article:modified_time') ?? jsonLdValue(html, 'dateModified'))

  return {
    sourceKey: site.key,
    externalId: pagePath(url),
    sourceUrl: url,
    title,
    language: detectLanguage(body),
    docType: site.docType(pagePath(url)),
    trustTier: site.trustTier,
    priorityVersions: [],
    interface: 'any',
    category: null,
    publishedAt: published,
    updatedAt: modified ?? published,
    body,
  }
}

// ---------------------------------------------------------------- sync

/** url → sitemap lastmod, or "fetched:<iso>" for pages without one. */
export type SiteCursor = { pages: Record<string, string> }

export type SiteDeps = {
  upsert: UpsertFn
  repo: SourceRepo<SiteCursor>
  fetch?: typeof fetch
  runner?: StepRunner
  /** Overrides the site's page cap for this run. */
  maxPages?: number
  sleep?: (ms: number) => Promise<void>
  now?: () => Date
}

export type SitePage = { url: string; marker: string }

function needsFetch(site: SiteConfig, seen: string | undefined, entry: SitemapEntry, now: Date): boolean {
  if (seen === undefined) return true
  if (entry.lastmod) return seen !== entry.lastmod
  const fetched = /^fetched:(.+)$/.exec(seen)?.[1]
  return !fetched || now.getTime() - Date.parse(fetched) > site.refreshDays * 86_400_000
}

/** Reads robots.txt and the sitemaps, then picks the pages to fetch this run (new ones first). */
export async function planSite(
  site: SiteConfig,
  deps: SiteDeps,
): Promise<{ pages: SitePage[]; remaining: number; robots: Record<string, string>; missingSitemaps: string[] }> {
  const maxPages = deps.maxPages ?? site.maxPagesPerRun
  const allowedHosts = [...siteHosts(site)]
  const polite = createPoliteFetcher({ fetch: deps.fetch, minIntervalMs: site.minIntervalMs, maxRequests: 10, allowedHosts, sleep: deps.sleep })
  const now = deps.now?.() ?? new Date()

  let entries: SitemapEntry[] = (site.pages ?? []).map((loc) => ({ loc, lastmod: null }))
  // A listed sitemap that is gone (404/410) is recorded in the plan and skipped; the others still run.
  const missingSitemaps: string[] = []
  const queue = [...(site.pages ? [] : (site.sitemaps ?? []))]
  try {
    for (let url = queue.shift(); url; url = queue.shift()) {
      if (!(await polite.allowed(url))) continue
      const res = await polite.get(url)
      if (res.status === 404 || res.status === 410) {
        await res.body?.cancel().catch(() => {})
        missingSitemaps.push(url)
        continue
      }
      if (!res.ok) throw new Error(`sitemap ${res.status} for ${url}`)
      const map = parseSitemap(await readText(res, MAX_HTML_BYTES, url))
      // A sitemap may only point at the site's own hosts, over https.
      const own = map.entries.filter((e) => onSite(site, e.loc))
      if (map.index) queue.push(...own.map((e) => e.loc))
      else entries.push(...own)
    }
  } catch (e) {
    if (!(e instanceof BudgetExceededError)) throw e
  }

  entries = entries.filter((e) => wantedPage(site, e.loc))
  const allowed: SitemapEntry[] = []
  for (const e of entries) if (await polite.allowed(e.loc)) allowed.push(e)

  const seen = (await deps.repo.getCursor())?.pages ?? {}
  const todo = allowed
    .filter((e) => needsFetch(site, seen[e.loc], e, now))
    .sort((a, b) => Number(seen[a.loc] !== undefined) - Number(seen[b.loc] !== undefined))
    .map((e) => ({ url: e.loc, marker: e.lastmod ?? `fetched:${now.toISOString()}` }))
  return { pages: todo.slice(0, maxPages), remaining: Math.max(0, todo.length - maxPages), robots: polite.robotsCache(), missingSitemaps }
}

/** Fetches, parses and stores one page; then records it in the cursor. */
export async function syncSitePage(
  site: SiteConfig,
  page: SitePage,
  deps: SiteDeps & { robots?: Record<string, string> },
): Promise<{ externalId: string | null; changed: boolean }> {
  const polite = createPoliteFetcher({
    fetch: deps.fetch,
    minIntervalMs: 0,
    maxRequests: 2,
    allowedHosts: [...siteHosts(site)],
    robots: deps.robots,
    sleep: deps.sleep,
  })
  const res = await polite.get(page.url)
  // A page removed since the sitemap was built is skipped, not fatal.
  let saved: { externalId: string | null; changed: boolean } = { externalId: null, changed: false }
  if (res.ok) {
    const doc = parseSitePage(site, page.url, await readText(res, MAX_HTML_BYTES, page.url))
    if (doc) saved = { externalId: doc.externalId, changed: (await deps.upsert(doc)).changed }
  } else if (res.status !== 404 && res.status !== 410) {
    throw new Error(`${site.key} ${res.status} for ${page.url}`)
  }
  const cursor = (await deps.repo.getCursor()) ?? { pages: {} }
  await deps.repo.setCursor({ pages: { ...cursor.pages, [page.url]: page.marker } })
  return saved
}

export async function syncSite(site: SiteConfig, deps: SiteDeps): Promise<SyncResult> {
  const runner = deps.runner ?? inlineRunner
  const startedAt = await runner.run('start', async () => new Date().toISOString())
  const result: SyncResult = { added: 0, updated: 0, skipped: 0, remaining: 0 }
  try {
    const plan = await runner.run('plan', () => planSite(site, deps))
    result.remaining = plan.remaining
    const known = await runner.run('known', async () => [...(await deps.repo.knownExternalIds())])
    for (const [i, page] of plan.pages.entries()) {
      if (i > 0) await runner.sleep(stepId('gap', page.url), site.minIntervalMs)
      const r = await runner.run(stepId('page', page.url), () => syncSitePage(site, page, { ...deps, robots: plan.robots }))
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
