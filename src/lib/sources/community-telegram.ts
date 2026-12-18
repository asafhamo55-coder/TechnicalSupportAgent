/**
 * Telegram group "Priority – פריוריטי חוכמת ההמונים" (@PrioritySoftware, public, ~660 members,
 * Hebrew) → community knowledge. Spec §5 source #2 / §9.
 *
 * DISABLED until TELEGRAM_API_ID, TELEGRAM_API_HASH and TELEGRAM_SESSION are all set.
 * Reading needs the official MTProto *user* API through Asaf's own account (a group,
 * unlike a channel, has no public web preview). This module never logs in: the
 * session string is produced once, interactively, by Asaf on the worker (steps in
 * docs/research/2026-12-17-community-sources.md). Read only: it never posts.
 *
 * Layout:
 *  - `TelegramReader` is the only thing that talks to Telegram. `createGramJsReader`
 *    implements it with GramJS (npm `telegram`), loaded lazily so the app builds
 *    without that package; tests inject a fake reader.
 *  - `groupThreads` turns a message stream into question threads (reply chains plus
 *    short time windows), `telegramThreadToKnowledge` turns one thread into one item.
 *  - Sender ids are used in memory to group messages only; they are never stored.
 */
import type { KnowledgeInput } from '@/lib/knowledge/types'
import {
  type CommunitySourceRepo,
  type CommunitySyncResult,
  type UpsertFn,
  detectLanguage,
  extractPriorityVersions,
  scrubCommunity,
  sleep as realSleep,
  titleFrom,
} from './community-common'

export const TELEGRAM_SOURCE_KEY = 'community-telegram'
export const TELEGRAM_SOURCE_NAME = 'Telegram @PrioritySoftware'
export const TELEGRAM_DEFAULT_CHAT = 'PrioritySoftware'

// ---------------------------------------------------------------- config

export type TelegramConfig = { apiId: number; apiHash: string; session: string; chat: string }

/** null (= adapter disabled) unless all three credentials are present. */
export function telegramConfigFromEnv(env: Record<string, string | undefined> = process.env): TelegramConfig | null {
  const apiId = Number(env.TELEGRAM_API_ID)
  const apiHash = env.TELEGRAM_API_HASH?.trim()
  const session = env.TELEGRAM_SESSION?.trim()
  if (!Number.isInteger(apiId) || apiId <= 0 || !apiHash || !session) return null
  return { apiId, apiHash, session, chat: env.TELEGRAM_CHAT?.trim() || TELEGRAM_DEFAULT_CHAT }
}

export function isTelegramEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return telegramConfigFromEnv(env) !== null
}

// ---------------------------------------------------------------- reader

export type TelegramMessage = {
  id: number
  /** unix seconds */
  date: number
  text: string
  /** Opaque, only for grouping; never stored. */
  senderId: string | null
  replyToId: number | null
  /** Forum topic the message belongs to (groups with Topics turned on); null outside topics. */
  topicId?: number | null
}

export interface TelegramReader {
  /** Messages with id > minId, oldest first, at most `limit`. */
  fetchMessages(opts: { chat: string; minId: number; limit: number }): Promise<TelegramMessage[]>
  close(): Promise<void>
}

// Kept as a variable so neither TypeScript nor the bundler needs the optional package.
const GRAMJS = 'telegram'
const GRAMJS_SESSIONS = 'telegram/sessions'

type GramMessage = {
  id: number
  date: number
  message?: string
  senderId?: { toString(): string } | null
  replyTo?: { replyToMsgId?: number; replyToTopId?: number; forumTopic?: boolean } | null
}

/**
 * In a group with Topics, every message in a topic carries replyTo = the topic's opening message
 * (forumTopic, no replyToTopId). That is not a reply: only a message with replyToTopId set (or a
 * reply outside topics) answers a specific message.
 */
export function fromGramMessage(m: GramMessage): TelegramMessage {
  const r = m.replyTo
  const inTopic = Boolean(r?.forumTopic)
  return {
    id: m.id,
    date: m.date,
    text: m.message ?? '',
    senderId: m.senderId ? m.senderId.toString() : null,
    replyToId: inTopic && !r?.replyToTopId ? null : (r?.replyToMsgId ?? null),
    topicId: inTopic ? (r?.replyToTopId ?? r?.replyToMsgId ?? null) : null,
  }
}

/**
 * GramJS (MTProto) reader over an existing, already-authorised session string.
 * Requires `pnpm add telegram` on the machine that runs it (the always-on worker, spec §9).
 * Never starts an interactive login: an unauthorised session is an error.
 */
export async function createGramJsReader(config: TelegramConfig): Promise<TelegramReader> {
  let mod: { TelegramClient: new (...args: unknown[]) => unknown }
  let sessions: { StringSession: new (s: string) => unknown }
  try {
    mod = await import(/* webpackIgnore: true */ GRAMJS)
    sessions = await import(/* webpackIgnore: true */ GRAMJS_SESSIONS)
  } catch {
    throw new Error('Telegram reader needs the GramJS package: run `pnpm add telegram` where the reader runs')
  }
  const client = new mod.TelegramClient(new sessions.StringSession(config.session), config.apiId, config.apiHash, {
    connectionRetries: 3,
    // GramJS sleeps through FLOOD_WAIT up to this many seconds instead of failing.
    floodSleepThreshold: 120,
  }) as {
    connect(): Promise<void>
    checkAuthorization(): Promise<boolean>
    getMessages(chat: string, params: Record<string, unknown>): Promise<GramMessage[]>
    disconnect(): Promise<void>
  }
  await client.connect()
  if (!(await client.checkAuthorization())) {
    await client.disconnect()
    throw new Error('TELEGRAM_SESSION is not authorised; create it once with the login steps in docs/research/2026-12-17-community-sources.md')
  }
  return {
    async fetchMessages({ chat, minId, limit }) {
      const msgs = await client.getMessages(chat, { minId, limit, reverse: true })
      return msgs.map(fromGramMessage)
    },
    close: () => client.disconnect(),
  }
}

// ---------------------------------------------------------------- threads

export type TelegramThread = {
  rootId: number
  question: TelegramMessage[]
  answers: TelegramMessage[]
  /** The asker replied with thanks / "it worked". */
  confirmed: boolean
  lastDate: number
}

const CONFIRM = /(תודה|עבד|עובד|הסתדר|נפתר|פתר|thanks|thank you|worked|works now|solved|fixed)/i
const QUESTION = /\?|(^|\s)(איך|למה|מישהו|האם|מה\s|יש\s+דרך|how\b|why\b|anyone\b|is there\b)/i
/** Answers shorter than this (non-space chars) are noise: "+1", "גם אצלי". */
const MIN_ANSWER_CHARS = 12

const meaningful = (t: string) => t.replace(/\s+/g, '').length

/**
 * Groups a message stream into question threads.
 * - A reply belongs to the thread of the message it replies to (transitively).
 * - A non-reply message from the asker within `followUpSec` of their last message
 *   extends the question; from someone else, within `answerSec` of the most recent
 *   question-like root and not itself a question, it is taken as an answer.
 * - The asker's own replies extend the question, or mark it confirmed when they say it worked.
 */
export function groupThreads(
  messages: TelegramMessage[],
  opts: { followUpSec?: number; answerSec?: number } = {},
): TelegramThread[] {
  const followUpSec = opts.followUpSec ?? 600
  const answerSec = opts.answerSec ?? 1800
  const sorted = [...messages].filter((m) => m.text.trim()).sort((a, b) => a.id - b.id)
  const threads = new Map<number, TelegramThread & { asker: string | null; askerLast: number }>()
  const rootOf = new Map<number, number>()
  let lastRoot: number | null = null

  const addTo = (rootId: number, m: TelegramMessage) => {
    const t = threads.get(rootId)!
    rootOf.set(m.id, rootId)
    t.lastDate = Math.max(t.lastDate, m.date)
    if (m.senderId !== null && m.senderId === t.asker) {
      if (CONFIRM.test(m.text) && meaningful(m.text) < 80) t.confirmed = true
      else t.question.push(m)
      t.askerLast = m.date
    } else if (meaningful(m.text) >= MIN_ANSWER_CHARS) {
      t.answers.push(m)
    }
  }

  for (const m of sorted) {
    const replyRoot = m.replyToId !== null ? rootOf.get(m.replyToId) : undefined
    if (replyRoot === -1) {
      // Reply within a conversation we could not place: it cannot be placed either.
      rootOf.set(m.id, -1)
      continue
    }
    if (replyRoot !== undefined) {
      addTo(replyRoot, m)
      continue
    }
    if (m.replyToId !== null) {
      // Reply to a message we never saw (older than the read window): cannot place it.
      rootOf.set(m.id, -1)
      continue
    }
    const recent = lastRoot !== null ? threads.get(lastRoot) : undefined
    if (recent && m.senderId !== null && m.senderId === recent.asker && m.date - recent.askerLast <= followUpSec) {
      addTo(recent.rootId, m)
      continue
    }
    if (
      recent &&
      m.senderId !== recent.asker &&
      m.date - recent.lastDate <= answerSec &&
      QUESTION.test(recent.question[0].text) &&
      !QUESTION.test(m.text)
    ) {
      addTo(recent.rootId, m)
      continue
    }
    threads.set(m.id, { rootId: m.id, question: [m], answers: [], confirmed: false, lastDate: m.date, asker: m.senderId, askerLast: m.date })
    rootOf.set(m.id, m.id)
    lastRoot = m.id
  }

  return [...threads.values()].map((t) => ({
    rootId: t.rootId,
    question: t.question,
    answers: t.answers,
    confirmed: t.confirmed,
    lastDate: t.lastDate,
  }))
}

const iso = (unix: number) => new Date(unix * 1000).toISOString()

/** One thread → one knowledge item, or null when nobody answered. */
export function telegramThreadToKnowledge(thread: TelegramThread, chat = TELEGRAM_DEFAULT_CHAT): KnowledgeInput | null {
  if (thread.answers.length === 0) return null
  const question = scrubCommunity(thread.question.map((m) => m.text.trim()).join('\n\n'))
  const answers = thread.answers.map((m) => scrubCommunity(m.text.trim())).filter((a) => meaningful(a) >= MIN_ANSWER_CHARS)
  if (answers.length === 0 || !question) return null
  const link = `https://t.me/${chat}/${thread.rootId}`
  const body = [
    `## Problem\n\n${question}`,
    ...answers.map((a, i) => `## Answer ${i + 1}\n\n${a}`),
    `## Status\n\n${
      thread.confirmed
        ? 'The person who asked replied that this worked.'
        : 'Not confirmed by the person who asked. Community answer, unverified.'
    }`,
    `## Source\n\nTelegram group @${chat}, thread ${link}`,
  ].join('\n\n')
  return {
    sourceKey: TELEGRAM_SOURCE_KEY,
    externalId: `${chat}/${thread.rootId}`,
    sourceUrl: link,
    title: titleFrom(question),
    language: detectLanguage(`${question}\n${answers.join('\n')}`),
    docType: 'community',
    trustTier: 'community',
    priorityVersions: extractPriorityVersions(body),
    interface: 'any',
    category: null,
    publishedAt: iso(thread.question[0].date),
    updatedAt: iso(thread.lastDate),
    body,
  }
}

// ---------------------------------------------------------------- sync

export type TelegramSyncDeps = {
  upsert: UpsertFn
  repo: CommunitySourceRepo
  /** Injected in tests; otherwise built from env with GramJS. */
  reader?: TelegramReader
  config?: TelegramConfig | null
  /** Messages per request (Telegram caps getHistory at 100). */
  batch?: number
  /** Stop after this many requests in one run (the backfill continues next run). */
  maxRequests?: number
  /** Re-read this many days each run so late replies still reach their thread. */
  settleDays?: number
  pauseMs?: number
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export type TelegramSyncResult = CommunitySyncResult & { disabled?: true; messages: number }

export async function syncTelegram(deps: TelegramSyncDeps): Promise<TelegramSyncResult> {
  const config = 'config' in deps ? deps.config : telegramConfigFromEnv()
  if (!config) return { added: 0, updated: 0, skipped: 0, noAnswer: 0, messages: 0, disabled: true }

  const batch = Math.min(deps.batch ?? 100, 100)
  const maxRequests = deps.maxRequests ?? 50
  const settleSec = (deps.settleDays ?? 7) * 86_400
  const pauseMs = deps.pauseMs ?? 2000
  const sleep = deps.sleep ?? realSleep
  const now = Math.floor((deps.now ?? Date.now)() / 1000)
  const reader = deps.reader ?? (await createGramJsReader(config))

  const cursor = (await deps.repo.getCursor()) as { minId?: number } | null
  const startedAt = new Date().toISOString()
  const result: TelegramSyncResult = { added: 0, updated: 0, skipped: 0, noAnswer: 0, messages: 0 }

  try {
    const messages: TelegramMessage[] = []
    let minId = cursor?.minId ?? 0
    let reachedEnd = false
    for (let i = 0; i < maxRequests; i++) {
      if (i > 0) await sleep(pauseMs)
      const page = await reader.fetchMessages({ chat: config.chat, minId, limit: batch })
      messages.push(...page)
      if (page.length < batch) {
        reachedEnd = true
        break
      }
      minId = Math.max(...page.map((m) => m.id))
    }
    result.messages = messages.length

    const known = await deps.repo.knownExternalIds()
    // Topics interleave in time; group each topic on its own so questions from different topics don't merge.
    const byTopic = new Map<number | null, TelegramMessage[]>()
    for (const m of messages) byTopic.set(m.topicId ?? null, [...(byTopic.get(m.topicId ?? null) ?? []), m])
    for (const thread of [...byTopic.values()].flatMap((group) => groupThreads(group))) {
      const item = telegramThreadToKnowledge(thread, config.chat)
      if (!item) {
        result.noAnswer++
        continue
      }
      const { changed } = await deps.upsert(item)
      if (!changed) result.skipped++
      else if (known.has(item.externalId)) result.updated++
      else result.added++
    }

    // Next run re-reads the last `settleDays` (from now, or from where a partial backfill
    // stopped) so replies that arrive later still join their question.
    if (messages.length > 0) {
      const prev = cursor?.minId ?? 0
      const maxId = Math.max(...messages.map((m) => m.id))
      const ref = reachedEnd ? now : Math.max(...messages.map((m) => m.date))
      const open = messages.filter((m) => m.date >= ref - settleSec).map((m) => m.id)
      let next = open.length ? Math.min(...open) - 1 : maxId
      // A partial backfill must always move forward, even inside a very busy week.
      if (!reachedEnd && next <= prev) next = Math.max(prev + 1, maxId - batch)
      await deps.repo.setCursor({ minId: Math.max(next, prev) })
    }
    await deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: null })
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: message })
    throw err
  } finally {
    if (!deps.reader) await reader.close().catch(() => undefined)
  }
}
