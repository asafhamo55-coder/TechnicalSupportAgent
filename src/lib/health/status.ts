/**
 * Green / amber / red rules for the Account page's Setup & health section. Pure: the loader is ./load.ts.
 * Inputs are booleans and timestamps only. Secret values never reach this module.
 */

export type Level = 'green' | 'amber' | 'red'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Thresholds, exported for tests and for the explanatory copy. */
export const LIMITS = {
  /** Connector unused for longer than this: still fine, but worth a look. */
  connectorIdleMs: 14 * DAY,
  /** Nightly devportal + weekly sources: no run for this long means the schedule is not running. */
  jobsStaleMs: 8 * DAY,
  /** Daily cron: allow a missed day before warning. */
  keepaliveStaleMs: 2 * DAY,
  /** Supabase pauses a free project after 7 days without activity. */
  keepaliveDangerMs: 6 * DAY,
} as const

const age = (iso: string | null, now: number) => (iso ? now - Date.parse(iso) : Infinity)

export type ConnectorInput = { secretConfigured: boolean; lastUsedAt: string | null }
export type ConnectorReason = 'noSecret' | 'never' | 'idle' | 'ok'
export function connectorStatus(c: ConnectorInput, now: number): { level: Level; reason: ConnectorReason } {
  if (!c.secretConfigured) return { level: 'red', reason: 'noSecret' }
  if (!c.lastUsedAt) return { level: 'red', reason: 'never' }
  if (age(c.lastUsedAt, now) > LIMITS.connectorIdleMs) return { level: 'amber', reason: 'idle' }
  return { level: 'green', reason: 'ok' }
}

export type KnowledgeInput = { docs: number; chunks: number; embedded: number; failedSources: number }
export type KnowledgeReason = 'empty' | 'failed' | 'pending' | 'ok'
export function knowledgeStatus(k: KnowledgeInput): { level: Level; reason: KnowledgeReason } {
  if (k.docs === 0) return { level: 'red', reason: 'empty' }
  if (k.failedSources > 0) return { level: 'amber', reason: 'failed' }
  if (k.embedded < k.chunks) return { level: 'amber', reason: 'pending' }
  return { level: 'green', reason: 'ok' }
}

export type JobsInput = { inngestConfigured: boolean; lastRunAt: string | null }
export type JobsReason = 'notConnectedNoRuns' | 'notConnected' | 'stale' | 'ok'
/**
 * Not connected is amber, not red, as long as something has loaded knowledge (from the Mac):
 * the app works, it just does not refresh by itself.
 */
export function jobsStatus(j: JobsInput, now: number): { level: Level; reason: JobsReason } {
  if (!j.inngestConfigured) return j.lastRunAt ? { level: 'amber', reason: 'notConnected' } : { level: 'red', reason: 'notConnectedNoRuns' }
  if (age(j.lastRunAt, now) > LIMITS.jobsStaleMs) return { level: 'amber', reason: 'stale' }
  return { level: 'green', reason: 'ok' }
}

export type KeepaliveInput = { cronSecretConfigured: boolean; lastAt: string | null }
export type KeepaliveReason = 'noSecret' | 'never' | 'stale' | 'late' | 'ok'
export function keepaliveStatus(k: KeepaliveInput, now: number): { level: Level; reason: KeepaliveReason } {
  if (!k.cronSecretConfigured) return { level: 'red', reason: 'noSecret' }
  if (!k.lastAt) return { level: 'amber', reason: 'never' }
  const a = age(k.lastAt, now)
  if (a > LIMITS.keepaliveDangerMs) return { level: 'red', reason: 'stale' }
  if (a > LIMITS.keepaliveStaleMs) return { level: 'amber', reason: 'late' }
  return { level: 'green', reason: 'ok' }
}

const RANK: Record<Level, number> = { green: 0, amber: 1, red: 2 }
export function worst(levels: Level[]): Level {
  return levels.reduce<Level>((w, l) => (RANK[l] > RANK[w] ? l : w), 'green')
}

/**
 * The connector URL with the secret masked: first 4 characters, then dots. The full URL only goes to the
 * Copy button, rendered for the signed-in allowed user.
 */
export function maskSecretInUrl(url: string, secret: string): string {
  if (!secret) return url
  const shown = secret.length > 8 ? secret.slice(0, 4) : ''
  return url.split(secret).join(`${shown}${'•'.repeat(8)}`)
}

export type EnvFlags = { mcpSecretConfigured: boolean; inngestConfigured: boolean; cronSecretConfigured: boolean }
/** Which settings exist. Booleans only: the values themselves never leave this function. */
export function envFlags(env: Record<string, string | undefined> = process.env): EnvFlags {
  return {
    mcpSecretConfigured: (env.MCP_SECRET?.length ?? 0) >= 32,
    inngestConfigured: Boolean(env.INNGEST_EVENT_KEY && env.INNGEST_SIGNING_KEY),
    cronSecretConfigured: Boolean(env.CRON_SECRET),
  }
}

export type RunStamp = { source_key: string; started_at: string; finished_at: string | null; error: string | null }
/** Newest successful run per source, and the newest run of any kind. */
export function lastRuns(runs: RunStamp[]): { lastOkBySource: Record<string, string>; lastRunAt: string | null } {
  const lastOkBySource: Record<string, string> = {}
  let lastRunAt: string | null = null
  for (const r of runs) {
    const at = r.finished_at ?? r.started_at
    if (!lastRunAt || Date.parse(at) > Date.parse(lastRunAt)) lastRunAt = at
    if (r.error) continue
    const prev = lastOkBySource[r.source_key]
    if (!prev || Date.parse(at) > Date.parse(prev)) lastOkBySource[r.source_key] = at
  }
  return { lastOkBySource, lastRunAt }
}

/** Connector URL: full (for the Copy button) and masked (for display). Null when no valid secret is set. */
export function connectorUrlFor(base: string, secret: string | undefined): { full: string; masked: string } | null {
  if (!secret || secret.length < 32) return null
  const full = `${base.replace(/\/$/, '')}/mcp/${secret}`
  return { full, masked: maskSecretInUrl(full, secret) }
}
