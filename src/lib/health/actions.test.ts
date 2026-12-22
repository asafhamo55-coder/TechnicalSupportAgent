import { beforeEach, expect, test, vi } from 'vitest'

const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser } }) }))
vi.mock('@/lib/mcp/deps', () => ({ appUrl: () => 'https://app.example' }))

const { connectorUrlAction } = await import('./actions')

const ALLOWED = 'me@example.com'
const SECRET = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789'

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('ALLOWED_EMAIL', ALLOWED)
  vi.stubEnv('MCP_SECRET', SECRET)
  getUser.mockResolvedValue({ data: { user: { id: 'u1', email: ALLOWED } } })
})

test('the allowed owner gets the full connector URL', async () => {
  expect(await connectorUrlAction()).toEqual({ ok: true, url: `https://app.example/mcp/${SECRET}` })
})

test('signed out or another user: no URL', async () => {
  getUser.mockResolvedValue({ data: { user: null } })
  expect(await connectorUrlAction()).toEqual({ ok: false, error: 'auth' })
  getUser.mockResolvedValue({ data: { user: { id: 'u2', email: 'someone@else.com' } } })
  expect(await connectorUrlAction()).toEqual({ ok: false, error: 'auth' })
})

test('no valid secret configured: notConfigured', async () => {
  vi.stubEnv('MCP_SECRET', 'short')
  expect(await connectorUrlAction()).toEqual({ ok: false, error: 'notConfigured' })
})

test('a failure is reported, never thrown, and the secret never reaches the log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  getUser.mockRejectedValue(new Error('auth down'))
  expect(await connectorUrlAction()).toEqual({ ok: false, error: 'failed' })
  expect(JSON.stringify(log.mock.calls)).not.toContain(SECRET)
})
