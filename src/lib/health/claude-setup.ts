/**
 * When the case page says "Claude isn't connected to the app". Pure: inputs are timestamps only.
 * Twice the connector was simply not added in claude.ai, so Claude could neither read the case nor save the
 * diagnosis, and nothing on the page said why.
 */

const MINUTE = 60_000

/** How long after "Open in Claude" a silent connector counts as not connected. A full diagnosis takes a few minutes. */
export const CLAUDE_REPLY_WAIT_MS = 10 * MINUTE
/**
 * The connector heartbeat is written at most once a minute per server instance (src/lib/health/record.ts), so a
 * call just after opening can leave last_at up to a minute before the click. Counted as "used since".
 */
export const HEARTBEAT_SLACK_MS = MINUTE

export type ClaudeSetupReason = 'never' | 'noResponse'

export type ClaudeSetupInput = {
  hasDiagnosis: boolean
  /** Last connector tool call. null = never; undefined = unknown (heartbeats unreadable), so no banner. */
  connectorLastAt: string | null | undefined
  /** Last "Open in Claude" on this case, if any. */
  openedInClaudeAt: string | null | undefined
}

/** Why to show the setup banner, or null to show nothing. Unsure means no banner: a false alarm costs trust. */
export function claudeSetupReason({ hasDiagnosis, connectorLastAt, openedInClaudeAt }: ClaudeSetupInput, now: number): ClaudeSetupReason | null {
  if (hasDiagnosis || connectorLastAt === undefined) return null
  if (connectorLastAt === null) return 'never'
  const opened = openedInClaudeAt ? Date.parse(openedInClaudeAt) : NaN
  const used = Date.parse(connectorLastAt)
  if (Number.isNaN(opened) || Number.isNaN(used)) return null
  if (now - opened < CLAUDE_REPLY_WAIT_MS) return null
  return used >= opened - HEARTBEAT_SLACK_MS ? null : 'noResponse'
}
