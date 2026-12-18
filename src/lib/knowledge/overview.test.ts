import { expect, test } from 'vitest'
import { explainRunError, isEventOnlySource, percent, summarizeKnowledge, type ItemRow, type RunRow } from './overview'

test.each([
  ['Voyage embeddings failed: 429 {"detail":"You have exceeded the rate limit"}', 'searchBusy'],
  ['Voyage embeddings failed: 503 Service Unavailable', 'searchDown'],
  ['Voyage embeddings failed: 401 unauthorized', 'searchKey'],
  ['Voyage returned 3 embeddings for 4 inputs', 'searchDown'],
  ['Missing required environment variable VOYAGE_API_KEY', 'setup'],
  ['OWNER_USER_ID is not set', 'setup'],
  ['GitHub 403 for https://api.github.com/repos/x', 'sourceBusy'],
  ['GitHub 404 for https://api.github.com/repos/x', 'sourceDown'],
  ['raw 500 for sdk/intro.md', 'sourceDown'],
  ['GitHub tree listing truncated', 'tooBig'],
  ['TypeError: fetch failed', 'network'],
  ['connect ETIMEDOUT 1.2.3.4:443', 'network'],
  ['duplicate key value violates unique constraint', 'unknown'],
] as const)('explainRunError(%s) → %s', (error, kind) => {
  expect(explainRunError(error)).toBe(kind)
})

test('percent floors, so 100% means every chunk', () => {
  expect(percent(763, 764)).toBe(99)
  expect(percent(764, 764)).toBe(100)
  expect(percent(0, 0)).toBeNull()
})

const item = (source_key: string, created_at: string, extra: Partial<ItemRow> = {}): ItemRow => ({
  source_key,
  created_at,
  trust_tier: 'official',
  doc_type: 'dev_doc',
  ...extra,
})

test('summarizes per source with friendly ordering, last run and totals', () => {
  const runs: RunRow[] = [
    { source_key: 'devportal', started_at: '2026-12-15T02:00:00Z', finished_at: '2026-12-15T02:05:00Z', added: 3, updated: 1, error: null },
    {
      source_key: 'devportal',
      started_at: '2026-12-16T02:00:00Z',
      finished_at: '2026-12-16T02:01:00Z',
      added: 0,
      updated: 0,
      error: 'Voyage embeddings failed: 429 slow down',
    },
  ]
  const o = summarizeKnowledge({
    items: [
      item('devportal', '2026-12-01T00:00:00Z'),
      item('devportal', '2026-12-02T00:00:00Z'),
      item('playbook', '2026-12-01T00:00:00Z', { doc_type: 'playbook' }),
      item('verified', '2026-12-10T00:00:00Z', { doc_type: 'verified_fix', trust_tier: 'verified' }),
      item('verified', '2026-12-11T00:00:00Z', { doc_type: 'verified_fix', trust_tier: 'community' }),
      item('zendesk', '2026-12-01T00:00:00Z'),
    ],
    chunks: { devportal: { total: 10, embedded: 9 }, playbook: { total: 2, embedded: 2 } },
    runs,
    names: { zendesk: 'Zendesk' },
  })
  expect(o.sources.map((s) => s.key)).toEqual(['verified', 'devportal', 'playbook', 'zendesk'])
  const dev = o.sources[1]
  expect(dev).toMatchObject({ docs: 2, chunks: 10, embedded: 9, searchablePct: 90, known: true })
  // The failed run is reported; "last updated" comes from the last good run.
  expect(dev.lastRun).toMatchObject({ ok: false, problem: 'searchBusy', at: '2026-12-16T02:01:00Z' })
  expect(dev.lastUpdated).toBe('2026-12-15T02:05:00Z')
  expect(o.sources[3]).toMatchObject({ name: 'Zendesk', known: false, searchablePct: null, lastRun: null })
  expect(o.totals).toEqual({ docs: 6, chunks: 12, embedded: 11, searchablePct: 91 })
  expect(o.verifiedFixes).toBe(1)
  expect(o.openIssues).toBe(1)
})

test('only saved fixes and built-in guides are event-only; other sources run nightly', () => {
  expect(isEventOnlySource('verified')).toBe(true)
  expect(isEventOnlySource('playbook')).toBe(true)
  expect(isEventOnlySource('devportal')).toBe(false)
  expect(isEventOnlySource('community')).toBe(false)
})
