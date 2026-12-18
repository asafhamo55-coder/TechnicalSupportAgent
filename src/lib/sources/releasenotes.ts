import type { KnowledgeInput } from '@/lib/knowledge/types'
import { detectLanguage, inlineRunner, stepId, type SourceRepo, type StepRunner, type SyncResult, type UpsertFn } from './common'
import { BudgetExceededError, MAX_PDF_BYTES, createPoliteFetcher, readBody } from './polite'

/**
 * Priority's public "Release Notes" PDFs (what changed per version, written for users), one
 * English (_E) and one Hebrew (_H) file per version on Priority's CDN, e.g.
 * https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf
 * Each PDF is split into one knowledge item per table-of-contents section ("Financials", "כספים", ...).
 */

export const RELEASE_NOTES_SOURCE_KEY = 'release-notes'
export const RELEASE_NOTES_BASE = 'https://cdn.priority-software.com/docs/'
/** Oldest version published on the CDN (v21.x and earlier answer 404). */
export const FIRST_VERSION = { major: 22, minor: 0 }
/** The only host release notes are fetched from (redirects included). */
const CDN_HOSTS = [new URL(RELEASE_NOTES_BASE).host]

export type ReleaseNotesFile = {
  url: string
  version: string
  lang: 'E' | 'H'
  /** Last-Modified header of the PDF, used as the change marker. */
  lastModified: string | null
}

export type ReleaseNotesCursor = { files: Record<string, string> }

export function releaseNotesUrl(version: string, lang: 'E' | 'H'): string {
  return `${RELEASE_NOTES_BASE}Release_Notes_v${version.replace('.', '_')}_${lang}.pdf`
}

// ---------------------------------------------------------------- parsing

// Page footers: "LBI2500521 Jun. 23, 26| www.priority-software.com |" and "LB22000100 Ver. 2 Jan. 3, 23".
const FOOTER = /^[A-Z]{2,4}\d{5,}\b.*?\b([A-Z][a-z]{2})\.? (\d{1,2}), (\d{2,4})\b/
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const TOC_HEADING = /^(table of contents|contents|תוכן מלא|תוכן עניינים|תוכן)$/i
// Bidi controls that PDF text extraction leaves around mixed Hebrew/English runs.
const BIDI = /[‎‏‪-‮⁦-⁩]/g

function footerDate(m: RegExpExecArray): string | null {
  const month = MONTHS.indexOf(m[1])
  if (month < 0) return null
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  return new Date(Date.UTC(year, month, Number(m[2]))).toISOString()
}

/**
 * Hebrew PDFs lose the space where Hebrew meets Latin letters or digits ("לגרסה25.1",
 * "מודולAdvanced Analyticsחדש"); put it back so words stay searchable.
 */
export function respaceHebrew(line: string): string {
  return line.replace(/([א-ת])(?=[A-Za-z0-9])/g, '$1 ').replace(/([A-Za-z0-9])(?=[א-ת])/g, '$1 ')
}

/** Joins page texts, drops footers (and the page number under them) and bidi marks. */
export function cleanPages(pages: string[]): { lines: string[]; published: string | null } {
  let published: string | null = null
  const lines: string[] = []
  for (const page of pages) {
    let afterFooter = false
    for (const raw of page.replace(/\r\n?/g, '\n').split('\n')) {
      const line = raw.replace(BIDI, '').replace(/\s+/g, ' ').trim()
      const footer = FOOTER.exec(line)
      if (footer) {
        published ??= footerDate(footer)
        afterFooter = true
        continue
      }
      if (afterFooter && /^\d{1,3}$/.test(line)) continue
      afterFooter = false
      if (line) lines.push(line)
    }
  }
  return { lines, published }
}

type Section = { title: string; lines: string[] }

/**
 * Splits on the table of contents: the lines after "Table of Contents" up to the first repeat of
 * its first entry are the section titles; the body is then cut where each title appears, in order.
 * Without a recognisable TOC the whole document is one section.
 */
export function splitSections(lines: string[], overviewTitle: string): Section[] {
  const tocAt = lines.findIndex((l) => TOC_HEADING.test(l))
  if (tocAt < 0) return [{ title: overviewTitle, lines }]
  const first = lines[tocAt + 1]
  const bodyAt = lines.indexOf(first, tocAt + 2)
  if (!first || bodyAt < 0) return [{ title: overviewTitle, lines }]
  const toc = lines.slice(tocAt + 1, bodyAt)

  const sections: Section[] = [{ title: overviewTitle, lines: lines.slice(0, tocAt) }]
  let cursor = bodyAt
  const starts: { title: string; at: number }[] = []
  for (const title of toc) {
    const at = lines.indexOf(title, cursor)
    if (at < 0) continue // not found as its own line: its text stays in the previous section
    starts.push({ title, at })
    cursor = at + 1
  }
  starts.forEach((s, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].at : lines.length
    sections.push({ title: s.title, lines: lines.slice(s.at + 1, end) })
  })
  return sections.filter((s) => s.lines.length > 0)
}

/** Bullets → "- " list items; wrapped lines are kept as they are (the chunker does not need joined prose). */
function sectionBody(title: string, lines: string[], hebrew: boolean): string {
  const body = lines.map((l) => {
    const t = /^[•●▪◦]/.test(l) ? l.replace(/^[•●▪◦]\s*/, '- ') : l.replace(/^–\s*(?=\S)/, '  - ')
    return hebrew ? respaceHebrew(t) : t
  })
  return `# ${hebrew ? respaceHebrew(title) : title}\n\n${body.join('\n')}`.trim()
}

export function parseReleaseNotes(pages: string[], file: ReleaseNotesFile): KnowledgeInput[] {
  const { lines, published } = cleanPages(pages)
  const hebrewFile = detectLanguage(lines.join('\n')) === 'he'
  const name = file.url.split('/').pop() ?? file.url
  const overview = hebrewFile ? `סקירה כללית` : `Overview`
  return splitSections(lines, overview).map((s) => {
    const body = sectionBody(s.title, s.lines, hebrewFile)
    const language = detectLanguage(body) === 'he' || hebrewFile ? 'he' : 'en'
    const title =
      language === 'he'
        ? `חידושי גרסה ${file.version}: ${respaceHebrew(s.title)}`
        : `Priority ${file.version} release notes: ${s.title}`
    return {
      sourceKey: RELEASE_NOTES_SOURCE_KEY,
      externalId: `${name}#${s.title}`,
      sourceUrl: file.url,
      title,
      language,
      docType: 'release_note',
      trustTier: 'official',
      priorityVersions: [file.version],
      interface: 'any',
      category: null,
      publishedAt: published,
      // The change marker may be an ETag rather than a date.
      updatedAt: file.lastModified && !Number.isNaN(Date.parse(file.lastModified)) ? new Date(file.lastModified).toISOString() : published,
      body,
    } satisfies KnowledgeInput
  })
}

// ---------------------------------------------------------------- sync

export type ReleaseNotesDeps = {
  upsert: UpsertFn
  repo: SourceRepo<ReleaseNotesCursor>
  /** PDF bytes → text per page. Defaults to unpdf (pdf.js), loaded only when needed. */
  pdfToText?: (data: Uint8Array) => Promise<string[]>
  fetch?: typeof fetch
  runner?: StepRunner
  /** Requests for planning a run: robots.txt plus HEAD probes (default 24; about 19 are needed today). */
  maxRequests?: number
  /** PDFs downloaded per run (default 4); the rest wait for the next run. */
  maxFiles?: number
  /** Gap between requests to Priority's CDN (default 5 s). */
  minIntervalMs?: number
  sleep?: (ms: number) => Promise<void>
}

export async function defaultPdfToText(data: Uint8Array): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import('unpdf')
  const pdf = await getDocumentProxy(data)
  const { text } = await extractText(pdf, { mergePages: false })
  return text
}

const versionsFrom = (major: number, minor: number) => `${major}.${minor}`

/**
 * HEADs the English file of each version from v22.0 upwards (x.0, x.1, then the next major) until
 * two in a row are missing, and the Hebrew file of every version found. Returns the files whose
 * Last-Modified differs from the cursor, newest first, at most `maxFiles`.
 */
export async function planReleaseNotes(deps: ReleaseNotesDeps): Promise<{ files: ReleaseNotesFile[]; remaining: number; robots: Record<string, string> }> {
  const polite = createPoliteFetcher({
    fetch: deps.fetch,
    minIntervalMs: deps.minIntervalMs ?? 5000,
    maxRequests: deps.maxRequests ?? 24,
    allowedHosts: CDN_HOSTS,
    sleep: deps.sleep,
  })
  const head = async (url: string): Promise<ReleaseNotesFile['lastModified'] | undefined> => {
    if (!(await polite.allowed(url))) return undefined
    const res = await polite.get(url, { method: 'HEAD' })
    if (!res.ok) return undefined
    return res.headers.get('last-modified') ?? res.headers.get('etag') ?? ''
  }

  const found: ReleaseNotesFile[] = []
  let { major, minor } = FIRST_VERSION
  let misses = 0
  try {
    while (misses < 2) {
      const version = versionsFrom(major, minor)
      const en = await head(releaseNotesUrl(version, 'E'))
      if (en === undefined) misses++
      else {
        misses = 0
        found.push({ url: releaseNotesUrl(version, 'E'), version, lang: 'E', lastModified: en || null })
        const he = await head(releaseNotesUrl(version, 'H'))
        if (he !== undefined) found.push({ url: releaseNotesUrl(version, 'H'), version, lang: 'H', lastModified: he || null })
      }
      if (minor === 0) minor = 1
      else [major, minor] = [major + 1, 0]
    }
  } catch (e) {
    // Out of budget: work with what was found; the next run continues.
    if (!(e instanceof BudgetExceededError)) throw e
  }

  const seen = (await deps.repo.getCursor())?.files ?? {}
  const changed = found
    .filter((f) => seen[f.url] === undefined || seen[f.url] !== (f.lastModified ?? ''))
    .sort((a, b) => Number(b.version) - Number(a.version) || a.lang.localeCompare(b.lang))
  const maxFiles = deps.maxFiles ?? 4
  return { files: changed.slice(0, maxFiles), remaining: Math.max(0, changed.length - maxFiles), robots: polite.robotsCache() }
}

/** Downloads one PDF (a single request) and parses it into section items. */
export async function fetchReleaseNotes(file: ReleaseNotesFile, deps: ReleaseNotesDeps & { robots?: Record<string, string> }): Promise<KnowledgeInput[]> {
  const polite = createPoliteFetcher({
    fetch: deps.fetch,
    minIntervalMs: 0,
    maxRequests: 2,
    allowedHosts: CDN_HOSTS,
    robots: deps.robots,
    sleep: deps.sleep,
  })
  const res = await polite.get(file.url)
  if (!res.ok) throw new Error(`release notes ${res.status} for ${file.url}`)
  const pages = await (deps.pdfToText ?? defaultPdfToText)(await readBody(res, MAX_PDF_BYTES, file.url))
  return parseReleaseNotes(pages, file)
}

export async function syncReleaseNotes(deps: ReleaseNotesDeps): Promise<SyncResult> {
  const runner = deps.runner ?? inlineRunner
  const startedAt = await runner.run('start', async () => new Date().toISOString())
  const result: SyncResult = { added: 0, updated: 0, skipped: 0, remaining: 0 }
  try {
    const plan = await runner.run('plan', () => planReleaseNotes(deps))
    result.remaining = plan.remaining
    const known = await runner.run('known', async () => [...(await deps.repo.knownExternalIds())])
    for (const [i, file] of plan.files.entries()) {
      if (i > 0) await runner.sleep(stepId('gap', file.url), deps.minIntervalMs ?? 5000)
      const docs = await runner.run(stepId('fetch', file.url), () => fetchReleaseNotes(file, { ...deps, robots: plan.robots }))
      for (const doc of docs) {
        const { changed } = await runner.run(stepId('upsert', doc.externalId), () => deps.upsert(doc))
        if (!changed) result.skipped++
        else if (known.includes(doc.externalId)) result.updated++
        else result.added++
      }
      // Marked only after every section is stored, so a failure re-fetches the whole file next time.
      await runner.run(stepId('done', file.url), async () => {
        const cursor = (await deps.repo.getCursor()) ?? { files: {} }
        await deps.repo.setCursor({ files: { ...cursor.files, [file.url]: file.lastModified ?? '' } })
      })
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
