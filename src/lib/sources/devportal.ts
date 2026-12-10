import type { KnowledgeInput } from '@/lib/knowledge/types'

export const DEVPORTAL_REPO = 'PrioritySoftware/PrioritySoftware.github.io'
export const DEVPORTAL_DIRS = ['_sdk', '_restapi', '_api', '_mcp', '_troubleshooting', '_tutorial']
export const DEVPORTAL_SOURCE_KEY = 'devportal'
const SITE = 'https://prioritysoftware.github.io/'

// ---------------------------------------------------------------- parsing

function splitFrontMatter(raw: string): { meta: Record<string, string>; content: string } {
  const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(raw)
  if (!m) return { meta: {}, content: raw }
  const meta: Record<string, string> = {}
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line)
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^(['"])(.*)\1$/, '$2')
  }
  return { meta, content: raw.slice(m[0].length) }
}

/** Inline Markdown → plain text for prose lines (never applied inside code blocks). */
function inlineToText(line: string): string {
  // Pull inline code spans out first so their content is never treated as HTML/emphasis.
  const spans: string[] = []
  const protectedLine = line.replace(/`([^`]*)`/g, (_, code: string) => `\u0000${spans.push(code) - 1}\u0000`)
  const text = proseToText(protectedLine)
  return text.replace(/\u0000(\d+)\u0000/g, (_, i: string) => spans[Number(i)])
}

function proseToText(line: string): string {
  return (
    line
      // images ![alt](src) → alt ; links [text](url) → text
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, (_, t: string) => t.trim())
      // real HTML tags (escaped \< ones are kept as literal text below)
      .replace(/(?<!\\)<\/?[A-Za-z][^<>]*>/g, '')
      // ***x*** / **x** / *x*
      .replace(/\*{1,3}([^*\n]+?)\*{1,3}/g, '$1')
      // emphasis that opens or closes on another line: "*Error/Warning" … "(cont.)*"
      .replace(/(^|\s)\*{1,3}(?=[^\s*])/g, '$1')
      .replace(/(?<=[^\s*\\])\*{1,3}(?=\s|$|[.,;:!?)])/g, '')
      // hard line break backslash at end of line
      .replace(/\\$/, '')
      // markdown escapes \< \- \| \" ...
      .replace(/\\([\\`*_{}[\]()#+\-.!<>|"'])/g, '$1')
      // "text ." left behind by "[Form Triggers](Form-Triggers )."
      .replace(/[ \t]+$/g, '')
  )
}

/** Markdown → plain text, keeping `#` headings (the chunker splits on them) and code verbatim. */
export function markdownToText(md: string): string {
  const out: string[] = []
  let inFence = false
  for (const rawLine of md.split('\n')) {
    // blockquote prefix: "> text", ">", "> > text"
    const line = rawLine.replace(/^(\s*>\s?)+/, '')
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) {
      out.push(line)
      continue
    }
    // Liquid/Jekyll template tags
    const noLiquid = line.replace(/\{%-?[\s\S]*?-?%\}/g, '')
    if (noLiquid.trim() === '' && line.trim() !== '') continue
    const heading = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/.exec(noLiquid)
    if (heading) {
      out.push(`${heading[1]} ${inlineToText(heading[2])}`)
      continue
    }
    out.push(inlineToText(noLiquid.replace(/^\s*[-*+]\s+/, '- ')))
  }
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function basenameNoExt(p: string): string {
  return (p.split('/').pop() ?? p).replace(/\.md$/i, '')
}

export function parseDevPortalDoc(path: string, raw: string): KnowledgeInput {
  const { meta, content } = splitFrontMatter(raw.replace(/\r\n?/g, '\n'))
  const body = markdownToText(content)
  const firstHeading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim()
  const dir = path.split('/')[0].replace(/^_/, '')
  const base = basenameNoExt(path)
  return {
    sourceKey: DEVPORTAL_SOURCE_KEY,
    externalId: path,
    // Jekyll serves a page at its front-matter permalink when set (files are often named "1.introduction.md").
    sourceUrl: meta.permalink ? `${SITE}${meta.permalink.replace(/^\//, '')}` : `${SITE}${dir}/${base}`,
    title: meta.title || firstHeading || base,
    language: 'en',
    docType: 'dev_doc',
    trustTier: 'official',
    priorityVersions: [],
    interface: 'any',
    category: null,
    publishedAt: null,
    updatedAt: null,
    body,
  }
}

// ---------------------------------------------------------------- sync

export type UpsertFn = (k: KnowledgeInput) => Promise<{ id: string; changed: boolean }>

/** Persistence the sync needs; implemented over Supabase in `src/inngest/functions.ts`. */
export interface DevPortalRepo {
  getCursor(): Promise<{ sha?: string } | null>
  setCursor(cursor: { sha: string }): Promise<void>
  /** external_ids already stored for this source, to tell "added" from "updated". */
  knownExternalIds(): Promise<Set<string>>
  recordRun(run: { startedAt: string; finishedAt: string; added: number; updated: number; error: string | null }): Promise<void>
}

export type SyncDeps = {
  upsert: UpsertFn
  repo: DevPortalRepo
  fetch?: typeof fetch
  token?: string
  concurrency?: number
}

export type SyncResult = { added: number; updated: number; skipped: number }

export function isDevPortalDoc(path: string): boolean {
  const [dir, ...rest] = path.split('/')
  return rest.length > 0 && DEVPORTAL_DIRS.includes(dir) && /\.md$/i.test(path)
}

export async function syncDevPortal(deps: SyncDeps): Promise<SyncResult> {
  const f = deps.fetch ?? fetch
  const token = 'token' in deps ? deps.token : process.env.GITHUB_TOKEN
  const concurrency = deps.concurrency ?? 8
  const api = `https://api.github.com/repos/${DEVPORTAL_REPO}`

  const getJson = async <T>(url: string): Promise<T> => {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'priority-support-agent',
    }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await f(url, { headers })
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${url}`)
    return (await res.json()) as T
  }

  // The repo's default branch is `master`; resolve it instead of hard-coding.
  const { default_branch } = await getJson<{ default_branch: string }>(api)
  const { sha } = await getJson<{ sha: string }>(`${api}/commits/${default_branch}`)
  const cursor = await deps.repo.getCursor()
  if (cursor?.sha === sha) return { added: 0, updated: 0, skipped: 0 }

  const startedAt = new Date().toISOString()
  const result: SyncResult = { added: 0, updated: 0, skipped: 0 }
  try {
    const tree = await getJson<{ truncated: boolean; tree: { path: string; type: string }[] }>(
      `${api}/git/trees/${sha}?recursive=1`,
    )
    if (tree.truncated) throw new Error('GitHub tree listing truncated')
    const paths = tree.tree.filter((t) => t.type === 'blob' && isDevPortalDoc(t.path)).map((t) => t.path)
    const known = await deps.repo.knownExternalIds()

    const syncOne = async (path: string) => {
      const url = `https://raw.githubusercontent.com/${DEVPORTAL_REPO}/${sha}/${path.split('/').map(encodeURIComponent).join('/')}`
      const res = await f(url, { headers: { 'User-Agent': 'priority-support-agent' } })
      if (!res.ok) throw new Error(`raw ${res.status} for ${path}`)
      const doc = parseDevPortalDoc(path, await res.text())
      // Some files are never published (no front matter, drafts): link to the file on GitHub instead.
      const live = doc.sourceUrl ? await f(doc.sourceUrl, { method: 'HEAD' }).then((r) => r.ok, () => false) : false
      if (!live) doc.sourceUrl = `https://github.com/${DEVPORTAL_REPO}/blob/${default_branch}/${path}`
      const { changed } = await deps.upsert(doc)
      if (!changed) result.skipped++
      else if (known.has(path)) result.updated++
      else result.added++
    }
    for (let i = 0; i < paths.length; i += concurrency) {
      await Promise.all(paths.slice(i, i + concurrency).map(syncOne))
    }

    await deps.repo.setCursor({ sha })
    await deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: null })
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: message })
    throw err
  }
}
