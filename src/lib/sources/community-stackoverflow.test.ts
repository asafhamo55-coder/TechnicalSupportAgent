import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import { explainRunError } from '@/lib/knowledge/overview'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { CommunitySourceRepo } from './community-common'
import {
  STACKOVERFLOW_SOURCE_KEY,
  selectAnswers,
  stackOverflowThreadToKnowledge,
  syncStackOverflow,
  type SeAnswer,
  type SeQuestion,
} from './community-stackoverflow'

// Real API responses (2026-12-17) for questions 77926195, 72191261, 61431864, with author fields removed.
const load = <T>(f: string) => JSON.parse(readFileSync(path.join(__dirname, '__fixtures__', f), 'utf8')) as { items: T[] }
const questions = load<SeQuestion>('community-stackoverflow-questions.json').items
const answers = load<SeAnswer>('community-stackoverflow-answers.json').items
const q = (id: number) => questions.find((x) => x.question_id === id)!
const a = (id: number) => answers.filter((x) => x.question_id === id)

describe('stackOverflowThreadToKnowledge', () => {
  test('accepted answer thread → one community item with link, dates and licence', () => {
    const k = stackOverflowThreadToKnowledge(q(72191261), a(72191261))!
    expect(k).toMatchObject({
      sourceKey: STACKOVERFLOW_SOURCE_KEY,
      externalId: '72191261',
      sourceUrl: 'https://stackoverflow.com/questions/72191261',
      title: 'accessing Priority form via REST API returns 404 form not ready',
      language: 'en',
      docType: 'community',
      trustTier: 'community',
      category: 'api',
    })
    expect(k.publishedAt).toBe(new Date(q(72191261).creation_date * 1000).toISOString())
    expect(k.body).toMatch(/^## Problem\n/)
    expect(k.body).toContain('## Accepted answer')
    expect(k.body).toContain('Prepare Form')
    expect(k.body).toContain('`DOCUMENTS_p`')
    expect(k.body).toContain('CC BY-SA 4.0')
    // the asker signed the question with their first name
    expect(k.body).not.toMatch(/\bSami\b/)
    expect(k.body).not.toMatch(/<\/?(p|code|pre|div)\b/)
  })

  test('accepted answer first, then other non-negative answers; versions picked up', () => {
    const k = stackOverflowThreadToKnowledge(q(61431864), a(61431864))!
    expect(k.title).toBe('Does Priority support webhooks?')
    const first = k.body.indexOf('## Accepted answer')
    const other = k.body.indexOf('## Answer (score')
    expect(first).toBeGreaterThan(0)
    expect(other).toBeGreaterThan(first)
    expect(k.body).toContain('Since version 20.1 Priority supports webhooks')
    expect(k.priorityVersions).toEqual(expect.arrayContaining(['20.0', '20.1']))
  })

  test('question without an accepted answer still uses the best answer; entities decoded', () => {
    const k = stackOverflowThreadToKnowledge(q(77926195), a(77926195))!
    expect(k.title).toBe("Priority WebSDK Can't connect to server")
    expect(k.body).toContain('## Answer (score 1)')
    expect(k.body).toContain('tabulaini')
  })

  test('no answers → skipped', () => {
    expect(stackOverflowThreadToKnowledge(q(77926195), [])).toBeNull()
  })

  test('author names never appear (fixtures have no owner fields; mentions are masked)', () => {
    const withMention: SeAnswer = { ...a(77926195)[0], body: '<p>@JohnDoe try this, mail john@doe.com</p>' }
    const k = stackOverflowThreadToKnowledge(q(77926195), [withMention])!
    expect(k.body).not.toMatch(/JohnDoe|john@doe/)
  })
})

test('selectAnswers drops negative answers and keeps at most 3', () => {
  const mk = (id: number, score: number, accepted = false): SeAnswer => ({
    answer_id: id,
    question_id: 1,
    is_accepted: accepted,
    score,
    body: '',
    creation_date: id,
  })
  const picked = selectAnswers([mk(1, 5), mk(2, -1), mk(3, 0, true), mk(4, 2), mk(5, 1)])
  expect(picked.map((x) => x.answer_id)).toEqual([3, 1, 4])
})

describe('syncStackOverflow', () => {
  const repo = (cursor: Record<string, unknown> | null = null) => {
    const r = {
      getCursor: vi.fn(async () => cursor),
      setCursor: vi.fn(async () => {}),
      knownExternalIds: vi.fn(async () => new Set(['61431864'])),
      recordRun: vi.fn(async () => {}),
    }
    return r satisfies CommunitySourceRepo
  }
  const unanswered: SeQuestion = { ...q(77926195), question_id: 1, answer_count: 0, title: 'unanswered' }
  const fakeFetch = (urls: string[]) =>
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url)
      urls.push(u)
      expect((init?.headers as Record<string, string>)['User-Agent']).toMatch(/^PrioritySupportAgent\/0\.1/)
      const items = u.includes('/answers') ? answers : [...questions, unanswered]
      return new Response(JSON.stringify({ items, has_more: false, quota_remaining: 290, backoff: u.includes('/answers') ? 3 : undefined }))
    }) as unknown as typeof fetch

  test('fetches tagged questions then answers, upserts one item per answered thread, honours backoff', async () => {
    const urls: string[] = []
    const upserted: KnowledgeInput[] = []
    const r = repo()
    const sleep = vi.fn(async () => {})
    const res = await syncStackOverflow({
      upsert: async (k) => {
        upserted.push(k)
        return { id: k.externalId, changed: true }
      },
      repo: r,
      fetch: fakeFetch(urls),
      key: undefined,
      sleep,
    })
    expect(urls[0]).toContain('/questions?')
    expect(urls[0]).toContain('tagged=priority-web-sdk')
    expect(urls[0]).not.toContain('min=')
    expect(urls[1]).toMatch(/\/questions\/[\d;%3B]+\/answers\?/)
    expect(upserted.map((k) => k.externalId).sort()).toEqual(['61431864', '72191261', '77926195'])
    expect(res).toEqual({ added: 2, updated: 1, skipped: 0, noAnswer: 1 })
    expect(sleep).toHaveBeenCalledWith(3000)
    expect(r.setCursor).toHaveBeenCalledWith({ lastActivity: Math.max(...questions.map((x) => x.last_activity_date)) })
    expect(r.recordRun).toHaveBeenCalledWith(expect.objectContaining({ added: 2, updated: 1, error: null }))
  })

  test('later runs ask only for questions active since the cursor', async () => {
    const urls: string[] = []
    await syncStackOverflow({
      upsert: async (k) => ({ id: k.externalId, changed: false }),
      repo: repo({ lastActivity: 1700000000 }),
      fetch: fakeFetch(urls),
      key: undefined,
      sleep: async () => {},
    })
    expect(urls[0]).toContain('min=1700000001')
  })

  test('API error is recorded and rethrown', async () => {
    const r = repo()
    const f = vi.fn(async () => new Response(JSON.stringify({ error_message: 'throttle violation' }), { status: 400 })) as unknown as typeof fetch
    await expect(syncStackOverflow({ upsert: vi.fn(), repo: r, fetch: f, key: undefined, sleep: async () => {} })).rejects.toThrow(
      /throttle violation/,
    )
    expect(r.recordRun).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('throttle') }))
  })

  test('requests carry a timeout; a timed-out request is recorded as a network problem', async () => {
    const r = repo()
    const f = vi.fn(async (_: string | URL | Request, init?: RequestInit) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal)
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    }) as unknown as typeof fetch
    await expect(syncStackOverflow({ upsert: vi.fn(), repo: r, fetch: f, key: 'k', sleep: async () => {} })).rejects.toThrow(/network timeout/)
    const error = (r.recordRun.mock.calls[0] as unknown as [{ error: string }])[0].error
    expect(explainRunError(error)).toBe('network')
    expect(error).not.toContain('key=')
  })
})
