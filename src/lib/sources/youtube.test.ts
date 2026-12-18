import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { SourceRepo } from './common'
import {
  YOUTUBE_FEED_URL,
  YOUTUBE_VIDEOS,
  mergeVideos,
  parseChapters,
  parseYouTubeFeed,
  syncYouTube,
  videoToKnowledge,
  type YouTubeCursor,
} from './youtube'

const feedXml = readFileSync(path.join(__dirname, '__fixtures__', 'youtube-feed.xml'), 'utf8')

describe('parseYouTubeFeed', () => {
  test('reads id, title, published date and description of every entry', () => {
    const v = parseYouTubeFeed(feedXml)
    expect(v).toHaveLength(2)
    expect(v[0]).toMatchObject({ id: 'AAAAAAAAAAA', title: 'How to print a sales invoice again & send it by mail', publishedAt: '2026-11-30T08:00:00+00:00' })
    expect(v[0].description).toContain('0:25 Print / Send Document')
    expect(v[1].title).toBe('מדריך וידאו: עדכון שיעור המע"מ בפריוריטי')
  })
})

describe('parseChapters', () => {
  test('timestamped lines starting at 0:00', () => {
    expect(parseChapters('Intro text\n0:00 Open the screen\n0:25 - Print\n1:02:03 Mail')).toEqual([
      { start: '0:00', title: 'Open the screen' },
      { start: '0:25', title: 'Print' },
      { start: '1:02:03', title: 'Mail' },
    ])
    expect(parseChapters('0:25 only one')).toEqual([])
    expect(parseChapters('- הזנת אחוז המע"מ (למשל 18%)')).toEqual([])
  })
})

describe('videoToKnowledge', () => {
  test('official vendor_doc with description, chapters, thumbnail marker and the link; hashtags and tracking links dropped', () => {
    const [v] = parseYouTubeFeed(feedXml)
    const k = videoToKnowledge({ ...v, duration: '1:40' })
    expect(k).toMatchObject({
      sourceKey: 'priority-youtube',
      externalId: 'youtube:AAAAAAAAAAA',
      sourceUrl: 'https://www.youtube.com/watch?v=AAAAAAAAAAA',
      language: 'en',
      docType: 'vendor_doc',
      trustTier: 'official',
      publishedAt: '2026-11-30T08:00:00.000Z',
    })
    expect(k.body).toMatch(/^# How to print a sales invoice again & send it by mail\n\nOfficial Priority Software video on YouTube \(1:40\)/)
    expect(k.body).toContain('Step by step: reprint a final invoice')
    expect(k.body).toContain('[image: Video thumbnail — https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg]')
    expect(k.body).toContain('Watch: https://www.youtube.com/watch?v=AAAAAAAAAAA')
    expect(k.body).not.toContain('#PriorityERP')
    expect(k.body).not.toContain('hubs.ly')
  })

  test('Hebrew videos get a Hebrew intro; versions in the title are picked up', () => {
    const k = videoToKnowledge(YOUTUBE_VIDEOS.find((v) => v.id === 'lcYHsiI3eYQ')!)
    expect(k.language).toBe('he')
    expect(k.body).toContain('סרטון הדרכה רשמי של Priority Software')
    expect(k.priorityVersions).toEqual(['25.1'])
  })

  test('the hand-collected list has unique ids and real how-to titles', () => {
    expect(new Set(YOUTUBE_VIDEOS.map((v) => v.id)).size).toBe(YOUTUBE_VIDEOS.length)
    expect(YOUTUBE_VIDEOS.length).toBeGreaterThanOrEqual(30)
    for (const v of YOUTUBE_VIDEOS) expect(v.id, v.title).toMatch(/^[\w-]{11}$/)
  })
})

describe('mergeVideos', () => {
  test('feed adds new videos but never overwrites the curated description', () => {
    const merged = mergeVideos(YOUTUBE_VIDEOS, parseYouTubeFeed(feedXml))
    expect(merged).toHaveLength(YOUTUBE_VIDEOS.length + 1)
    expect(merged.find((v) => v.id === 'gbrsoEeQ7Y0')!.description).toContain('מסך הגדרות מע"מ')
  })
})

describe('syncYouTube', () => {
  function setup(robots: string) {
    const calls: string[] = []
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      calls.push(url)
      if (url === 'https://www.youtube.com/robots.txt') return new Response(robots, { status: 200 })
      if (url === YOUTUBE_FEED_URL) return new Response(feedXml, { status: 200 })
      return new Response('', { status: 404 })
    }) as unknown as typeof fetch
    const state: { cursor: YouTubeCursor | null; runs: unknown[] } = { cursor: null, runs: [] }
    const repo: SourceRepo<YouTubeCursor> = {
      getCursor: async () => state.cursor,
      setCursor: async (c) => void (state.cursor = c),
      knownExternalIds: async () => new Set(['youtube:3-4qB_0fyzM']),
      recordRun: async (r) => void state.runs.push(r),
    }
    const saved: KnowledgeInput[] = []
    const deps = {
      upsert: async (k: KnowledgeInput) => (saved.push(k), { id: k.externalId, changed: k.externalId !== 'youtube:lLaRU7orvms' }),
      repo,
      fetch: fetchFn,
      sleep: async () => {},
    }
    return { calls, state, saved, deps }
  }

  test("YouTube's real robots.txt disallows the feed: only robots.txt is read and the hand-collected list is stored", async () => {
    const { calls, state, saved, deps } = setup('User-agent: *\nDisallow: /api/\nDisallow: /feeds/videos.xml\nDisallow: /timedtext_video\n')
    const res = await syncYouTube(deps)
    expect(calls).toEqual(['https://www.youtube.com/robots.txt'])
    expect(saved).toHaveLength(YOUTUBE_VIDEOS.length)
    expect(res).toEqual({ added: YOUTUBE_VIDEOS.length - 2, updated: 1, skipped: 1, remaining: 0 })
    expect(state.cursor).toEqual({ feed: 'disallowed', videos: YOUTUBE_VIDEOS.length })
    expect(state.runs).toMatchObject([{ error: null }])
  })

  test('if robots.txt ever allows the feed, it is read once and merged', async () => {
    const { calls, state, saved, deps } = setup('User-agent: *\nDisallow: /api/\n')
    await syncYouTube(deps)
    expect(calls).toEqual(['https://www.youtube.com/robots.txt', YOUTUBE_FEED_URL])
    expect(saved.map((k) => k.externalId)).toContain('youtube:AAAAAAAAAAA')
    expect(state.cursor?.feed).toBe('allowed')
  })
})
