import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { LiveAnalysis } from './analysis-schema'
import { buildAnalysisPrompt } from './analyze-prompt'
import { extractTicketFacts } from './facts'
import { searchKnowledge } from '@/lib/knowledge/search'
import type { RetrievedItem } from '@/lib/knowledge/types'

const MODEL = 'claude-haiku-5-5'
// Room for adaptive thinking at effort low plus a full Hebrew analysis (Hebrew is token-heavy).
const MAX_TOKENS = 6000
const SOURCES_K = 6
const MAX_QUERY = 2000
// Long threads: the opening states the problem, the tail holds the latest state.
const LONG_INPUT = 60_000
const HEAD = 30_000
const TAIL = 10_000
export const LONG_INPUT_MARKER = '\n\n[... middle of a long thread omitted ...]\n\n'

export type AnalyzeFailure = 'no_key' | 'refusal' | 'too_long' | 'unparseable' | 'error'
export type AnalyzeResult =
  | { ok: true; analysis: LiveAnalysis; sources: RetrievedItem[] }
  | { ok: false; reason: AnalyzeFailure }

type Deps = { client?: Anthropic; search?: (q: string) => Promise<RetrievedItem[]> }

const FORMAT = zodOutputFormat(LiveAnalysis)

/**
 * One Claude Haiku call per ticket (spec §14), grounded on retrieved knowledge.
 * Never throws: any failure is a reason, and the rules-only panel stays.
 */
export async function analyzeTicket(input: { text: string; locale: 'he' | 'en' }, deps: Deps = {}): Promise<AnalyzeResult> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, reason: 'no_key' }
  const search = deps.search ?? ((q: string) => searchKnowledge(q, { k: SOURCES_K }))

  const sources = await search(input.text.slice(0, MAX_QUERY)).catch((e: unknown) => {
    console.warn('analyze: retrieval failed', e)
    return [] as RetrievedItem[]
  })
  const ticket = clip(input.text)
  const { system, user } = buildAnalysisPrompt({ ticket, locale: input.locale, facts: extractTicketFacts(ticket), sources })

  let response: Anthropic.Message
  try {
    const client = deps.client ?? new Anthropic()
    // `create`, not `parse`: `parse` parses eagerly and throws on truncated JSON before
    // stop_reason can be read, which would hide max_tokens behind a generic error.
    response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'low', format: FORMAT },
    })
  } catch (e) {
    console.warn('analyze: Claude call failed', e)
    return { ok: false, reason: 'error' }
  }

  if (response.stop_reason === 'refusal') return { ok: false, reason: 'refusal' }
  if (response.stop_reason === 'max_tokens' || response.stop_reason === 'model_context_window_exceeded') {
    return { ok: false, reason: 'too_long' }
  }

  const text = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text
  if (!text) return { ok: false, reason: 'unparseable' }
  let analysis: LiveAnalysis
  try {
    analysis = FORMAT.parse(text)
  } catch (e) {
    console.warn('analyze: unparseable output', e)
    return { ok: false, reason: 'unparseable' }
  }

  const known = new Set(sources.map((s) => s.itemId))
  analysis.hypotheses = analysis.hypotheses.map((h) => ({ ...h, sourceIds: h.sourceIds.filter((id) => known.has(id)) }))
  return { ok: true, analysis, sources }
}

function clip(text: string): string {
  if (text.length <= LONG_INPUT) return text
  return text.slice(0, HEAD) + LONG_INPUT_MARKER + text.slice(-TAIL)
}
