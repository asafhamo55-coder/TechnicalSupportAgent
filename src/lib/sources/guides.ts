import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import { markdownToText } from './devportal'

/**
 * Beginner-level troubleshooting guides compiled by AI from public Priority sources.
 * Files live in `knowledge/guides/<area>.<lang>.md` and are loaded only by `scripts/seed-guides.ts`
 * (no runtime reads, so nothing needs to be traced into the Next.js bundle).
 */
export const GUIDES_SOURCE_KEY = 'guides'
export const GUIDES_DIR = path.join(process.cwd(), 'knowledge/guides')

const FILE_NAME = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(en|he)\.md$/
const INTERFACES = ['web', 'windows', 'cloud', 'any'] as const
type Interface = KnowledgeInput['interface']

export function isGuideFile(fileName: string): boolean {
  return FILE_NAME.test(fileName)
}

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

/**
 * Markdown links → "text (url)" so every citation URL survives into the stored body,
 * then the shared Markdown → text conversion (keeps `#` headings, drops emphasis).
 */
export function guideMarkdownToBody(md: string): string {
  const withUrls = md
    // <https://x> autolinks would otherwise be removed as HTML tags.
    .replace(/<(https?:\/\/[^\s<>]+)>/g, '$1')
    .replace(/(?<!!)\[([^\]]+)\]\((https?:\/\/[^\s)]+)(?:\s+"[^"]*")?\)/g, (_, text: string, url: string) => {
      const t = text.trim()
      return t === url ? url : `${t} (${url})`
    })
  return markdownToText(withUrls)
}

export function parseGuide(fileName: string, raw: string): KnowledgeInput {
  const name = FILE_NAME.exec(fileName)
  if (!name) throw new Error(`Guide file name must be <area>.<en|he>.md, got "${fileName}"`)
  const [, area, language] = name
  const { meta, content } = splitFrontMatter(raw.replace(/\r\n?/g, '\n'))
  const body = guideMarkdownToBody(content)
  const firstHeading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim()
  const iface = (INTERFACES as readonly string[]).includes(meta.interface) ? (meta.interface as Interface) : 'any'
  return {
    sourceKey: GUIDES_SOURCE_KEY,
    externalId: `${area}.${language}`,
    // A guide cites many pages; each citation URL is kept in the body.
    sourceUrl: null,
    title: meta.title || firstHeading || area,
    language: language as 'en' | 'he',
    docType: 'sop',
    // AI-compiled from public sources: ranks below official docs and verified fixes.
    trustTier: 'community',
    priorityVersions: [],
    interface: iface,
    category: meta.category || null,
    publishedAt: null,
    updatedAt: null,
    body,
  }
}

/** Reads every `<area>.<lang>.md` in `dir` (sorted), ignoring other files such as a README. */
export async function loadGuides(dir: string = GUIDES_DIR): Promise<KnowledgeInput[]> {
  const files = (await readdir(dir)).filter(isGuideFile).sort()
  return Promise.all(files.map(async (f) => parseGuide(f, await readFile(path.join(dir, f), 'utf8'))))
}
