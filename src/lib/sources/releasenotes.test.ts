import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import { explainRunError } from '@/lib/knowledge/overview'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { SourceRepo } from './common'
import {
  cleanPages,
  parseReleaseNotes,
  planReleaseNotes,
  releaseNotesUrl,
  respaceHebrew,
  syncReleaseNotes,
  type ReleaseNotesCursor,
  type ReleaseNotesFile,
} from './releasenotes'

const pages = (name: string) => readFileSync(path.join(__dirname, '__fixtures__', name), 'utf8').split('\n\f\n')
const file = (version: string, lang: 'E' | 'H', lastModified: string | null = 'Tue, 23 Jun 2026 07:34:32 GMT'): ReleaseNotesFile => ({
  url: releaseNotesUrl(version, lang),
  version,
  lang,
  lastModified,
})

describe('parseReleaseNotes (English, v25 layout)', () => {
  const docs = parseReleaseNotes(pages('release-notes-v25_1_E.pages.txt'), file('25.1', 'E'))

  test('one item per table-of-contents section, plus the overview', () => {
    expect(docs.map((d) => d.title)).toEqual([
      'Priority 25.1 release notes: Overview',
      'Priority 25.1 release notes: Priority Analytics',
      'Priority 25.1 release notes: User Experience',
      'Priority 25.1 release notes: Financials',
    ])
  })

  test('metadata', () => {
    expect(docs[1]).toMatchObject({
      sourceKey: 'release-notes',
      externalId: 'Release_Notes_v25_1_E.pdf#Priority Analytics',
      sourceUrl: 'https://cdn.priority-software.com/docs/Release_Notes_v25_1_E.pdf',
      language: 'en',
      docType: 'release_note',
      trustTier: 'official',
      priorityVersions: ['25.1'],
      publishedAt: '2026-06-23T00:00:00.000Z',
      updatedAt: '2026-06-23T07:34:32.000Z',
    })
  })

  test('body: heading, bullets as list items, no footers, text across a page break kept', () => {
    expect(docs[1].body).toMatch(/^# Priority Analytics\n/)
    expect(docs[1].body).toContain('- Privileges control for Priority Analytics')
    expect(docs[1].body).toContain('  - Data permissions are supported as well.')
    expect(docs.every((d) => !d.body.includes('www.priority-software.com'))).toBe(true)
    expect(docs[2].body).toContain('your most used search conditions are pre-filled')
    expect(docs[3].body).toContain('Prepare for Reconciliation now skips cancelled receipts')
  })

  test('the TOC listing itself does not leak into the overview', () => {
    expect(docs[0].body).toContain('New Email Composer Experience')
    expect(docs[0].body).not.toContain('Table of Contents')
  })
})

describe('parseReleaseNotes (Hebrew)', () => {
  const docs = parseReleaseNotes(pages('release-notes-v25_1_H.pages.txt'), file('25.1', 'H', null))

  test('Hebrew titles and language; spaces restored between Hebrew and Latin; bidi marks gone', () => {
    expect(docs.map((d) => d.title)).toEqual(['חידושי גרסה 25.1: סקירה כללית', 'חידושי גרסה 25.1: ממשק משתמש', 'חידושי גרסה 25.1: כספים'])
    expect(docs.every((d) => d.language === 'he')).toBe(true)
    expect(docs[0].body).toContain('רשימת חידושים לגרסה 25.1')
    expect(docs[0].body).not.toMatch(/[‪-‮]/)
    expect(docs[1].body).toContain('- חיפוש מתקדם עם המלצות מבוססות AI')
    // No Last-Modified: the footer date stands in.
    expect(docs[1].updatedAt).toBe('2026-11-10T00:00:00.000Z')
  })

  test('respaceHebrew', () => {
    expect(respaceHebrew('מודולAdvanced Analyticsחדש')).toBe('מודול Advanced Analytics חדש')
    expect(respaceHebrew('ב-Priority')).toBe('ב-Priority')
  })
})

test('older layout: "Contents", "Ver." footers and page numbers', () => {
  const docs = parseReleaseNotes(pages('release-notes-v23_0_E.pages.txt'), file('23.0', 'E'))
  expect(docs.map((d) => d.title.replace('Priority 23.0 release notes: ', ''))).toEqual(['Overview', 'User Interface', 'Sales'])
  expect(docs[0].publishedAt).toBe('2023-04-24T00:00:00.000Z')
  expect(docs.some((d) => /^\d+$/m.test(d.body))).toBe(false)
})

test('without a table of contents the whole file is one item', () => {
  const docs = parseReleaseNotes(['LB1234567 Jan. 1, 24| www.priority-software.com |\nSome notes\nMore notes'], file('24.0', 'E'))
  expect(docs).toHaveLength(1)
  expect(docs[0].body).toBe('# Overview\n\nSome notes\nMore notes')
  expect(cleanPages(['x']).published).toBeNull()
})

// ---------------- sync ----------------

function fakeCdn(existing: Record<string, string>, robots = 404) {
  const calls: { url: string; method: string }[] = []
  const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    calls.push({ url, method })
    if (url.endsWith('/robots.txt')) return new Response('', { status: robots })
    if (!(url in existing)) return new Response('', { status: 404 })
    return new Response(method === 'HEAD' ? null : 'PDF', { status: 200, headers: { 'last-modified': existing[url] } })
  }) as unknown as typeof fetch
  return { fetchFn, calls }
}

function fakeRepo(cursor: ReleaseNotesCursor | null = null, known: string[] = []) {
  const state = { cursor, runs: [] as Parameters<SourceRepo<ReleaseNotesCursor>['recordRun']>[0][] }
  const repo: SourceRepo<ReleaseNotesCursor> = {
    getCursor: async () => state.cursor,
    setCursor: async (c) => void (state.cursor = c),
    knownExternalIds: async () => new Set(known),
    recordRun: async (r) => void state.runs.push(r),
  }
  return { repo, state }
}

const noSleep = async () => {}

describe('planReleaseNotes', () => {
  test('probes versions upwards until two English files in a row are missing; newest first', async () => {
    const cdn = fakeCdn({
      [releaseNotesUrl('22.0', 'E')]: 'a',
      [releaseNotesUrl('22.1', 'E')]: 'b',
      [releaseNotesUrl('22.1', 'H')]: 'c',
      [releaseNotesUrl('23.0', 'E')]: 'd',
    })
    const { repo } = fakeRepo({ files: { [releaseNotesUrl('22.0', 'E')]: 'a' } })
    const plan = await planReleaseNotes({ upsert: vi.fn(), repo, fetch: cdn.fetchFn, sleep: noSleep })
    expect(plan.files.map((f) => `${f.version}${f.lang}`)).toEqual(['23.0E', '22.1E', '22.1H'])
    expect(plan.remaining).toBe(0)
    // 22.0 E/H, 22.1 E/H, 23.0 E/H, then 23.1 E and 24.0 E miss: stop.
    expect(cdn.calls.filter((c) => c.method === 'HEAD').map((c) => c.url.split('/').pop())).toEqual([
      'Release_Notes_v22_0_E.pdf',
      'Release_Notes_v22_0_H.pdf',
      'Release_Notes_v22_1_E.pdf',
      'Release_Notes_v22_1_H.pdf',
      'Release_Notes_v23_0_E.pdf',
      'Release_Notes_v23_0_H.pdf',
      'Release_Notes_v23_1_E.pdf',
      'Release_Notes_v24_0_E.pdf',
    ])
  })

  test('caps files per run and reports the rest', async () => {
    const cdn = fakeCdn({ [releaseNotesUrl('22.0', 'E')]: 'a', [releaseNotesUrl('22.0', 'H')]: 'b', [releaseNotesUrl('22.1', 'E')]: 'c' })
    const plan = await planReleaseNotes({ upsert: vi.fn(), repo: fakeRepo().repo, fetch: cdn.fetchFn, sleep: noSleep, maxFiles: 1 })
    expect(plan.files.map((f) => f.url)).toEqual([releaseNotesUrl('22.1', 'E')])
    expect(plan.remaining).toBe(2)
  })

  test('robots.txt that disallows the docs path means nothing is fetched', async () => {
    const cdn = fakeCdn({ [releaseNotesUrl('22.0', 'E')]: 'a' }, 200)
    const disallowAll = vi.fn(async (input: string | URL | Request, init?: RequestInit) =>
      String(input).endsWith('/robots.txt') ? new Response('User-agent: *\nDisallow: /docs/') : cdn.fetchFn(input, init),
    ) as unknown as typeof fetch
    const plan = await planReleaseNotes({ upsert: vi.fn(), repo: fakeRepo().repo, fetch: disallowAll, sleep: noSleep })
    expect(plan.files).toEqual([])
    expect(cdn.calls.filter((c) => c.method === 'HEAD')).toHaveLength(0)
  })
})

describe('syncReleaseNotes', () => {
  test('downloads changed PDFs, upserts every section, advances the cursor and records the run', async () => {
    const url = releaseNotesUrl('22.0', 'E')
    const cdn = fakeCdn({ [url]: 'Tue, 23 Jun 2026 07:34:32 GMT' })
    const { repo, state } = fakeRepo(null, ['Release_Notes_v22_0_E.pdf#Priority Analytics'])
    const saved: KnowledgeInput[] = []
    const res = await syncReleaseNotes({
      upsert: async (k) => (saved.push(k), { id: k.externalId, changed: !k.externalId.endsWith('#Overview') }),
      repo,
      fetch: cdn.fetchFn,
      sleep: noSleep,
      pdfToText: async () => pages('release-notes-v25_1_E.pages.txt'),
    })
    expect(saved).toHaveLength(4)
    expect(saved[0].priorityVersions).toEqual(['22.0'])
    expect(res).toEqual({ added: 2, updated: 1, skipped: 1, remaining: 0 })
    expect(state.cursor).toEqual({ files: { [url]: 'Tue, 23 Jun 2026 07:34:32 GMT' } })
    expect(state.runs).toMatchObject([{ added: 2, updated: 1, error: null }])
  })

  test('a failure records the error, leaves the file unmarked and rethrows', async () => {
    const cdn = fakeCdn({ [releaseNotesUrl('22.0', 'E')]: 'x' })
    const { repo, state } = fakeRepo()
    await expect(
      syncReleaseNotes({
        upsert: async () => {
          throw new Error('embed failed')
        },
        repo,
        fetch: cdn.fetchFn,
        sleep: noSleep,
        pdfToText: async () => pages('release-notes-v23_0_E.pages.txt'),
      }),
    ).rejects.toThrow('embed failed')
    expect(state.cursor).toBeNull()
    expect(state.runs[0].error).toBe('embed failed')
  })

  test('a PDF over the size cap is refused by its Content-Length and the run shows a too-big error', async () => {
    const url = releaseNotesUrl('22.0', 'E')
    const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).endsWith('/robots.txt')) return new Response('', { status: 404 })
      if (String(input) !== url) return new Response('', { status: 404 })
      const headers = { 'last-modified': 'x', 'content-length': String(25 * 1024 * 1024) }
      return new Response(init?.method === 'HEAD' ? null : 'PDF', { status: 200, headers })
    }) as unknown as typeof fetch
    const pdfToText = vi.fn(async () => [])
    const { repo, state } = fakeRepo()
    await expect(syncReleaseNotes({ upsert: vi.fn(), repo, fetch: fetchFn, sleep: noSleep, pdfToText })).rejects.toThrow(/truncated/)
    expect(pdfToText).not.toHaveBeenCalled()
    expect(explainRunError(state.runs[0].error!)).toBe('tooBig')
    expect(state.cursor).toBeNull()
  })

  test('runs each unit through the step runner with unique ids', async () => {
    const cdn = fakeCdn({ [releaseNotesUrl('22.0', 'E')]: 'x', [releaseNotesUrl('22.0', 'H')]: 'y' })
    const ids: string[] = []
    await syncReleaseNotes({
      upsert: async (k) => ({ id: k.externalId, changed: true }),
      repo: fakeRepo().repo,
      fetch: cdn.fetchFn,
      sleep: noSleep,
      pdfToText: async () => pages('release-notes-v23_0_E.pages.txt'),
      runner: { run: (id, fn) => (ids.push(id), fn()), sleep: async (id) => void ids.push(id) },
    })
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((i) => i.startsWith('fetch-'))).toHaveLength(2)
    expect(ids.filter((i) => i.startsWith('gap-'))).toHaveLength(1)
  })
})
