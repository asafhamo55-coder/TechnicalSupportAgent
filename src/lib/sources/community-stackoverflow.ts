/**
 * Stack Overflow → community knowledge. Public questions tagged `priority-web-sdk`
 * (Priority's Web SDK / REST-OData API), read through the official Stack Exchange
 * API v2.3. Content is CC BY-SA; each item keeps a link back and the licence line.
 * One answered question = one knowledge item; unanswered questions are skipped.
 *
 * API terms: https://stackapps.com/help/api-authentication — no key needed
 * (300 requests/day per IP; an optional STACKEXCHANGE_KEY raises it to 10,000).
 * We honour the `backoff` field and pause between requests.
 */
import type { KnowledgeInput } from '@/lib/knowledge/types'
import {
  COMMUNITY_USER_AGENT,
  type CommunitySourceRepo,
  type CommunitySyncResult,
  type UpsertFn,
  decodeEntities,
  detectLanguage,
  extractPriorityVersions,
  htmlToText,
  scrubCommunity,
  sleep as realSleep,
} from './community-common'
import { FETCH_TIMEOUT_MS, MAX_HTML_BYTES, asTimeout, readText } from './polite'

export const STACKOVERFLOW_SOURCE_KEY = 'community-stackoverflow'
export const STACKOVERFLOW_SOURCE_NAME = 'Stack Overflow (priority-web-sdk)'
/** The only Priority-specific tag on Stack Overflow (36 questions as of 2026-12-17). */
export const STACKOVERFLOW_TAGS = ['priority-web-sdk']
const API = 'https://api.stackexchange.com/2.3'
const SITE = 'stackoverflow'
/** At most this many answers per thread: the accepted one plus the best others. */
const MAX_ANSWERS = 3

export type SeQuestion = {
  question_id: number
  title: string
  body: string
  link: string
  tags: string[]
  score: number
  answer_count: number
  accepted_answer_id?: number
  creation_date: number
  last_activity_date: number
  content_license?: string
}

export type SeAnswer = {
  answer_id: number
  question_id: number
  is_accepted: boolean
  score: number
  body: string
  creation_date: number
  content_license?: string
}

type SePage<T> = { items: T[]; has_more: boolean; backoff?: number; quota_remaining?: number; error_message?: string }

const iso = (unix: number) => new Date(unix * 1000).toISOString()

/** An unparseable body reads as an empty page, as before; size and timeout errors still throw. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}

/**
 * Accepted answer first, then the highest-scored non-negative others (newer wins a tie:
 * later answers often correct older ones, e.g. "since version 20.1 webhooks exist").
 */
export function selectAnswers(answers: SeAnswer[], acceptedId?: number): SeAnswer[] {
  const accepted = answers.find((a) => a.is_accepted || a.answer_id === acceptedId)
  const others = answers
    .filter((a) => a !== accepted && a.score >= 0)
    .sort((a, b) => b.score - a.score || b.creation_date - a.creation_date)
  return (accepted ? [accepted, ...others] : others).slice(0, MAX_ANSWERS)
}

/** One question thread → one knowledge item, or null when it has no usable answer. */
export function stackOverflowThreadToKnowledge(q: SeQuestion, answers: SeAnswer[]): KnowledgeInput | null {
  const picked = selectAnswers(answers, q.accepted_answer_id)
  if (picked.length === 0) return null

  const title = scrubCommunity(decodeEntities(q.title))
  const question = scrubCommunity(htmlToText(q.body))
  const sections = [`## Problem\n\n${question}`]
  for (const a of picked) {
    const label = a.is_accepted || a.answer_id === q.accepted_answer_id ? 'Accepted answer' : `Answer (score ${a.score})`
    sections.push(`## ${label}\n\n${scrubCommunity(htmlToText(a.body))}`)
  }
  const licence = q.content_license ?? picked[0].content_license ?? 'CC BY-SA'
  sections.push(
    `## Source\n\nStack Overflow question ${q.link} (${licence}). Community answer, unverified: check it against the official documentation.`,
  )
  const body = sections.join('\n\n')
  const lastAnswer = Math.max(...picked.map((a) => a.creation_date))

  return {
    sourceKey: STACKOVERFLOW_SOURCE_KEY,
    externalId: String(q.question_id),
    sourceUrl: `https://stackoverflow.com/questions/${q.question_id}`,
    title,
    language: detectLanguage(`${title}\n${question}`),
    docType: 'community',
    trustTier: 'community',
    priorityVersions: extractPriorityVersions(body),
    interface: 'any',
    category: 'api',
    publishedAt: iso(q.creation_date),
    updatedAt: iso(Math.max(q.last_activity_date, lastAnswer)),
    body,
  }
}

// ---------------------------------------------------------------- sync

export type StackOverflowSyncDeps = {
  upsert: UpsertFn
  repo: CommunitySourceRepo
  fetch?: typeof fetch
  /** Optional Stack Apps key (not a secret, raises the daily quota). */
  key?: string
  tags?: string[]
  /** Pause between API calls; default 1 s. */
  pauseMs?: number
  sleep?: (ms: number) => Promise<void>
}

export async function syncStackOverflow(deps: StackOverflowSyncDeps): Promise<CommunitySyncResult> {
  const f = deps.fetch ?? fetch
  const key = 'key' in deps ? deps.key : process.env.STACKEXCHANGE_KEY || undefined
  const sleep = deps.sleep ?? realSleep
  const pauseMs = deps.pauseMs ?? 1000
  const tags = deps.tags ?? STACKOVERFLOW_TAGS

  let calls = 0
  const getPage = async <T>(path: string, params: Record<string, string>): Promise<SePage<T>> => {
    if (calls++ > 0) await sleep(pauseMs)
    const qs = new URLSearchParams({ site: SITE, filter: 'withbody', pagesize: '100', ...params })
    if (key) qs.set('key', key)
    // Error messages name the endpoint without the query (it may carry the key).
    const endpoint = `${API}${path}`
    const res = await f(`${endpoint}?${qs}`, {
      headers: { 'User-Agent': COMMUNITY_USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    }).catch((e: unknown) => {
      throw asTimeout(e, endpoint)
    })
    const text = await readText(res, MAX_HTML_BYTES, endpoint)
    const json = parseJson(text) as SePage<T>
    if (!res.ok) throw new Error(`Stack Exchange ${res.status}: ${json.error_message ?? 'request failed'}`)
    // The API asks clients to wait `backoff` seconds before the next call to the same method.
    if (json.backoff) await sleep(json.backoff * 1000)
    if (json.quota_remaining !== undefined && json.quota_remaining < 5) throw new Error('Stack Exchange daily quota nearly used up')
    return json
  }

  const cursor = (await deps.repo.getCursor()) as { lastActivity?: number } | null
  const since = cursor?.lastActivity
  const startedAt = new Date().toISOString()
  const result: CommunitySyncResult = { added: 0, updated: 0, skipped: 0, noAnswer: 0 }

  try {
    // 1. Questions per tag, newest activity first; on later runs only those active since the cursor.
    const questions = new Map<number, SeQuestion>()
    for (const tag of tags) {
      for (let page = 1; ; page++) {
        const params: Record<string, string> = { tagged: tag, sort: 'activity', order: 'desc', page: String(page) }
        if (since) params.min = String(since + 1)
        const res = await getPage<SeQuestion>('/questions', params)
        for (const q of res.items) questions.set(q.question_id, q)
        if (!res.has_more) break
      }
    }

    // 2. Answers for the answered ones, up to 100 ids per call.
    const answered = [...questions.values()].filter((q) => q.answer_count > 0)
    result.noAnswer = questions.size - answered.length
    const answersByQ = new Map<number, SeAnswer[]>()
    for (let i = 0; i < answered.length; i += 100) {
      const ids = answered.slice(i, i + 100).map((q) => q.question_id).join(';')
      for (let page = 1; ; page++) {
        const res = await getPage<SeAnswer>(`/questions/${ids}/answers`, { sort: 'votes', order: 'desc', page: String(page) })
        for (const a of res.items) answersByQ.set(a.question_id, [...(answersByQ.get(a.question_id) ?? []), a])
        if (!res.has_more) break
      }
    }

    // 3. One knowledge item per thread. Upserts run one at a time (free embedding tier pacing).
    const known = await deps.repo.knownExternalIds()
    for (const q of answered) {
      const item = stackOverflowThreadToKnowledge(q, answersByQ.get(q.question_id) ?? [])
      if (!item) {
        result.noAnswer++
        continue
      }
      const { changed } = await deps.upsert(item)
      if (!changed) result.skipped++
      else if (known.has(item.externalId)) result.updated++
      else result.added++
    }

    const lastActivity = Math.max(since ?? 0, ...[...questions.values()].map((q) => q.last_activity_date))
    if (lastActivity > 0) await deps.repo.setCursor({ lastActivity })
    await deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: null })
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: message })
    throw err
  }
}
