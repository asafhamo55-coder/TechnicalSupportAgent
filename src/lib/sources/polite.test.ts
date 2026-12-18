import { describe, expect, test, vi } from 'vitest'
import { explainRunError } from '@/lib/knowledge/overview'
import {
  BlockedError,
  BudgetExceededError,
  DisallowedError,
  FetchTimeoutError,
  TooLargeError,
  USER_AGENT,
  createPoliteFetcher,
  parseRobots,
  patternMatches,
  readBody,
  readText,
  robotsAllows,
} from './polite'

const GURU_LIKE = `
User-agent: GPTBot
User-agent: ClaudeBot
Content-Signal: search=yes,ai-input=yes
Allow: /
Disallow: /wp-json/

User-agent: *
Allow: /
Disallow: /wp-json/
Disallow: /?s=
Disallow: /*preview=
Allow: /wp-content/uploads/
Disallow: /private$
`

describe('robots.txt', () => {
  const rules = parseRobots(GURU_LIKE)

  test('the * group applies to us; Disallow wins over the shorter Allow: /', () => {
    expect(robotsAllows(rules, 'https://x.co.il/רשימות-מאשרים/')).toBe(true)
    expect(robotsAllows(rules, 'https://x.co.il/wp-json/wp/v2/posts')).toBe(false)
    expect(robotsAllows(rules, 'https://x.co.il/?s=bpm')).toBe(false)
  })

  test('wildcards and $ anchors', () => {
    expect(robotsAllows(rules, 'https://x.co.il/a/?preview=true')).toBe(false)
    expect(robotsAllows(rules, 'https://x.co.il/private')).toBe(false)
    expect(robotsAllows(rules, 'https://x.co.il/private/page')).toBe(true)
  })

  test('a group naming our agent replaces *', () => {
    const r = parseRobots('User-agent: *\nDisallow:\n\nUser-agent: PrioritySupportAgent\nDisallow: /')
    expect(robotsAllows(r, 'https://x.com/anything')).toBe(false)
    expect(robotsAllows(r, 'https://x.com/anything', 'OtherBot')).toBe(true)
  })

  test('empty file or empty Disallow allows everything; percent-encoded paths match decoded rules', () => {
    expect(robotsAllows(parseRobots(''), 'https://x.com/a')).toBe(true)
    const r = parseRobots('User-agent: *\nDisallow: /מאמרים/')
    expect(robotsAllows(r, 'https://x.co.il/%D7%9E%D7%90%D7%9E%D7%A8%D7%99%D7%9D/')).toBe(false)
  })

  test('patternMatches: prefix, *, $ and regex characters taken literally', () => {
    expect(patternMatches('/a', '/abc')).toBe(true)
    expect(patternMatches('/a$', '/abc')).toBe(false)
    expect(patternMatches('/a$', '/a')).toBe(true)
    expect(patternMatches('/*.pdf$', '/docs/x.pdf')).toBe(true)
    expect(patternMatches('/*.pdf$', '/docs/x.pdf?y')).toBe(false)
    expect(patternMatches('/*.pdf', '/docs/x.pdf?y')).toBe(true)
    expect(patternMatches('/a*b*c$', '/axxbyyc')).toBe(true)
    expect(patternMatches('/a*b*c$', '/axxbyycd')).toBe(false)
    expect(patternMatches('/ab*b$', '/ab')).toBe(false) // the end part may not overlap the start part
    expect(patternMatches('/abc*$', '/abc')).toBe(true)
    expect(patternMatches('*', '/anything')).toBe(true)
    expect(patternMatches('/x.y', '/xzy')).toBe(false)
    expect(patternMatches('/(a|b)+', '/(a|b)+/z')).toBe(true)
  })

  test('a hostile wildcard pattern is matched in linear time', () => {
    const pattern = `/${'*a'.repeat(2000)}$`
    const path = `/${'a'.repeat(50_000)}b`
    const t0 = performance.now()
    expect(robotsAllows(parseRobots(`User-agent: *\nDisallow: ${pattern}`), `https://x.com${path}`)).toBe(true)
    expect(performance.now() - t0).toBeLessThan(1000)
  })
})

describe('size caps', () => {
  const stream = (chunks: number, size: number) => {
    let pulled = 0
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (pulled >= chunks) return c.close()
        pulled++
        c.enqueue(new Uint8Array(size))
      },
    })
    return { body, pulled: () => pulled }
  }

  test('reads a body under the cap', async () => {
    expect(await readText(new Response('héllo'), 100, 'https://a.com/p')).toBe('héllo')
    expect((await readBody(new Response(stream(3, 10).body), 30, 'https://a.com/p')).byteLength).toBe(30)
  })

  test('refuses a declared Content-Length over the cap without reading', async () => {
    const s = stream(100, 10)
    const res = new Response(s.body, { headers: { 'content-length': '1000' } })
    await expect(readBody(res, 500, 'https://a.com/big')).rejects.toBeInstanceOf(TooLargeError)
    expect(s.pulled()).toBeLessThanOrEqual(1)
  })

  test('stops reading a stream once it passes the cap; the error reads as too big', async () => {
    const s = stream(1000, 100)
    const err = await readBody(new Response(s.body), 1000, 'https://a.com/big').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(TooLargeError)
    expect(s.pulled()).toBeLessThan(20)
    expect(explainRunError((err as Error).message)).toBe('tooBig')
  })
})

describe('createPoliteFetcher', () => {
  function setup(routes: Record<string, number | string>, opts: { maxRequests?: number; minIntervalMs?: number } = {}) {
    const calls: { url: string; method: string; ua: string }[] = []
    const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, method: init?.method ?? 'GET', ua: (init?.headers as Record<string, string>)['User-Agent'] })
      const r = routes[url] ?? 404
      return typeof r === 'number' ? new Response('', { status: r }) : new Response(r, { status: 200 })
    }) as unknown as typeof fetch
    let clock = 0
    const sleeps: number[] = []
    const fetcher = createPoliteFetcher({
      fetch: fetchFn,
      minIntervalMs: opts.minIntervalMs ?? 4000,
      maxRequests: opts.maxRequests ?? 10,
      now: () => clock,
      sleep: async (ms) => {
        sleeps.push(ms)
        clock += ms
      },
    })
    return { fetcher, calls, sleeps }
  }

  test('sends the honest User-Agent, reads robots.txt once and spaces requests', async () => {
    const { fetcher, calls, sleeps } = setup({ 'https://a.com/robots.txt': 'User-agent: *\nDisallow: /secret', 'https://a.com/x': 'X', 'https://a.com/y': 'Y' })
    expect(await (await fetcher.get('https://a.com/x')).text()).toBe('X')
    await fetcher.get('https://a.com/y')
    expect(calls.map((c) => c.url)).toEqual(['https://a.com/robots.txt', 'https://a.com/x', 'https://a.com/y'])
    expect(calls.every((c) => c.ua === USER_AGENT)).toBe(true)
    expect(sleeps).toEqual([4000, 4000])
    expect(fetcher.remaining()).toBe(7)
    expect(fetcher.robotsCache()['https://a.com']).toContain('Disallow: /secret')
  })

  test('refuses disallowed URLs without requesting them', async () => {
    const { fetcher, calls } = setup({ 'https://a.com/robots.txt': 'User-agent: *\nDisallow: /secret' })
    await expect(fetcher.get('https://a.com/secret/page')).rejects.toBeInstanceOf(DisallowedError)
    expect(calls).toHaveLength(1)
  })

  test('a missing robots.txt allows all; a failing one allows nothing', async () => {
    const ok = setup({ 'https://a.com/p': 'P' })
    expect((await ok.fetcher.get('https://a.com/p')).ok).toBe(true)
    const broken = setup({ 'https://a.com/robots.txt': 500 })
    expect(await broken.fetcher.allowed('https://a.com/p')).toBe(false)
  })

  test('stops on block signals and when the budget is used up', async () => {
    const blocked = setup({ 'https://a.com/p': 429 })
    await expect(blocked.fetcher.get('https://a.com/p')).rejects.toBeInstanceOf(BlockedError)
    const small = setup({ 'https://a.com/p': 'P' }, { maxRequests: 2 })
    await small.fetcher.get('https://a.com/p')
    await expect(small.fetcher.get('https://a.com/p')).rejects.toBeInstanceOf(BudgetExceededError)
    expect(small.calls).toHaveLength(2)
  })

  test('preloaded robots text is reused without a request', async () => {
    const calls: string[] = []
    const fetcher = createPoliteFetcher({
      fetch: (async (u: string) => (calls.push(String(u)), new Response('ok'))) as unknown as typeof fetch,
      minIntervalMs: 0,
      maxRequests: 1,
      robots: { 'https://a.com': '' },
    })
    await fetcher.get('https://a.com/p')
    expect(calls).toEqual(['https://a.com/p'])
  })
})

describe('createPoliteFetcher: hosts, redirects and timeouts', () => {
  type Route = number | string | { redirect: string }
  function setup(routes: Record<string, Route>, extra: { allowedHosts?: string[]; timeoutMs?: number } = {}) {
    const calls: { url: string; init?: RequestInit }[] = []
    const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      const r = routes[url] ?? 404
      if (typeof r === 'object') return new Response(null, { status: 301, headers: { location: r.redirect } })
      return typeof r === 'number' ? new Response('', { status: r }) : new Response(r, { status: 200 })
    }) as unknown as typeof fetch
    const fetcher = createPoliteFetcher({ fetch: fetchFn, minIntervalMs: 0, maxRequests: 10, ...extra })
    return { fetcher, calls }
  }

  test('requests are sent with manual redirects and a timeout signal', async () => {
    const { fetcher, calls } = setup({ 'https://a.com/p': 'P' })
    await fetcher.get('https://a.com/p')
    expect(calls.every((c) => c.init?.redirect === 'manual' && c.init.signal instanceof AbortSignal)).toBe(true)
  })

  test('same-host redirects are followed, each hop checked against robots.txt', async () => {
    const ok = setup({ 'https://a.com/old': { redirect: '/new' }, 'https://a.com/new': 'NEW' })
    expect(await (await ok.fetcher.get('https://a.com/old')).text()).toBe('NEW')
    expect(ok.calls.map((c) => c.url)).toEqual(['https://a.com/robots.txt', 'https://a.com/old', 'https://a.com/new'])

    const robots = setup({ 'https://a.com/robots.txt': 'User-agent: *\nDisallow: /secret', 'https://a.com/old': { redirect: '/secret/x' } })
    await expect(robots.fetcher.get('https://a.com/old')).rejects.toBeInstanceOf(DisallowedError)
    expect(robots.calls.map((c) => c.url)).not.toContain('https://a.com/secret/x')
  })

  test('a redirect to another host (or to http) is refused before it is requested', async () => {
    const off = setup({ 'https://a.com/p': { redirect: 'https://169.254.169.254/latest/meta-data/' } })
    await expect(off.fetcher.get('https://a.com/p')).rejects.toBeInstanceOf(DisallowedError)
    expect(off.calls.map((c) => c.url)).toEqual(['https://a.com/robots.txt', 'https://a.com/p'])

    const http = setup({ 'https://a.com/p': { redirect: 'http://a.com/p' } }, { allowedHosts: ['a.com'] })
    await expect(http.fetcher.get('https://a.com/p')).rejects.toBeInstanceOf(DisallowedError)
    expect(http.calls).toHaveLength(2)
  })

  test('redirects between allowed hosts are followed and read that host’s robots.txt', async () => {
    const { fetcher, calls } = setup({ 'https://a.com/p': { redirect: 'https://www.a.com/p' }, 'https://www.a.com/p': 'P' }, { allowedHosts: ['a.com', 'www.a.com'] })
    expect((await fetcher.get('https://a.com/p')).ok).toBe(true)
    expect(calls.map((c) => c.url)).toEqual(['https://a.com/robots.txt', 'https://a.com/p', 'https://www.a.com/robots.txt', 'https://www.a.com/p'])
  })

  test('redirect loops stop', async () => {
    const { fetcher } = setup({ 'https://a.com/a': { redirect: '/b' }, 'https://a.com/b': { redirect: '/a' } })
    await expect(fetcher.get('https://a.com/a')).rejects.toThrow(/redirects/)
  })

  test('with allowedHosts, off-host and non-https URLs are refused without any request', async () => {
    const { fetcher, calls } = setup({}, { allowedHosts: ['a.com'] })
    await expect(fetcher.get('https://evil.com/p')).rejects.toBeInstanceOf(DisallowedError)
    await expect(fetcher.get('http://a.com/p')).rejects.toBeInstanceOf(DisallowedError)
    expect(await fetcher.allowed('https://10.0.0.1/')).toBe(false)
    expect(calls).toHaveLength(0)
  })

  test('a robots.txt redirecting off-host means keep out', async () => {
    const { fetcher } = setup({ 'https://a.com/robots.txt': { redirect: 'https://other.com/robots.txt' } })
    expect(await fetcher.allowed('https://a.com/p')).toBe(false)
  })

  test('a request that hangs fails with a network timeout', async () => {
    const hang = vi.fn(
      (_: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))),
    ) as unknown as typeof fetch
    const fetcher = createPoliteFetcher({ fetch: hang, minIntervalMs: 0, maxRequests: 5, timeoutMs: 20, robots: { 'https://a.com': '' } })
    const err = await fetcher.get('https://a.com/slow').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FetchTimeoutError)
    expect(explainRunError((err as Error).message)).toBe('network')
  })
})
