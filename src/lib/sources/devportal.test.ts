import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import {
  DEVPORTAL_DIRS,
  DEVPORTAL_REPO,
  parseDevPortalDoc,
  syncDevPortal,
  type DevPortalRepo,
} from './devportal'

const fixture = readFileSync(path.join(__dirname, '__fixtures__/send-mail.md'), 'utf8')

test('parses Send-Mail dev doc', () => {
  const k = parseDevPortalDoc('_sdk/Send-Mail.md', fixture)
  expect(k.sourceUrl).toBe('https://prioritysoftware.github.io/sdk/Send-Mail')
  expect(k.title.length).toBeGreaterThan(0)
  expect(k.body).toContain('MAILMSG')
  expect(k.body).not.toMatch(/^---/m)
  expect(k).toMatchObject({ docType: 'dev_doc', trustTier: 'official', language: 'en' })
})

describe('parseDevPortalDoc details', () => {
  const k = parseDevPortalDoc('_sdk/Send-Mail.md', fixture)

  test('title from front matter, metadata fields', () => {
    expect(k.title).toBe('Sending an Email from a Program')
    expect(k).toMatchObject({
      sourceKey: 'devportal',
      externalId: '_sdk/Send-Mail.md',
      interface: 'any',
      priorityVersions: [],
      category: null,
    })
  })

  test('keeps headings, drops Liquid tags, HTML tags and emphasis markers', () => {
    expect(k.body).toMatch(/^## Introduction$/m)
    expect(k.body).toMatch(/^### Syntax$/m)
    expect(k.body).not.toContain('{%')
    expect(k.body).not.toContain('<span')
    expect(k.body).not.toContain('***Priority***')
    expect(k.body).toContain('Priority groups')
    // links become their text
    expect(k.body).toContain('See also Form Triggers.')
  })

  test('keeps code verbatim (SQL comments survive) and unescapes markdown escapes', () => {
    expect(k.body).toContain('MAILMSG 5 TO USER :USER;  /* Subject and body both use message 5 */')
    expect(k.body).toContain('<!--| priority:priform |-->')
    expect(k.body).toContain('Service Call request number: <P1> was updated by Customer.')
    expect(k.body).not.toContain('```')
    expect(k.body).not.toMatch(/^>/m)
  })

  test('inline code with angle brackets survives; emphasis spanning lines is unwrapped', () => {
    expect(k.body).toContain('- <body_message_num> is the message number for the email body')
    expect(k.body).toContain('the Error/Warning\nMessage (cont.) sub-level form')
  })

  test('falls back to the first # heading, then the file name, for the title', () => {
    expect(parseDevPortalDoc('_api/X.md', '# Hello API\n\nBody').title).toBe('Hello API')
    expect(parseDevPortalDoc('_mcp/Some-Page.md', 'just text').title).toBe('Some-Page')
  })

  test('handles CRLF front matter', () => {
    const doc = parseDevPortalDoc('_restapi/Odata.md', '---\r\ntitle: "OData"\r\n---\r\n\r\nText')
    expect(doc.title).toBe('OData')
    expect(doc.body).toBe('Text')
    expect(doc.sourceUrl).toBe('https://prioritysoftware.github.io/restapi/Odata')
  })
})

// ---------------- syncDevPortal ----------------

type Call = { url: string; headers: Record<string, string> }

function fakeGitHub(opts: { sha: string; paths: string[]; files?: Record<string, string>; failRaw?: string; livePages?: string[] }) {
  const calls: Call[] = []
  const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> })
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200 })
    if (url === `https://api.github.com/repos/${DEVPORTAL_REPO}`) return json({ default_branch: 'master' })
    if (url === `https://api.github.com/repos/${DEVPORTAL_REPO}/commits/master`) return json({ sha: opts.sha })
    if (url === `https://api.github.com/repos/${DEVPORTAL_REPO}/git/trees/${opts.sha}?recursive=1`)
      return json({ truncated: false, tree: opts.paths.map((p) => ({ path: p, type: 'blob' })) })
    const rawPrefix = `https://raw.githubusercontent.com/${DEVPORTAL_REPO}/${opts.sha}/`
    if (url.startsWith(rawPrefix)) {
      const p = decodeURIComponent(url.slice(rawPrefix.length))
      if (p === opts.failRaw) return new Response('boom', { status: 500 })
      return new Response(opts.files?.[p] ?? `---\ntitle: ${p}\n---\n\nBody of ${p}`, { status: 200 })
    }
    if (opts.livePages?.includes(url)) return new Response('', { status: 200 })
    return new Response('not found', { status: 404 })
  })
  return { fetchFn: fetchFn as unknown as typeof fetch, calls }
}

function fakeRepo(initial: { sha?: string; known?: string[] } = {}) {
  const runs: Parameters<DevPortalRepo['recordRun']>[0][] = []
  let cursor: { sha: string } | null = initial.sha ? { sha: initial.sha } : null
  const repo: DevPortalRepo = {
    getCursor: async () => cursor,
    setCursor: async (c) => {
      cursor = c
    },
    knownExternalIds: async () => new Set(initial.known ?? []),
    recordRun: async (r) => {
      runs.push(r)
    },
  }
  return { repo, runs, cursor: () => cursor }
}

describe('syncDevPortal', () => {
  test('exports the repo and directory list', () => {
    expect(DEVPORTAL_REPO).toBe('PrioritySoftware/PrioritySoftware.github.io')
    expect(DEVPORTAL_DIRS).toEqual(['_sdk', '_restapi', '_api', '_mcp', '_troubleshooting', '_tutorial'])
  })

  test('returns early when HEAD sha equals the stored cursor', async () => {
    const gh = fakeGitHub({ sha: 'abc', paths: ['_sdk/A.md'] })
    const r = fakeRepo({ sha: 'abc' })
    const upsert = vi.fn()
    const res = await syncDevPortal({ upsert, repo: r.repo, fetch: gh.fetchFn })
    expect(res).toEqual({ added: 0, updated: 0, skipped: 0 })
    expect(upsert).not.toHaveBeenCalled()
    expect(gh.calls.some((c) => c.url.includes('/git/trees/'))).toBe(false)
    expect(r.runs).toHaveLength(0)
  })

  test('filters to dev portal dirs, upserts, counts, stores sha and records a run', async () => {
    const gh = fakeGitHub({
      sha: 'new',
      paths: [
        '_sdk/A.md',
        '_sdk/B.md',
        '_restapi/C.md',
        '_tutorial/D.md',
        '_posts/ignored.md',
        'README.md',
        '_sdk/image.png',
        'x_sdk/E.md',
      ],
    })
    const r = fakeRepo({ sha: 'old', known: ['_sdk/A.md', '_sdk/B.md'] })
    const upserted: KnowledgeInput[] = []
    const upsert = vi.fn(async (k: KnowledgeInput) => {
      upserted.push(k)
      // A unchanged, B changed, C and D new
      return { id: k.externalId, changed: k.externalId !== '_sdk/A.md' }
    })
    const res = await syncDevPortal({ upsert, repo: r.repo, fetch: gh.fetchFn, token: 'tkn' })
    expect(upserted.map((k) => k.externalId).sort()).toEqual(['_restapi/C.md', '_sdk/A.md', '_sdk/B.md', '_tutorial/D.md'])
    expect(res).toEqual({ added: 2, updated: 1, skipped: 1 })
    expect(r.cursor()).toEqual({ sha: 'new' })
    expect(r.runs).toHaveLength(1)
    expect(r.runs[0]).toMatchObject({ added: 2, updated: 1, error: null })
    expect(typeof r.runs[0].startedAt).toBe('string')
    expect(typeof r.runs[0].finishedAt).toBe('string')
    // token is sent to the GitHub API
    const apiCall = gh.calls.find((c) => c.url.startsWith('https://api.github.com/'))!
    expect(apiCall.headers.Authorization).toBe('Bearer tkn')
  })

  test('sends no Authorization header without a token', async () => {
    const gh = fakeGitHub({ sha: 'new', paths: ['_sdk/A.md'] })
    const r = fakeRepo()
    await syncDevPortal({ upsert: async () => ({ id: '1', changed: true }), repo: r.repo, fetch: gh.fetchFn, token: undefined })
    expect(gh.calls.every((c) => !('Authorization' in c.headers))).toBe(true)
  })

  test('on failure records the error, keeps the old cursor and rethrows', async () => {
    const gh = fakeGitHub({ sha: 'new', paths: ['_sdk/A.md', '_sdk/B.md'], failRaw: '_sdk/B.md' })
    const r = fakeRepo({ sha: 'old' })
    await expect(
      syncDevPortal({ upsert: async () => ({ id: '1', changed: true }), repo: r.repo, fetch: gh.fetchFn }),
    ).rejects.toThrow(/_sdk\/B\.md/)
    expect(r.cursor()).toEqual({ sha: 'old' })
    expect(r.runs).toHaveLength(1)
    expect(r.runs[0].error).toMatch(/_sdk\/B\.md/)
  })
})

test('uses the front-matter permalink for the source URL when present', () => {
  const raw = '---\ntitle: Introduction\npermalink: /restapi/\n---\n# Intro\nText.'
  expect(parseDevPortalDoc('_restapi/1.introduction.md', raw).sourceUrl).toBe('https://prioritysoftware.github.io/restapi/')
  const mcp = '---\ntitle: Release Notes\npermalink: /mcp/release-notes/\n---\nBody'
  expect(parseDevPortalDoc('_mcp/8.release-notes.md', mcp).sourceUrl).toBe('https://prioritysoftware.github.io/mcp/release-notes/')
})

test('links to the GitHub file when the page is not published on the site', async () => {
  const { fetchFn } = fakeGitHub({
    sha: 's1',
    paths: ['_sdk/Live.md', '_sdk/Draft.md'],
    livePages: ['https://prioritysoftware.github.io/sdk/Live'],
  })
  const saved: KnowledgeInput[] = []
  await syncDevPortal({ upsert: async (k) => (saved.push(k), { id: k.externalId, changed: true }), repo: fakeRepo().repo, fetch: fetchFn })
  const url = (p: string) => saved.find((k) => k.externalId === p)?.sourceUrl
  expect(url('_sdk/Live.md')).toBe('https://prioritysoftware.github.io/sdk/Live')
  expect(url('_sdk/Draft.md')).toBe(`https://github.com/${DEVPORTAL_REPO}/blob/master/_sdk/Draft.md`)
})
