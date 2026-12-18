import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { NextRequest } from 'next/server'

const query = vi.fn()
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ from: () => ({ select: () => ({ limit: query }) }) }),
}))
const recordKeepalive = vi.fn()
vi.mock('@/lib/health/record', () => ({ recordKeepalive: () => recordKeepalive() }))

import { GET } from './route'

const req = (auth?: string) =>
  new NextRequest('http://localhost/api/keepalive', { headers: auth ? { authorization: auth } : {} })

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 'cron-secret')
  query.mockReset()
  recordKeepalive.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

test('401 with the error envelope and no-store when the secret is wrong', async () => {
  const res = await GET(req('Bearer nope'))
  expect(res.status).toBe(401)
  expect(res.headers.get('cache-control')).toBe('no-store')
  expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED', message: 'unauthorized' } })
  expect(query).not.toHaveBeenCalled()
})

test('500 hides the raw database error and logs it instead', async () => {
  query.mockResolvedValue({ error: { message: 'relation "sources" does not exist at db.internal:5432' } })
  const res = await GET(req('Bearer cron-secret'))
  expect(res.status).toBe(500)
  expect(res.headers.get('cache-control')).toBe('no-store')
  const text = await res.text()
  expect(JSON.parse(text)).toEqual({ error: { code: 'INTERNAL', message: 'database unreachable' } })
  expect(text).not.toMatch(/relation|db\.internal/)
  expect(console.error).toHaveBeenCalled()
  expect(recordKeepalive).not.toHaveBeenCalled()
})

test('500 envelope when the client throws', async () => {
  query.mockRejectedValue(new Error('fetch failed: secret-host'))
  const res = await GET(req('Bearer cron-secret'))
  expect(res.status).toBe(500)
  const text = await res.text()
  expect(JSON.parse(text)).toEqual({ error: { code: 'INTERNAL', message: 'database unreachable' } })
  expect(text).not.toMatch(/secret-host/)
})

test('success body unchanged, uncached, records the heartbeat', async () => {
  query.mockResolvedValue({ error: null })
  const res = await GET(req('Bearer cron-secret'))
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('no-store')
  expect(await res.json()).toEqual({ ok: true })
  expect(recordKeepalive).toHaveBeenCalledOnce()
})
