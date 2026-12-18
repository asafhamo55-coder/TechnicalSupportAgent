// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const { mcp } = vi.hoisted(() => ({ mcp: vi.fn(async (_req: Request) => new Response('mcp', { status: 200 })) }))
vi.mock('mcp-handler', () => ({ createMcpHandler: () => mcp }))
vi.mock('@/lib/mcp/tools', () => ({ createTools: () => ({}) }))
vi.mock('@/lib/mcp/server', () => ({ registerTools: () => {}, SERVER_INFO: {}, SERVER_INSTRUCTIONS: '' }))
vi.mock('@/lib/mcp/deps', () => ({ defaultDeps: () => ({}) }))
vi.mock('@/lib/health/record', () => ({ recordConnectorUse: () => {} }))

import { DELETE, GET, POST } from './route'

const SECRET = 'x'.repeat(40)
const req = () => new Request('http://localhost/mcp/k', { method: 'POST' })
const ctx = (key: string) => ({ params: Promise.resolve({ key }) })

beforeEach(() => {
  vi.stubEnv('MCP_SECRET', SECRET)
  mcp.mockClear()
})
afterEach(() => vi.unstubAllEnvs())

test.each([
  ['wrong key', 'nope'],
  ['empty key', ''],
  ['key one char short', SECRET.slice(1)],
])('%s: plain-text 404 that does not reveal the endpoint, transport never reached', async (_, key) => {
  const res = await POST(req(), ctx(key))
  expect(res.status).toBe(404)
  expect(await res.text()).toBe('Not found')
  expect(mcp).not.toHaveBeenCalled()
})

test('unset or short secret rejects even a matching key', async () => {
  vi.stubEnv('MCP_SECRET', 'short')
  const res = await GET(req(), ctx('short'))
  expect(res.status).toBe(404)
  expect(mcp).not.toHaveBeenCalled()
})

test.each([['GET', GET], ['POST', POST], ['DELETE', DELETE]] as const)(
  '%s with the right key is handed to the MCP transport unchanged',
  async (_, handler) => {
    const r = req()
    const res = await handler(r, ctx(SECRET))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('mcp')
    expect(mcp).toHaveBeenCalledWith(r)
  },
)
