import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { createTestUser, deleteTestUsers, type TestUser } from '@/lib/supabase/testing'
import { searchKnowledge } from './search'
import { upsertKnowledge } from './store'
import type { KnowledgeInput } from './types'

// Deterministic pseudo-random unit vectors: no network, same text -> same vector.
const { vectorFor } = vi.hoisted(() => ({
  vectorFor(text: string): number[] {
    let seed = 2166136261
    for (const ch of text) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0
    const v = Array.from({ length: 1024 }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2 ** 32 - 0.5
    })
    const norm = Math.hypot(...v)
    return v.map((x) => x / norm)
  },
}))

vi.mock('./embed', () => ({
  EMBEDDING_DIM: 1024,
  embed: vi.fn(async (texts: string[]) => texts.map(vectorFor)),
}))

const sourceKey = `int-test-${Date.now()}`
let owner: TestUser | undefined

function item(externalId: string, title: string, body: string): KnowledgeInput {
  return {
    sourceKey,
    externalId,
    sourceUrl: null,
    title,
    language: 'en',
    docType: 'faq',
    trustTier: 'community',
    priorityVersions: ['25.1'],
    interface: 'any',
    category: null,
    publishedAt: null,
    updatedAt: null,
    body,
  }
}

const target = item('target', 'ODBC failure', 'The import stops with error 80040e14 when the column type is wrong. Fix the column mapping.')
const others = [
  item('o1', 'Printing labels', 'Set the label printer in the printer definitions form and restart the client.'),
  item('o2', 'Tax report', 'The monthly VAT report groups invoices by the reporting period.'),
  item('o3', 'Outlook add-in', 'Install the add-in for every user profile and allow macros.'),
  item('o4', 'Backups', 'Schedule a nightly backup of the company database to a network share.'),
  item('o5', 'Web interface', 'Clear the browser cache after upgrading to the new version.'),
]

let targetId = ''

beforeAll(async () => {
  owner = await createTestUser()
  process.env.OWNER_USER_ID = owner.id
  targetId = (await upsertKnowledge(target)).id
  for (const o of others) await upsertKnowledge(o)
})

afterAll(async () => {
  await deleteTestUsers(owner)
})

test('exact error code finds its article first', async () => {
  const results = await searchKnowledge('error 80040e14')
  expect(results[0].itemId).toBe(targetId)
  expect(results[0].snippet).toContain('80040e14')
  expect(results[0].highlight).toBe('The import stops with error 80040e14 when the column type is wrong.')
  expect(results[0].snippet).toContain(results[0].highlight)
  expect(results[0].caseId).toBeNull()
})

test('re-upserting the same body is a no-op', async () => {
  const again = await upsertKnowledge(target)
  expect(again).toEqual({ id: targetId, changed: false })
})

test('a changed body is re-chunked', async () => {
  const changed = await upsertKnowledge({ ...others[0], body: others[0].body + ' Also check the paper size.' })
  expect(changed.changed).toBe(true)
})

test('contact data never reaches the knowledge base', async () => {
  const { id } = await upsertKnowledge(item('pii', 'Contact', 'Ask dana@corp.co.il or 052-1234567 about 80040e14.'))
  const results = await searchKnowledge('80040e14')
  const hit = results.find((r) => r.itemId === id)
  expect(hit?.snippet).toBeDefined()
  expect(hit?.snippet).not.toMatch(/dana@|052-1234567/)
})
