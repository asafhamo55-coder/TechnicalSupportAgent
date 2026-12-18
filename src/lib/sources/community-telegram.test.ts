import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { CommunitySourceRepo } from './community-common'
import {
  TELEGRAM_SOURCE_KEY,
  fromGramMessage,
  groupThreads,
  isTelegramEnabled,
  syncTelegram,
  telegramConfigFromEnv,
  telegramThreadToKnowledge,
  type TelegramMessage,
  type TelegramReader,
} from './community-telegram'

const { messages } = JSON.parse(
  readFileSync(path.join(__dirname, '__fixtures__/community-telegram-messages.json'), 'utf8'),
) as { messages: TelegramMessage[] }

describe('config', () => {
  test('disabled unless api id, hash and session are all set', () => {
    expect(isTelegramEnabled({})).toBe(false)
    expect(telegramConfigFromEnv({ TELEGRAM_API_ID: '123', TELEGRAM_API_HASH: 'abc' })).toBeNull()
    expect(telegramConfigFromEnv({ TELEGRAM_API_ID: 'x', TELEGRAM_API_HASH: 'abc', TELEGRAM_SESSION: 's' })).toBeNull()
    expect(telegramConfigFromEnv({ TELEGRAM_API_ID: '123', TELEGRAM_API_HASH: 'abc', TELEGRAM_SESSION: 's' })).toEqual({
      apiId: 123,
      apiHash: 'abc',
      session: 's',
      chat: 'PrioritySoftware',
    })
  })
})

describe('groupThreads', () => {
  const threads = groupThreads(messages)
  const byRoot = (id: number) => threads.find((t) => t.rootId === id)!

  test('reply chains, asker follow-up, confirmation and an un-replied answer are grouped', () => {
    const mail = byRoot(1001)
    expect(mail.question.map((m) => m.id)).toEqual([1001, 1002])
    expect(mail.answers.map((m) => m.id)).toEqual([1003]) // "+1" is noise
    expect(mail.confirmed).toBe(true)

    const tts = byRoot(1007)
    expect(tts.answers.map((m) => m.id)).toEqual([1008])
    expect(tts.confirmed).toBe(false)
  })

  test('unanswered question stays a thread with no answers; orphan replies and empty messages are dropped', () => {
    expect(byRoot(1006).answers).toEqual([])
    expect(threads.map((t) => t.rootId).sort()).toEqual([1001, 1006, 1007])
  })

  test('a reply to an orphan reply is dropped too, instead of crashing', () => {
    const at = (id: number, replyToId: number | null): TelegramMessage => ({
      ...messages[0],
      id,
      replyToId,
      date: messages[0].date + id,
      text: 'עדיין לא עובד אצלנו, מישהו פתר את זה?',
    })
    // 2001 replies to a message older than the read window; 2002 replies to 2001.
    expect(() => groupThreads([at(2001, 1), at(2002, 2001)])).not.toThrow()
    expect(groupThreads([at(2001, 1), at(2002, 2001)])).toEqual([])
  })
})

describe('telegramThreadToKnowledge', () => {
  const threads = groupThreads(messages)
  const item = (id: number) => telegramThreadToKnowledge(threads.find((t) => t.rootId === id)!)

  test('Hebrew thread → one community item, scrubbed, with link and status', () => {
    const k = item(1001)!
    expect(k).toMatchObject({
      sourceKey: TELEGRAM_SOURCE_KEY,
      externalId: 'PrioritySoftware/1001',
      sourceUrl: 'https://t.me/PrioritySoftware/1001',
      language: 'he',
      docType: 'community',
      trustTier: 'community',
      priorityVersions: ['23.1'],
    })
    expect(k.title).toMatch(/^מישהו נתקל בשגיאה 535 5\.7\.3/) // greeting dropped
    expect(k.body).toContain('OAuth2')
    expect(k.body).toContain('The person who asked replied that this worked.')
    expect(k.body).not.toMatch(/052|1234567|moshe/)
    expect(k.body).toContain('[phone]')
    expect(k.publishedAt).toBe(new Date(1765000000 * 1000).toISOString())
    expect(k.updatedAt).toBe(new Date(1765003000 * 1000).toISOString())
  })

  test('English thread; email masked; unconfirmed label', () => {
    const k = item(1007)!
    expect(k.language).toBe('en')
    expect(k.body).toContain('[email]')
    expect(k.body).toContain('Not confirmed')
  })

  test('unanswered → null', () => {
    expect(item(1006)).toBeNull()
  })
})

describe('syncTelegram', () => {
  const repo = (cursor: Record<string, unknown> | null = null) => {
    const r = {
      getCursor: vi.fn(async () => cursor),
      setCursor: vi.fn(async () => {}),
      knownExternalIds: vi.fn(async () => new Set<string>()),
      recordRun: vi.fn(async () => {}),
    }
    return r satisfies CommunitySourceRepo
  }
  const config = { apiId: 1, apiHash: 'h', session: 's', chat: 'PrioritySoftware' }

  test('without credentials it does nothing (disabled)', async () => {
    const r = repo()
    const upsert = vi.fn()
    const res = await syncTelegram({ upsert, repo: r, config: null })
    expect(res.disabled).toBe(true)
    expect(upsert).not.toHaveBeenCalled()
    expect(r.recordRun).not.toHaveBeenCalled()
  })

  test('reads pages from the cursor, upserts answered threads, keeps a settle window', async () => {
    const calls: { minId: number; limit: number }[] = []
    const reader: TelegramReader = {
      fetchMessages: async ({ minId, limit }) => {
        calls.push({ minId, limit })
        return messages.filter((m) => m.id > minId).slice(0, limit)
      },
      close: vi.fn(async () => {}),
    }
    const upserted: KnowledgeInput[] = []
    const r = repo({ minId: 1000 })
    const res = await syncTelegram({
      upsert: async (k) => {
        upserted.push(k)
        return { id: k.externalId, changed: true }
      },
      repo: r,
      reader,
      config,
      batch: 4,
      sleep: async () => {},
      // "now" = 2 days after the last message
      now: () => (1765030100 + 2 * 86_400) * 1000,
      settleDays: 0.3,
    })
    expect(calls.map((c) => c.minId)).toEqual([1000, 1004, 1008])
    expect(upserted.map((k) => k.externalId)).toEqual(['PrioritySoftware/1001', 'PrioritySoftware/1007'])
    expect(res).toMatchObject({ added: 2, updated: 0, noAnswer: 1, messages: 10 })
    // settle window of 0.3 days before "now" contains nothing → cursor moves to the newest id
    expect(r.setCursor).toHaveBeenCalledWith({ minId: 1010 })
    expect(reader.close).not.toHaveBeenCalled() // injected readers are owned by the caller
  })
})

describe('fromGramMessage (groups with Topics)', () => {
  const base = { id: 8010, date: 1765000000, message: 'שאלה', senderId: { toString: () => 'u1' } }

  test('a plain message inside a topic is not a reply; it belongs to the topic', () => {
    const m = fromGramMessage({ ...base, replyTo: { forumTopic: true, replyToMsgId: 2488 } })
    expect(m.replyToId).toBeNull()
    expect(m.topicId).toBe(2488)
  })

  test('a real reply inside a topic keeps its reply target and topic', () => {
    const m = fromGramMessage({ ...base, replyTo: { forumTopic: true, replyToMsgId: 8006, replyToTopId: 2488 } })
    expect(m.replyToId).toBe(8006)
    expect(m.topicId).toBe(2488)
  })

  test('outside topics, replies work as before', () => {
    expect(fromGramMessage({ ...base, replyTo: { replyToMsgId: 17 } })).toMatchObject({ replyToId: 17, topicId: null })
    expect(fromGramMessage({ ...base })).toMatchObject({ replyToId: null, topicId: null })
  })

  test('topic messages group into threads instead of being dropped as orphan replies', () => {
    const q = fromGramMessage({ ...base, id: 9001, message: 'Why does the TTS service stop every night after the backup?', senderId: { toString: () => 'a' }, replyTo: { forumTopic: true, replyToMsgId: 2488 } })
    const a = fromGramMessage({ ...base, id: 9002, date: base.date + 120, message: 'The backup restarts SQL Server; add a delayed restart of the TTS service after it.', senderId: { toString: () => 'b' }, replyTo: { forumTopic: true, replyToMsgId: 9001, replyToTopId: 2488 } })
    const threads = groupThreads([q, a])
    expect(threads).toHaveLength(1)
    expect(threads[0].answers.map((m) => m.id)).toEqual([9002])
  })
})
