/**
 * "What the assistant knows": per-source counts, how much is searchable by meaning, and the last
 * ingestion run explained in plain words. Pure; the loader is ./overview-load.ts.
 */

/** Sources with a friendly name and description in messages (knowledge.source.<key>). */
export const KNOWN_SOURCES = ['verified', 'devportal', 'playbook'] as const
export type KnownSource = (typeof KNOWN_SOURCES)[number]
export const isKnownSource = (k: string): k is KnownSource => (KNOWN_SOURCES as readonly string[]).includes(k)

/**
 * Sources that only change when something happens (a fix is saved, the app ships new guides), not on
 * the nightly schedule. Every other source is crawled nightly, so "no run yet" means "first run pending".
 */
export const EVENT_ONLY_SOURCES = ['verified', 'playbook'] as const
export const isEventOnlySource = (k: string): boolean => (EVENT_ONLY_SOURCES as readonly string[]).includes(k)

/**
 * Why a run failed, as a message key (knowledge.problem.<kind>). The raw error stays available
 * for the "technical details" disclosure.
 */
export type RunProblem =
  | 'searchBusy'
  | 'searchDown'
  | 'searchKey'
  | 'sourceBusy'
  | 'sourceDown'
  | 'tooBig'
  | 'network'
  | 'setup'
  | 'unknown'

export function explainRunError(error: string): RunProblem {
  const e = error.toLowerCase()
  const status = (re: RegExp) => Number(re.exec(e)?.[1] ?? NaN)
  if (/missing required environment variable|is not set/.test(e)) return 'setup'
  if (e.includes('voyage')) {
    const s = status(/voyage embeddings failed: (\d{3})/)
    if (s === 429 || /rate.?limit/.test(e)) return 'searchBusy'
    if (s === 401 || s === 403) return 'searchKey'
    if (s >= 500) return 'searchDown'
    return 'searchDown'
  }
  if (/rate.?limit|\b429\b/.test(e)) return 'searchBusy'
  const gh = status(/(?:github|raw) (\d{3})/)
  if (gh === 403 || gh === 429) return 'sourceBusy'
  if (!Number.isNaN(gh)) return 'sourceDown'
  if (e.includes('truncated')) return 'tooBig'
  if (/fetch failed|econn|etimedout|enotfound|socket|network|timeout/.test(e)) return 'network'
  return 'unknown'
}

export type ItemRow = { source_key: string; trust_tier: string; doc_type: string; created_at: string }
export type RunRow = {
  source_key: string
  started_at: string
  finished_at: string | null
  added: number
  updated: number
  error: string | null
}

export type LastRun = {
  at: string
  ok: boolean
  added: number
  updated: number
  problem: RunProblem | null
  error: string | null
}

export type SourceSummary = {
  key: string
  /** Name from the `sources` table, used when the key has no friendly name in messages. */
  name: string
  known: boolean
  docs: number
  chunks: number
  embedded: number
  /** 0–100, or null when the source has no chunks. 100 only when every chunk is embedded. */
  searchablePct: number | null
  /** Latest of: newest document added, last successful run. */
  lastUpdated: string | null
  lastRun: LastRun | null
}

export type KnowledgeOverview = {
  sources: SourceSummary[]
  totals: { docs: number; chunks: number; embedded: number; searchablePct: number | null }
  /** Closed cases saved as fixes that worked. */
  verifiedFixes: number
  /** Closed cases saved as "not resolved" notes. */
  openIssues: number
}

export function percent(part: number, whole: number): number | null {
  if (whole <= 0) return null
  if (part >= whole) return 100
  return Math.floor((part / whole) * 100)
}

const later = (a: string | null, b: string | null) => (!a ? b : !b ? a : Date.parse(b) > Date.parse(a) ? b : a)

export function summarizeKnowledge(input: {
  items: ItemRow[]
  chunks: Record<string, { total: number; embedded: number }>
  runs: RunRow[]
  names: Record<string, string>
}): KnowledgeOverview {
  const keys = new Set<string>([...input.items.map((i) => i.source_key), ...input.runs.map((r) => r.source_key)])
  const order = (k: string) => (isKnownSource(k) ? KNOWN_SOURCES.indexOf(k) : KNOWN_SOURCES.length)

  const sources = [...keys].map((key): SourceSummary => {
    const items = input.items.filter((i) => i.source_key === key)
    const ch = input.chunks[key] ?? { total: 0, embedded: 0 }
    const runs = input.runs
      .filter((r) => r.source_key === key)
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
    const last = runs[0]
    const lastOk = runs.find((r) => !r.error)
    let lastUpdated: string | null = null
    for (const i of items) lastUpdated = later(lastUpdated, i.created_at)
    if (lastOk) lastUpdated = later(lastUpdated, lastOk.finished_at ?? lastOk.started_at)
    return {
      key,
      name: input.names[key] ?? key,
      known: isKnownSource(key),
      docs: items.length,
      chunks: ch.total,
      embedded: ch.embedded,
      searchablePct: percent(ch.embedded, ch.total),
      lastUpdated,
      lastRun: last
        ? {
            at: last.finished_at ?? last.started_at,
            ok: !last.error,
            added: last.added,
            updated: last.updated,
            problem: last.error ? explainRunError(last.error) : null,
            error: last.error,
          }
        : null,
    }
  })
  sources.sort((a, b) => order(a.key) - order(b.key) || b.docs - a.docs || a.key.localeCompare(b.key))

  const docs = input.items.length
  const chunks = sources.reduce((n, s) => n + s.chunks, 0)
  const embedded = sources.reduce((n, s) => n + s.embedded, 0)
  const fixes = input.items.filter((i) => i.doc_type === 'verified_fix')
  return {
    sources,
    totals: { docs, chunks, embedded, searchablePct: percent(embedded, chunks) },
    verifiedFixes: fixes.filter((i) => i.trust_tier === 'verified').length,
    openIssues: fixes.filter((i) => i.trust_tier !== 'verified').length,
  }
}
