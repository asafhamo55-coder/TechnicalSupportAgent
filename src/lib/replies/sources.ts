import type { Diagnosis } from '@/lib/ai/schemas'
import { isOfficialPriorityLink, linkHost } from '@/lib/ai/reply-links'
import type { RetrievedItem } from '@/lib/knowledge/types'
import type { ReplyLanguage } from './style'

/**
 * Where an answer comes from. Customers often ask "what is the source of this?", so the composer can
 * add a short "Sources:" block. Only official Priority material may go to a customer; everything else
 * (community posts, partner pages, AI-compiled guides, our own verified fixes) is listed for the
 * technician only, clearly labelled.
 */

/** Knowledge sources that are Priority's own published material, safe to quote to a customer. */
export const SHAREABLE_SOURCE_KEYS = ['devportal', 'release-notes', 'sop', 'priority-site', 'priority-youtube'] as const

/** Why a source may not go to the customer (or `official` when it may). */
export type SourceKind = 'official' | 'community' | 'partner' | 'ai_guide' | 'verified_fix' | 'playbook' | 'web_unofficial' | 'unknown'

export type AnswerSource = {
  /** Stable key for lists: the knowledge itemId or the URL. */
  key: string
  title: string
  url: string | null
  kind: SourceKind
  shareable: boolean
  /** "v23.1" or a date ("2026-03"), when known. */
  version: string | null
  /** For a verified fix: the case it came from. */
  caseId: string | null
  /** 1-based fix steps that cite it. */
  steps: number[]
}

/** The knowledge item fields this needs (a RetrievedItem, plus its source key and PDF page when loaded). */
export type SourceItem = Pick<RetrievedItem, 'itemId' | 'title' | 'sourceUrl' | 'trustTier' | 'docType' | 'updatedAt' | 'priorityVersions' | 'caseId'> & {
  sourceKey?: string | null
  page?: number | null
}

const PRIORITY_YOUTUBE = /^https:\/\/(?:www\.)?youtube\.com\/@PrioritySoftware(?:[/?#]|$)/i

/** A web link that is Priority's own: an official Priority host, or Priority's YouTube channel. */
export function isShareableUrl(url: string): boolean {
  return isOfficialPriorityLink(url) || PRIORITY_YOUTUBE.test(url)
}

function youtubeLink(url: string): boolean {
  const host = linkHost(url)
  return host === 'youtube.com' || host === 'youtu.be' || host === 'm.youtube.com'
}

/** How a knowledge item may be used. */
export function itemKind(item: SourceItem): SourceKind {
  const key = item.sourceKey ?? ''
  if (key === 'guides') return 'ai_guide'
  if (key === 'playbook' || item.docType === 'playbook') return 'playbook'
  if (item.docType === 'verified_fix' || item.docType === 'user_saved' || item.trustTier === 'verified') return 'verified_fix'
  if (item.trustTier === 'community' || item.docType === 'community' || key.startsWith('community')) return 'community'
  if (item.trustTier === 'vendor' || item.docType === 'vendor_doc') return 'partner'
  if (item.trustTier === 'official') return 'official'
  return 'unknown'
}

/** Official, from a Priority source, and with a link the customer can open on a Priority site. */
export function isShareableItem(item: SourceItem): boolean {
  if (itemKind(item) !== 'official' || !item.sourceUrl) return false
  // Older loads have no source key; then the trust tier and the link's host decide.
  if (item.sourceKey && !(SHAREABLE_SOURCE_KEYS as readonly string[]).includes(item.sourceKey)) return false
  if (item.sourceKey === 'priority-youtube') return youtubeLink(item.sourceUrl) && /^https:\/\//i.test(item.sourceUrl)
  return isOfficialPriorityLink(item.sourceUrl)
}

function itemUrl(item: SourceItem): string | null {
  if (!item.sourceUrl) return null
  // SOP PDFs open on the cited page when it is known.
  if (item.page && item.page > 0 && /\.pdf(?:$|[?#])/i.test(item.sourceUrl) && !/#page=/i.test(item.sourceUrl)) return `${item.sourceUrl.replace(/#.*$/, '')}#page=${item.page}`
  return item.sourceUrl
}

function itemVersion(item: SourceItem): string | null {
  if (item.priorityVersions[0]) return `v${item.priorityVersions[0]}`
  if (item.updatedAt && !Number.isNaN(Date.parse(item.updatedAt))) return item.updatedAt.slice(0, 10)
  return null
}

/**
 * Every source the diagnosis's fix relies on: knowledge items cited by the walkthrough steps, then the
 * web pages (cited by steps or listed in webSources). Duplicates are merged with the steps that cite them.
 */
export function answerSources(diagnosis: Diagnosis | null | undefined, items: SourceItem[]): AnswerSource[] {
  const explain = diagnosis?.explain
  if (!explain) return []
  const byKey = new Map<string, AnswerSource>()
  const add = (s: Omit<AnswerSource, 'steps'>, step?: number) => {
    const prev = byKey.get(s.key) ?? { ...s, steps: [] }
    if (step && !prev.steps.includes(step)) prev.steps.push(step)
    byKey.set(s.key, prev)
  }
  const fromItem = (item: SourceItem): Omit<AnswerSource, 'steps'> => {
    const kind = itemKind(item)
    return {
      key: item.itemId,
      title: item.title,
      url: itemUrl(item),
      kind,
      shareable: isShareableItem(item),
      version: itemVersion(item),
      caseId: kind === 'verified_fix' ? item.caseId : null,
    }
  }
  const fromUrl = (url: string): Omit<AnswerSource, 'steps'> => {
    const shareable = isShareableUrl(url)
    const title = explain.webSources.find((w) => w.url === url)?.title ?? linkHost(url)
    return { key: url, title, url, kind: shareable ? 'official' : 'web_unofficial', shareable, version: null, caseId: null }
  }
  explain.fixWalkthrough.forEach((step, i) => {
    for (const id of step.sourceIds) {
      const item = items.find((it) => it.itemId === id)
      if (item) add(fromItem(item), i + 1)
    }
    for (const url of step.sourceUrls) add(fromUrl(url), i + 1)
  })
  for (const w of explain.webSources) add(fromUrl(w.url))
  return [...byKey.values()]
}

/** 1-based fix steps that cite nothing that could be found: Claude's own reasoning. */
export function unsourcedSteps(diagnosis: Diagnosis | null | undefined, items: SourceItem[]): number[] {
  const walk = diagnosis?.explain?.fixWalkthrough ?? []
  return walk.flatMap((s, i) => (s.sourceUrls.length === 0 && !s.sourceIds.some((id) => items.some((it) => it.itemId === id)) ? [i + 1] : []))
}

const HEADING: Record<ReplyLanguage, string> = { he: 'מקורות:', en: 'Sources:' }

/** One customer-facing line: title — version/date — link. */
export function formatSourceLine(s: Pick<AnswerSource, 'title' | 'version' | 'url'>): string {
  return ['- ' + s.title.trim(), s.version, s.url].filter(Boolean).join(' — ')
}

/** The "Sources:" block for the customer: shareable sources only; empty when there are none. */
export function sourcesBlock(sources: AnswerSource[], lang: ReplyLanguage): string {
  const shareable = sources.filter((s) => s.shareable && s.url)
  if (shareable.length === 0) return ''
  return [HEADING[lang], ...shareable.map(formatSourceLine)].join('\n')
}

export function hasSourcesBlock(text: string): boolean {
  return /^(?:Sources|מקורות):/m.test(text)
}

const SIGN_OFF_LINE = /^(?:בברכה|תודה|בתודה|Best|Kind regards|Regards|Thanks|Thank you|Sincerely|Cheers)(?=[\s,!.]|$)/i
const OFFER_LINE = /happy to help|אשמח לעזור/i

/** Puts the block before the closing offer and sign-off (or at the end when there is none). */
export function insertSourcesBlock(text: string, block: string): string {
  if (!block) return text
  const paras = text.trimEnd().split(/\n{2,}/)
  let at = paras.findLastIndex((p) => SIGN_OFF_LINE.test(p.trim()))
  if (at === -1) return `${text.trimEnd()}\n\n${block}`
  if (at > 0 && OFFER_LINE.test(paras[at - 1])) at -= 1
  return [...paras.slice(0, at), block, ...paras.slice(at)].join('\n\n')
}
