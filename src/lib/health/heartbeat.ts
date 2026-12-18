/**
 * Heartbeats: "when did X last happen", for the Account page's Setup & health section.
 * Only a timestamp, a kind and (for the connector) the tool name are stored. Never arguments or ticket text.
 */

export type HeartbeatKind = 'connector' | 'keepalive'
export type HeartbeatRow = { kind: HeartbeatKind; at: string; detail: string | null }
export type HeartbeatWriter = (row: HeartbeatRow) => Promise<void>

/** Tool names look like `search_knowledge`. Anything else is dropped rather than stored. */
export function safeDetail(detail: string | null | undefined): string | null {
  return detail && /^[a-z][a-z0-9_]{0,63}$/.test(detail) ? detail : null
}

/**
 * A recorder that writes each kind at most once per `intervalMs` (per server instance).
 * Resolves true when it wrote. Never throws: a failed write must not break the caller
 * (a tool call, the keep-alive), and the window still applies so a down database is not hammered.
 */
export function createHeartbeat(
  write: HeartbeatWriter,
  { intervalMs = 60_000, now = Date.now }: { intervalMs?: number; now?: () => number } = {},
) {
  const last = new Map<HeartbeatKind, number>()
  return async function beat(kind: HeartbeatKind, detail?: string | null): Promise<boolean> {
    const t = now()
    const prev = last.get(kind)
    if (prev !== undefined && t - prev < intervalMs) return false
    last.set(kind, t)
    try {
      await write({ kind, at: new Date(t).toISOString(), detail: safeDetail(detail) })
      return true
    } catch (err) {
      console.error(`health: ${kind} heartbeat failed`, err instanceof Error ? err.message : err)
      return false
    }
  }
}
