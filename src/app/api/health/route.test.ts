import { afterEach, expect, test, vi } from 'vitest'
import { GET } from './route'

afterEach(() => vi.unstubAllEnvs())

test('health returns only ok and the version, uncached, with no secrets', async () => {
  vi.stubEnv('NEXT_PUBLIC_APP_VERSION', '0.2.0')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'super-secret-key')
  vi.stubEnv('MCP_SECRET', 'mcp-secret')
  const res = GET()
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('no-store')
  const text = await res.text()
  expect(JSON.parse(text)).toEqual({ ok: true, version: '0.2.0' })
  expect(text).not.toMatch(/secret/)
})
