import { describe, expect, test } from 'vitest'
import {
  connectorStatus,
  connectorUrlFor,
  envFlags,
  jobsStatus,
  keepaliveStatus,
  knowledgeStatus,
  lastRuns,
  maskSecretInUrl,
  worst,
} from './status'

const NOW = Date.parse('2026-12-17T12:00:00Z')
const ago = (h: number) => new Date(NOW - h * 3_600_000).toISOString()

describe('connectorStatus', () => {
  test('red without a valid secret, whatever the history', () => {
    expect(connectorStatus({ secretConfigured: false, lastUsedAt: ago(1) }, NOW)).toEqual({ level: 'red', reason: 'noSecret' })
  })
  test('red when never used', () => {
    expect(connectorStatus({ secretConfigured: true, lastUsedAt: null }, NOW)).toEqual({ level: 'red', reason: 'never' })
  })
  test('green when used recently, amber after two weeks idle', () => {
    expect(connectorStatus({ secretConfigured: true, lastUsedAt: ago(2) }, NOW).level).toBe('green')
    expect(connectorStatus({ secretConfigured: true, lastUsedAt: ago(13 * 24) }, NOW).level).toBe('green')
    expect(connectorStatus({ secretConfigured: true, lastUsedAt: ago(15 * 24) }, NOW)).toEqual({ level: 'amber', reason: 'idle' })
  })
})

describe('knowledgeStatus', () => {
  test('red when empty', () => {
    expect(knowledgeStatus({ docs: 0, chunks: 0, embedded: 0, failedSources: 0 }).level).toBe('red')
  })
  test('amber when a source failed or embeddings are pending', () => {
    expect(knowledgeStatus({ docs: 5, chunks: 10, embedded: 10, failedSources: 1 })).toEqual({ level: 'amber', reason: 'failed' })
    expect(knowledgeStatus({ docs: 5, chunks: 10, embedded: 9, failedSources: 0 })).toEqual({ level: 'amber', reason: 'pending' })
  })
  test('green when everything is embedded', () => {
    expect(knowledgeStatus({ docs: 5, chunks: 10, embedded: 10, failedSources: 0 }).level).toBe('green')
  })
})

describe('jobsStatus', () => {
  test('not connected: red with no runs, amber when knowledge was loaded (from the Mac)', () => {
    expect(jobsStatus({ inngestConfigured: false, lastRunAt: null }, NOW)).toEqual({ level: 'red', reason: 'notConnectedNoRuns' })
    expect(jobsStatus({ inngestConfigured: false, lastRunAt: ago(1) }, NOW)).toEqual({ level: 'amber', reason: 'notConnected' })
  })
  test('connected: green with a recent run, amber when stale or never ran', () => {
    expect(jobsStatus({ inngestConfigured: true, lastRunAt: ago(20) }, NOW).level).toBe('green')
    expect(jobsStatus({ inngestConfigured: true, lastRunAt: ago(9 * 24) }, NOW)).toEqual({ level: 'amber', reason: 'stale' })
    expect(jobsStatus({ inngestConfigured: true, lastRunAt: null }, NOW).reason).toBe('stale')
  })
})

describe('keepaliveStatus', () => {
  test('red without CRON_SECRET', () => {
    expect(keepaliveStatus({ cronSecretConfigured: false, lastAt: ago(1) }, NOW)).toEqual({ level: 'red', reason: 'noSecret' })
  })
  test('amber before the first run', () => {
    expect(keepaliveStatus({ cronSecretConfigured: true, lastAt: null }, NOW)).toEqual({ level: 'amber', reason: 'never' })
  })
  test('green within two days, amber after, red near the 7-day pause', () => {
    expect(keepaliveStatus({ cronSecretConfigured: true, lastAt: ago(30) }, NOW).level).toBe('green')
    expect(keepaliveStatus({ cronSecretConfigured: true, lastAt: ago(3 * 24) }, NOW)).toEqual({ level: 'amber', reason: 'late' })
    expect(keepaliveStatus({ cronSecretConfigured: true, lastAt: ago(6.5 * 24) }, NOW)).toEqual({ level: 'red', reason: 'stale' })
  })
})

test('worst picks the most severe level', () => {
  expect(worst([])).toBe('green')
  expect(worst(['green', 'amber', 'green'])).toBe('amber')
  expect(worst(['amber', 'red', 'green'])).toBe('red')
})

describe('masking', () => {
  const secret = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789'
  test('the masked URL never contains the secret', () => {
    const masked = maskSecretInUrl(`https://app.example/mcp/${secret}`, secret)
    expect(masked).not.toContain(secret)
    expect(masked).not.toContain(secret.slice(4))
    expect(masked).toBe('https://app.example/mcp/AbCd••••••••')
  })
  test('connectorUrlFor: full for Copy, masked for display; null without a valid secret', () => {
    const u = connectorUrlFor('https://app.example/', secret)
    expect(u?.full).toBe(`https://app.example/mcp/${secret}`)
    expect(u?.masked).not.toContain(secret)
    expect(connectorUrlFor('https://app.example', undefined)).toBeNull()
    expect(connectorUrlFor('https://app.example', 'short')).toBeNull()
  })
  test('envFlags exposes booleans only', () => {
    const flags = envFlags({ MCP_SECRET: secret, INNGEST_EVENT_KEY: 'e', CRON_SECRET: 'c' })
    expect(flags).toEqual({ mcpSecretConfigured: true, inngestConfigured: false, cronSecretConfigured: true })
    expect(JSON.stringify(flags)).not.toContain(secret)
    expect(envFlags({}).cronSecretConfigured).toBe(false)
  })
})

test('lastRuns: newest successful run per source and newest run overall', () => {
  const r = lastRuns([
    { source_key: 'devportal', started_at: ago(5), finished_at: ago(4), error: null },
    { source_key: 'devportal', started_at: ago(2), finished_at: ago(1), error: 'voyage 429' },
    { source_key: 'playbook', started_at: ago(50), finished_at: null, error: null },
  ])
  expect(r.lastOkBySource).toEqual({ devportal: ago(4), playbook: ago(50) })
  expect(r.lastRunAt).toBe(ago(1))
})
