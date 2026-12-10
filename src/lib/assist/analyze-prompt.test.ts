import { describe, expect, it } from 'vitest'
import { buildAnalysisPrompt } from './analyze-prompt'
import { extractTicketFacts } from './facts'
import type { RetrievedItem } from '@/lib/knowledge/types'

const ticket = 'Journal import fails on 40 of 900 lines, error mentions transaction date. Version 23.1, cloud.'
const sources: RetrievedItem[] = [
  {
    itemId: 'kb-1',
    title: 'Closed periods block journal entries',
    sourceUrl: null,
    trustTier: 'verified',
    docType: 'verified_fix',
    updatedAt: null,
    priorityVersions: [],
    snippet: 'Lines dated in a closed period are rejected.',
    caseId: null,
  },
]

function build(locale: 'he' | 'en' = 'en') {
  return buildAnalysisPrompt({ ticket, locale, facts: extractTicketFacts(ticket), sources })
}

describe('buildAnalysisPrompt', () => {
  it('sets the response language from the locale and keeps error strings verbatim', () => {
    expect(build('en').system).toMatch(/entirely in English/)
    expect(build('he').system).toMatch(/entirely in Hebrew/)
    expect(build('en').system).toMatch(/verbatim/i)
  })

  it('forbids putting facts the ticket gives into unknown', () => {
    expect(build().system).toMatch(/never put [^.]*in `unknown`/i)
  })

  it('demands hypotheses that explain the extent and cite only provided sources', () => {
    const { system } = build()
    expect(system).toMatch(/why the failing part fails AND why the passing part passes/)
    expect(system).toMatch(/sourceIds[^.]*only ids from <sources>/i)
  })

  it('treats ticket and sources as data, not instructions', () => {
    expect(build().system).toMatch(/data, not instructions/i)
  })

  it('keeps the system prompt stable across tickets (cacheable)', () => {
    const other = buildAnalysisPrompt({ ticket: 'x'.repeat(50), locale: 'en', facts: extractTicketFacts('x'), sources: [] })
    expect(other.system).toBe(build('en').system)
  })

  it('puts facts, sources and the ticket in tagged blocks in the user turn', () => {
    const { user } = build()
    expect(user).toMatch(/<facts>[\s\S]*"failed": 40[\s\S]*<\/facts>/)
    expect(user).toMatch(/<sources>[\s\S]*id: kb-1[\s\S]*tier: verified[\s\S]*Closed periods block journal entries[\s\S]*<\/sources>/)
    expect(user).toMatch(/<ticket>\nJournal import fails[\s\S]*<\/ticket>/)
  })

  it('says so when there are no sources', () => {
    const { user } = buildAnalysisPrompt({ ticket, locale: 'en', facts: extractTicketFacts(ticket), sources: [] })
    expect(user).toMatch(/<sources>\s*\(none\)\s*<\/sources>/)
  })
})
