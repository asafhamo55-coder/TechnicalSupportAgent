/**
 * Shared helpers for "community" sources: other people's public Priority ERP
 * questions and their answers (Stack Overflow, the @PrioritySoftware Telegram group).
 * Each thread becomes ONE knowledge item: the problem, the best answer(s), a link back.
 *
 * Research and decisions: docs/research/2026-12-17-community-sources.md
 */
import { scrub } from '@/lib/knowledge/scrub'
import type { KnowledgeInput } from '@/lib/knowledge/types'

/** Honest identity for every community request (spec §3: polite, legal ingestion). */
export const COMMUNITY_USER_AGENT = 'PrioritySupportAgent/0.1 (+personal support knowledge base)'

// ---------------------------------------------------------------- text

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
}

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m
    }
    return NAMED_ENTITIES[e.toLowerCase()] ?? m
  })
}

/**
 * Stack Exchange style HTML → plain text. Code blocks are kept verbatim between
 * ``` fences, inline code keeps its backticks, list items become "- ", block
 * quotes become "> ", links become their text, every other tag is dropped.
 */
export function htmlToText(html: string): string {
  const blocks: string[] = []
  const hold = (text: string) => `\n\u0000B${blocks.push(text) - 1}\u0000\n`
  let s = html.replace(/\r\n?/g, '\n')
  s = s.replace(/<pre[^>]*>\s*(?:<code[^>]*>)?([\s\S]*?)(?:<\/code>)?\s*<\/pre>/gi, (_, code: string) =>
    hold('```\n' + decodeEntities(code.replace(/<[^>]+>/g, '')).replace(/\n+$/, '') + '\n```'),
  )
  s = s
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, c: string) => '`' + c.replace(/<[^>]+>/g, '') + '`')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, q: string) =>
      '\n\n' +
      q
        .replace(/<br\s*\/?>|<\/p>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `> ${l}`)
        .join('\n') +
      '\n\n',
    )
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<h[1-6][^>]*>/gi, '\n\n')
    .replace(/<\/(p|div|h[1-6]|ul|ol|table|tr)>/gi, '\n')
    .replace(/<p[^>]*>/gi, '\n\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
  s = decodeEntities(s)
  s = s
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return s.replace(/\u0000B(\d+)\u0000/g, (_, i: string) => blocks[Number(i)])
}

/** 'he' when Hebrew letters are a real share of the letters, else 'en'. */
export function detectLanguage(text: string): 'he' | 'en' {
  const hebrew = (text.match(/[א-ת]/g) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length
  if (hebrew === 0) return 'en'
  return hebrew / (hebrew + latin) >= 0.3 ? 'he' : 'en'
}

/** Priority versions mentioned in the text ("version 20.1", "V. 22.0", "v21.1", "גרסה 23.0"), unique, in order. */
export function extractPriorityVersions(text: string): string[] {
  const out = new Set<string>()
  const re = /(?:\bversion|\bver\.?|\bv\.?|גרסה|גירסה|גרסת)\s*(\d{2}\.\d)(?![\d.])/gi
  for (const m of text.matchAll(re)) {
    const major = Number(m[1].split('.')[0])
    if (major >= 13 && major <= 40) out.add(m[1])
  }
  return [...out]
}

/**
 * Community text scrub (spec §10: community authors' names are never stored).
 * On top of the shared `scrub` (emails, phones, IPs): @handles, Telegram user
 * links, profile links, and a trailing "Thanks, <name>" sign-off line.
 * Free-text names inside sentences cannot be found reliably; adapters never
 * read author fields, so the only names left are ones people typed themselves.
 */
export function scrubCommunity(text: string): string {
  // Hebrew writes "call me at 052…" as "ל-052…"; the shared phone pattern refuses a number
  // glued to a hyphen, so detach it first.
  const detached = text.replace(/([א-ת])-(?=[+0]\d)/g, '$1 ')
  // Emails first (shared scrub), so the @mention pass below never sees an address.
  return (
    scrub(detached)
      // Stack Overflow profile links, personal GitHub profile links and Telegram user links
      .replace(/https?:\/\/(?:www\.)?stackoverflow\.com\/users\/\S+/gi, '[user]')
      .replace(/https?:\/\/(?:www\.)?github\.com\/(?!PrioritySoftware\b)[A-Za-z0-9-]+\/?(?=[\s)]|$)/gi, '[user]')
      .replace(/https?:\/\/t\.me\/(?!PrioritySoftware\b)[A-Za-z0-9_]{5,}\/?(?=[\s)]|$)/gi, '[user]')
      // @mentions
      .replace(/(^|[\s(,:;])@[A-Za-z0-9_]{2,32}\b/g, '$1@user')
      // trailing "Thanks,\n<name>" sign-off
      .replace(/\n(?:thanks|thank you|regards|best regards|cheers|תודה|תודה רבה|בברכה)[,!.]?[ \t]*\n[^\n]{1,40}\s*$/i, '\n')
      // a bare name as the last paragraph ("...didn't work either.\n\nSami")
      .replace(/\n\s*\n[ \t]*[A-Z][a-z]{1,20}(?: [A-Z][a-z]{1,20})?\.?\s*$/, '\n')
      .trim()
  )
}

const GREETING = /^(?:שלום|היי|הי|ערב טוב|בוקר טוב|hi|hello|hey)(?:\s+(?:לכולם|חברים|כולם|all|everyone|guys))?\s*[,!.:-]+\s*/i

/** Short, single-line title from free text (Telegram messages have no subject); a leading greeting is dropped. */
export function titleFrom(text: string, max = 100): string {
  const line = text
    .split('\n')
    .map((l) => l.trim())
    .map((l) => l.replace(GREETING, '').trim())
    .find((l) => l.length > 0 && !l.startsWith('```')) ?? ''
  if (line.length <= max) return line
  const cut = line.slice(0, max)
  const sp = cut.lastIndexOf(' ')
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trim()}…`
}

// ---------------------------------------------------------------- persistence

export type UpsertFn = (k: KnowledgeInput) => Promise<{ id: string; changed: boolean }>

/** What a community sync needs from storage (implemented over Supabase at wiring time). */
export interface CommunitySourceRepo {
  getCursor(): Promise<Record<string, unknown> | null>
  setCursor(cursor: Record<string, unknown>): Promise<void>
  /** external_ids already stored for this source, to tell "added" from "updated". */
  knownExternalIds(): Promise<Set<string>>
  recordRun(run: { startedAt: string; finishedAt: string; added: number; updated: number; error: string | null }): Promise<void>
}

export type CommunitySyncResult = { added: number; updated: number; skipped: number; noAnswer: number }

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
