import { expect, test, vi } from 'vitest'
import { createHeartbeat, safeDetail, type HeartbeatRow } from './heartbeat'
import { registerTools } from '@/lib/mcp/server'

test('writes at most once a minute per kind', async () => {
  let t = 1_000_000
  const rows: HeartbeatRow[] = []
  const beat = createHeartbeat(async (r) => void rows.push(r), { intervalMs: 60_000, now: () => t })

  expect(await beat('connector', 'search_knowledge')).toBe(true)
  t += 30_000
  expect(await beat('connector', 'get_case')).toBe(false)
  expect(await beat('keepalive')).toBe(true) // other kinds have their own window
  t += 30_000
  expect(await beat('connector', 'get_case')).toBe(true)

  expect(rows.map((r) => [r.kind, r.detail])).toEqual([
    ['connector', 'search_knowledge'],
    ['keepalive', null],
    ['connector', 'get_case'],
  ])
  expect(rows[0].at).toBe(new Date(1_000_000).toISOString())
})

test('a failed write never throws and still holds the window', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let t = 0
  const write = vi.fn().mockRejectedValue(new Error('db down'))
  const beat = createHeartbeat(write, { now: () => t })
  await expect(beat('connector', 'get_case')).resolves.toBe(false)
  t += 1000
  await beat('connector', 'get_case')
  expect(write).toHaveBeenCalledTimes(1)
})

test('only tool-name-shaped details are stored', () => {
  expect(safeDetail('save_diagnosis')).toBe('save_diagnosis')
  expect(safeDetail('customer Moshe called about invoice 123')).toBeNull()
  expect(safeDetail('x'.repeat(65))).toBeNull()
  expect(safeDetail(undefined)).toBeNull()
})

test('registerTools reports the tool name only and still returns the result when recording fails', async () => {
  const handlers: Record<string, (args: unknown) => Promise<unknown>> = {}
  const server = {
    registerTool: (name: string, _meta: unknown, fn: (args: unknown) => Promise<unknown>) => {
      handlers[name] = fn
    },
  }
  const onCall = vi.fn().mockRejectedValue(new Error('boom'))
  const result = { content: [{ type: 'text' as const, text: 'ok' }] }
  registerTools(server as never, [{ name: 'get_case', title: 'Get case', description: '', inputSchema: {} as never, handler: async () => result }], onCall)
  await expect(handlers.get_case({ caseId: 'secret ticket text' })).resolves.toBe(result)
  expect(onCall).toHaveBeenCalledWith('get_case')
  expect(onCall.mock.calls[0]).toHaveLength(1)
})

test('registerTools never waits for the recorder, and a recorder that throws outright is ignored', async () => {
  const handlers: Record<string, (args: unknown) => Promise<unknown>> = {}
  const server = {
    registerTool: (name: string, _meta: unknown, fn: (args: unknown) => Promise<unknown>) => {
      handlers[name] = fn
    },
  }
  const result = { content: [{ type: 'text' as const, text: 'ok' }] }
  const tool = (name: 'get_case' | 'save_diagnosis') => ({ name, title: name, description: '', inputSchema: {} as never, handler: async () => result })

  // A database write that hangs must not hold the tool call.
  const hanging = vi.fn(() => new Promise<never>(() => {}))
  registerTools(server as never, [tool('get_case')], hanging)
  await expect(handlers.get_case({})).resolves.toBe(result)
  expect(hanging).toHaveBeenCalledWith('get_case')

  const throwing = vi.fn((): Promise<unknown> => {
    throw new Error('sync boom')
  })
  registerTools(server as never, [tool('save_diagnosis')], throwing)
  await expect(handlers.save_diagnosis({})).resolves.toBe(result)
})
