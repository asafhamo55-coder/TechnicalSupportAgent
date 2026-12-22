import { describe, expect, test } from 'vitest'
import { CLAUDE_REPLY_WAIT_MS, claudeSetupReason } from './claude-setup'

const NOW = Date.parse('2026-12-21T12:00:00Z')
const minAgo = (m: number) => new Date(NOW - m * 60_000).toISOString()
const reason = (i: Partial<Parameters<typeof claudeSetupReason>[0]>) =>
  claudeSetupReason({ hasDiagnosis: false, connectorLastAt: null, openedInClaudeAt: null, ...i }, NOW)

describe('claudeSetupReason', () => {
  test('never shown once the case has a diagnosis', () => {
    expect(reason({ hasDiagnosis: true })).toBeNull()
    expect(reason({ hasDiagnosis: true, connectorLastAt: minAgo(60 * 24), openedInClaudeAt: minAgo(30) })).toBeNull()
  })

  test('connector never used: shown straight away, opened in Claude or not', () => {
    expect(reason({})).toBe('never')
    expect(reason({ openedInClaudeAt: minAgo(1) })).toBe('never')
  })

  test('heartbeats unreadable (unknown): no banner rather than a guess', () => {
    expect(reason({ connectorLastAt: undefined, openedInClaudeAt: minAgo(60) })).toBeNull()
  })

  test('connector used before, case never opened in Claude: nothing to say', () => {
    expect(reason({ connectorLastAt: minAgo(60 * 24) })).toBeNull()
  })

  test('opened in Claude: waits 10 minutes before raising the alarm', () => {
    expect(CLAUDE_REPLY_WAIT_MS).toBe(10 * 60_000)
    expect(reason({ connectorLastAt: minAgo(60 * 24), openedInClaudeAt: minAgo(9) })).toBeNull()
    expect(reason({ connectorLastAt: minAgo(60 * 24), openedInClaudeAt: minAgo(11) })).toBe('noResponse')
  })

  test('the connector was used after the case was opened: Claude is connected (it just did not save yet)', () => {
    expect(reason({ connectorLastAt: minAgo(5), openedInClaudeAt: minAgo(20) })).toBeNull()
  })

  test('a heartbeat up to a minute before the click still counts (writes are throttled to once a minute)', () => {
    expect(reason({ connectorLastAt: minAgo(20.5), openedInClaudeAt: minAgo(20) })).toBeNull()
    expect(reason({ connectorLastAt: minAgo(22), openedInClaudeAt: minAgo(20) })).toBe('noResponse')
  })

  test('garbage timestamps never raise the banner', () => {
    expect(reason({ connectorLastAt: 'not a date', openedInClaudeAt: minAgo(30) })).toBeNull()
    expect(reason({ connectorLastAt: minAgo(60), openedInClaudeAt: 'nope' })).toBeNull()
  })
})
