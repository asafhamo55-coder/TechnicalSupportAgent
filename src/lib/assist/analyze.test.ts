import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { analyzeTicket, LONG_INPUT_MARKER } from './analyze'
import type { LiveAnalysis } from './analysis-schema'
import type { RetrievedItem } from '@/lib/knowledge/types'

const TICKET = 'Journal import fails on 40 of 900 lines, error mentions transaction date. Version 23.1, cloud.'

const item = (itemId: string): RetrievedItem => ({
  itemId,
  title: `title ${itemId}`,
  sourceUrl: null,
  trustTier: 'verified',
  docType: 'verified_fix',
  updatedAt: null,
  priorityVersions: [],
  snippet: `snippet ${itemId}`,
  caseId: null,
})

const slot = { is: [], isNot: [], unknown: [] }
const analysis: LiveAnalysis = {
  grid: { what: slot, where: slot, when: slot, extent: { is: ['40 of 900 lines fail'], isNot: ['860 lines load'], unknown: [] } },
  area: { primary: 'interfaces', secondary: null, confidence: 'high', evidence: ['Journal import'] },
  failureShape: 'partial',
  hypotheses: [
    { title: 'Closed period', explainsExtent: 'only the 40 dates are in it', check: 'check period', expected: 'closed', sourceIds: ['kb-1', 'ghost'] },
    { title: 'Date format', explainsExtent: 'day > 12 fails', check: 'look at dates', expected: 'day > 12', sourceIds: ['ghost-2'] },
  ],
  reproduce: { setup: 'cloud 23.1', steps: [{ text: 'load a 2-line file', expected: 'A fails, B loads' }] },
  questions: [{ question: 'Send the load file', discriminates: 'Closed period vs date format' }],
  customerSteps: ['Send us the file'],
  customerReply: 'Thanks, we see 40 of 900 lines fail.',
}

type Fake = { stop_reason: string; text?: string }
function fakeClient(res: Fake) {
  const create = vi.fn(async () => ({
    stop_reason: res.stop_reason,
    content: res.text === undefined ? [] : [{ type: 'text', text: res.text }],
  }))
  return { client: { messages: { create } } as unknown as Anthropic, create }
}

const search = vi.fn(async () => [item('kb-1'), item('kb-2')])

describe('analyzeTicket', () => {
  const saved = process.env.ANTHROPIC_API_KEY
  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    search.mockClear()
  })
  afterEach(() => {
    process.env.ANTHROPIC_API_KEY = saved
  })

  it('returns the parsed analysis and the retrieved sources', async () => {
    const { client, create } = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify(analysis) })
    const r = await analyzeTicket({ text: TICKET, locale: 'en' }, { client, search })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.analysis.area.primary).toBe('interfaces')
    expect(r.sources.map((s) => s.itemId)).toEqual(['kb-1', 'kb-2'])
    expect(search).toHaveBeenCalledWith(expect.stringContaining('Journal import'))

    const params = (create.mock.calls[0] as unknown as [Record<string, unknown>])[0] as {
      model: string
      max_tokens: number
      system: { type: string; text: string; cache_control: unknown }[]
      messages: { role: string; content: string }[]
      output_config: { effort: string; format: { type: string } }
      temperature?: number
      thinking?: unknown
    }
    expect(params.model).toBe('claude-haiku-5-5')
    expect(params.output_config.effort).toBe('low')
    expect(params.output_config.format.type).toBe('json_schema')
    expect(params.system[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(params.system[0].text).toMatch(/entirely in English/)
    expect(params.messages).toHaveLength(1)
    expect(params.messages[0].role).toBe('user')
    expect(params.messages[0].content).toMatch(/<sources>[\s\S]*kb-2[\s\S]*<ticket>/)
    expect(params.temperature).toBeUndefined()
    expect(params.thinking).toBeUndefined()
  })

  it('strips hypothesis sourceIds that were not retrieved', async () => {
    const { client } = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify(analysis) })
    const r = await analyzeTicket({ text: TICKET, locale: 'en' }, { client, search })
    if (!r.ok) throw new Error('expected ok')
    expect(r.analysis.hypotheses.map((h) => h.sourceIds)).toEqual([['kb-1'], []])
  })

  it('maps a refusal to reason refusal', async () => {
    const { client } = fakeClient({ stop_reason: 'refusal' })
    expect(await analyzeTicket({ text: TICKET, locale: 'en' }, { client, search })).toEqual({ ok: false, reason: 'refusal' })
  })

  it('maps max_tokens to too_long even when the truncated JSON is invalid', async () => {
    const { client } = fakeClient({ stop_reason: 'max_tokens', text: '{"grid": {"what"' })
    expect(await analyzeTicket({ text: TICKET, locale: 'en' }, { client, search })).toEqual({ ok: false, reason: 'too_long' })
  })

  it('maps missing or schema-invalid output to unparseable', async () => {
    const empty = fakeClient({ stop_reason: 'end_turn' })
    expect(await analyzeTicket({ text: TICKET, locale: 'en' }, { client: empty.client, search })).toEqual({ ok: false, reason: 'unparseable' })
    const bad = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify({ ...analysis, failureShape: 'weird' }) })
    expect(await analyzeTicket({ text: TICKET, locale: 'en' }, { client: bad.client, search })).toEqual({ ok: false, reason: 'unparseable' })
  })

  it('maps an API error to reason error', async () => {
    const create = vi.fn(async () => {
      throw new Error('529 overloaded')
    })
    const client = { messages: { create } } as unknown as Anthropic
    expect(await analyzeTicket({ text: TICKET, locale: 'en' }, { client, search })).toEqual({ ok: false, reason: 'error' })
  })

  it('returns no_key without calling Claude or searching when ANTHROPIC_API_KEY is missing', async () => {
    delete process.env.ANTHROPIC_API_KEY
    const { client, create } = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify(analysis) })
    expect(await analyzeTicket({ text: TICKET, locale: 'en' }, { client, search })).toEqual({ ok: false, reason: 'no_key' })
    expect(create).not.toHaveBeenCalled()
    expect(search).not.toHaveBeenCalled()
  })

  it('still analyzes with no sources when retrieval fails', async () => {
    const { client, create } = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify(analysis) })
    const failing = vi.fn(async () => {
      throw new Error('db down')
    })
    const r = await analyzeTicket({ text: TICKET, locale: 'he' }, { client, search: failing })
    if (!r.ok) throw new Error('expected ok')
    expect(r.sources).toEqual([])
    expect(r.analysis.hypotheses.every((h) => h.sourceIds.length === 0)).toBe(true)
    const params = (create.mock.calls[0] as unknown as [{ system: { text: string }[]; messages: { content: string }[] }])[0]
    expect(params.system[0].text).toMatch(/entirely in Hebrew/)
    expect(params.messages[0].content).toMatch(/<sources>\s*\(none\)/)
  })

  it('sends a long thread as its first 30k and last 10k characters with a marker', async () => {
    const { client, create } = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify(analysis) })
    const text = 'A'.repeat(30_000) + 'M'.repeat(25_000) + 'Z'.repeat(10_000)
    await analyzeTicket({ text, locale: 'en' }, { client, search })
    const content = (create.mock.calls[0] as unknown as [{ messages: { content: string }[] }])[0].messages[0].content
    const ticket = content.match(/<ticket>\n([\s\S]*)\n<\/ticket>/)![1]
    expect(ticket).toBe('A'.repeat(30_000) + LONG_INPUT_MARKER + 'Z'.repeat(10_000))
    expect(ticket).not.toContain('M')
  })

  it('sends input up to 60k characters unchanged', async () => {
    const { client, create } = fakeClient({ stop_reason: 'end_turn', text: JSON.stringify(analysis) })
    const text = 'B'.repeat(60_000)
    await analyzeTicket({ text, locale: 'en' }, { client, search })
    const content = (create.mock.calls[0] as unknown as [{ messages: { content: string }[] }])[0].messages[0].content
    expect(content).toContain(`<ticket>\n${text}\n</ticket>`)
  })
})
