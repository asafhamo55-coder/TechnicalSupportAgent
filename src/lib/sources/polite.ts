/**
 * Slow, transparent fetching for public web sources: an honest User-Agent, robots.txt obeyed,
 * a minimum gap between requests and a hard request budget per run. Any block signal
 * (401/403/429/503) stops the run instead of retrying. No cookies, logins or disguises.
 */

export const USER_AGENT = 'PrioritySupportAgent/0.1 (+personal support knowledge base)'
/** The product token robots.txt groups are matched against. */
export const ROBOTS_AGENT = 'PrioritySupportAgent'

// ---------------------------------------------------------------- robots.txt

type Rule = { allow: boolean; pattern: string }
export type RobotsRules = { groups: { agents: string[]; rules: Rule[] }[] }

export function parseRobots(txt: string): RobotsRules {
  const groups: RobotsRules['groups'] = []
  let current: { agents: string[]; rules: Rule[] } | null = null
  let lastWasAgent = false
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim()
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line)
    if (!m) continue
    const field = m[1].toLowerCase()
    const value = m[2].trim()
    if (field === 'user-agent') {
      // Consecutive User-agent lines share one group.
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    // An empty Disallow allows everything; it adds no rule.
    if (field === 'allow' && value) current.rules.push({ allow: true, pattern: value })
    if (field === 'disallow' && value) current.rules.push({ allow: false, pattern: value })
  }
  return { groups }
}

/**
 * `*` matches any run of characters, a trailing `$` anchors the end; otherwise the pattern is a
 * prefix. Matched literally, without regular expressions: each literal part is found left to
 * right with indexOf (leftmost is always safe for `*`-only globs), so a hostile robots.txt full
 * of wildcards costs linear scans, never backtracking.
 */
export function patternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*')
  if (parts.length === 1) return anchored ? path === parts[0] : path.startsWith(parts[0])
  if (!path.startsWith(parts[0])) return false
  let pos = parts[0].length
  for (const part of parts.slice(1, -1)) {
    const at = path.indexOf(part, pos)
    if (at < 0) return false
    pos = at + part.length
  }
  const last = parts[parts.length - 1]
  return anchored ? path.length - last.length >= pos && path.endsWith(last) : path.indexOf(last, pos) >= 0
}

/** RFC 9309: the group naming our agent wins over `*`; the longest matching rule wins; ties go to Allow. */
export function robotsAllows(rules: RobotsRules, url: string, agent = ROBOTS_AGENT): boolean {
  const u = new URL(url)
  const path = u.pathname + u.search
  const a = agent.toLowerCase()
  const named = rules.groups.filter((g) => g.agents.includes(a))
  const groups = named.length > 0 ? named : rules.groups.filter((g) => g.agents.includes('*'))
  let best: Rule | null = null
  for (const rule of groups.flatMap((g) => g.rules)) {
    // Robots paths may be percent-encoded or not; compare both spellings.
    const hit = patternMatches(rule.pattern, path) || patternMatches(rule.pattern, safeDecode(path))
    if (!hit) continue
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) {
      best = rule
    }
  }
  return best?.allow ?? true
}

function safeDecode(s: string): string {
  try {
    return decodeURI(s)
  } catch {
    return s
  }
}

// ---------------------------------------------------------------- fetcher

export class BlockedError extends Error {
  constructor(readonly status: number, url: string) {
    super(`stopped: ${url} answered ${status} (rate limit or block); not retrying`)
  }
}
export class BudgetExceededError extends Error {}
export class DisallowedError extends Error {}

/** One request (headers and body) may take this long. */
export const FETCH_TIMEOUT_MS = 30_000
/** Size caps for one download: HTML pages, sitemaps, robots.txt and API JSON; PDFs. */
export const MAX_HTML_BYTES = 5 * 1024 * 1024
export const MAX_PDF_BYTES = 20 * 1024 * 1024
/** Redirect hops followed per request (same allowed hosts only). */
export const MAX_REDIRECTS = 5

/** The message says "truncated" so the knowledge page shows it as a too-big problem. */
export class TooLargeError extends Error {
  constructor(url: string, maxBytes: number) {
    super(`${url} is larger than ${Math.round(maxBytes / (1024 * 1024))} MB; download stopped (truncated)`)
  }
}
/** The message says "network timeout" so the knowledge page shows it as a network problem. */
export class FetchTimeoutError extends Error {
  constructor(url: string, ms: number) {
    super(`network timeout: ${url} did not answer within ${Math.round(ms / 1000)} s`)
  }
}

/** Turns an aborted fetch or body read into a FetchTimeoutError; other errors pass through. */
export function asTimeout(e: unknown, url: string, ms = FETCH_TIMEOUT_MS): unknown {
  const name = (e as { name?: unknown } | null)?.name
  return name === 'TimeoutError' || name === 'AbortError' ? new FetchTimeoutError(url, ms) : e
}

/** https: and one of `hosts` (URL.host, so with any port). Unparseable URLs are not allowed. */
export function isAllowedUrl(url: string, hosts: ReadonlySet<string>): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && hosts.has(u.host)
  } catch {
    return false
  }
}

/** Reads a body up to `maxBytes`: refuses a larger Content-Length and stops a longer stream. */
export async function readBody(res: Response, maxBytes: number, url: string): Promise<Uint8Array> {
  if (Number(res.headers.get('content-length')) > maxBytes) {
    await res.body?.cancel().catch(() => {})
    throw new TooLargeError(url, maxBytes)
  }
  if (!res.body) return new Uint8Array(0)
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        throw new TooLargeError(url, maxBytes)
      }
      chunks.push(value)
    }
  } catch (e) {
    throw asTimeout(e, url)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.byteLength
  }
  return out
}

export async function readText(res: Response, maxBytes: number, url: string): Promise<string> {
  return new TextDecoder().decode(await readBody(res, maxBytes, url))
}

export type PoliteFetchOptions = {
  fetch?: typeof fetch
  /** Minimum gap between two requests, in ms. */
  minIntervalMs: number
  /** Hard cap on requests (robots.txt included) for this fetcher's lifetime. */
  maxRequests: number
  /**
   * Hosts (URL.host) this fetcher may contact, over https only; anything else is refused before
   * a request, redirects included. Without it, redirects may only stay on the requested host.
   */
  allowedHosts?: readonly string[]
  /** Per-request timeout, in ms (default FETCH_TIMEOUT_MS). */
  timeoutMs?: number
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export type PoliteFetcher = {
  /** GET (or HEAD) one URL. Throws on robots disallow, budget exhaustion and block signals. */
  get(url: string, init?: { method?: 'GET' | 'HEAD' }): Promise<Response>
  /** Loads robots.txt for the URL's origin once (counts against the budget). */
  allowed(url: string): Promise<boolean>
  remaining(): number
  /** Robots texts loaded so far, to hand to a later step without fetching again. */
  robotsCache(): Record<string, string>
}

export function createPoliteFetcher(opts: PoliteFetchOptions & { robots?: Record<string, string> }): PoliteFetcher {
  const f = opts.fetch ?? fetch
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const now = opts.now ?? Date.now
  const robotsText: Record<string, string> = { ...(opts.robots ?? {}) }
  const hosts = opts.allowedHosts ? new Set(opts.allowedHosts) : null
  const timeoutMs = opts.timeoutMs ?? FETCH_TIMEOUT_MS
  let used = 0
  let last = -Infinity

  /** One request; redirect hops are paced but not counted against the budget (at most MAX_REDIRECTS). */
  const request = async (url: string, method: 'GET' | 'HEAD', counted: boolean) => {
    if (counted && used >= opts.maxRequests) throw new BudgetExceededError(`request budget of ${opts.maxRequests} used up`)
    const wait = last + opts.minIntervalMs - now()
    if (wait > 0) await sleep(wait)
    if (counted) used++
    last = now()
    // Redirects are followed by hand so each hop's host can be checked before it is contacted.
    const res = await f(url, { method, headers: { 'User-Agent': USER_AGENT }, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) }).catch(
      (e: unknown) => {
        throw asTimeout(e, url, timeoutMs)
      },
    )
    last = now()
    if ([401, 403, 429, 503].includes(res.status)) throw new BlockedError(res.status, url)
    return res
  }

  /** May a redirect of a request that began at `start` go to `to`? https (or the original scheme) and an allowed host. */
  const redirectOk = (start: URL, to: URL) =>
    (to.protocol === 'https:' || to.protocol === start.protocol) && (hosts ? hosts.has(to.host) : to.host === start.host)

  /** Follows same-host redirects by hand; every hop after the first is checked against robots.txt when `checkRobots`. */
  const follow = async (url: string, method: 'GET' | 'HEAD', checkRobots: boolean) => {
    const start = new URL(url)
    let current = url
    for (let hop = 0; ; hop++) {
      const res = await request(current, method, hop === 0)
      const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
      if (!location) return res
      await res.body?.cancel().catch(() => {})
      if (hop >= MAX_REDIRECTS) throw new Error(`more than ${MAX_REDIRECTS} redirects from ${url}; not followed`)
      const next = new URL(location, current)
      if (!redirectOk(start, next)) throw new DisallowedError(`${current} redirects to ${next.href}, outside the allowed hosts; not followed`)
      current = next.href
      if (checkRobots && !(await allowed(current))) throw new DisallowedError(`robots.txt disallows ${current} (redirected from ${url})`)
    }
  }

  const allowed = async (url: string): Promise<boolean> => {
    if (hosts && !isAllowedUrl(url, hosts)) return false
    const origin = new URL(url).origin
    if (!(origin in robotsText)) {
      const res = await follow(`${origin}/robots.txt`, 'GET', false).catch((e) => {
        // A blocked robots.txt, or one redirecting off the allowed hosts, means "keep out".
        if (e instanceof BlockedError || e instanceof DisallowedError) return null
        throw e
      })
      // No robots.txt (404/410) means everything is allowed; any other failure means nothing is.
      robotsText[origin] =
        res === null
          ? 'User-agent: *\nDisallow: /'
          : res.ok
            ? await readText(res, MAX_HTML_BYTES, `${origin}/robots.txt`)
            : [404, 410].includes(res.status)
              ? ''
              : 'User-agent: *\nDisallow: /'
    }
    return robotsAllows(parseRobots(robotsText[origin]), url)
  }

  return {
    async get(url, init) {
      if (hosts && !isAllowedUrl(url, hosts)) throw new DisallowedError(`${url} is not on an allowed https host; not fetched`)
      if (!(await allowed(url))) throw new DisallowedError(`robots.txt disallows ${url}`)
      return follow(url, init?.method ?? 'GET', true)
    },
    allowed,
    remaining: () => Math.max(0, opts.maxRequests - used),
    robotsCache: () => ({ ...robotsText }),
  }
}
