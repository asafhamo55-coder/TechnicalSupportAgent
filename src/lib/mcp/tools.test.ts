import { describe, expect, test, vi } from 'vitest'
import { createTools, TOOL_NAMES, type McpDeps } from './tools'

const validDiagnosis = (sourceIds: string[]) => ({
  category: 'email',
  summary: 's',
  reproduce: [{ text: 'Send Test Message as the same user', sourceIds, agentReasoning: false }],
  needFromCustomer: [],
  causes: [
    {
      title: 'Basic SMTP auth disabled',
      likelihood: 'likely',
      why: 'w',
      confirm: [{ text: 'check', sourceIds, agentReasoning: false }],
      fix: [{ text: 'fix', sourceIds, agentReasoning: false }],
    },
  ],
  recommendations: [],
  customerReplyDraft: 'r',
})

function fakeDeps(over: Partial<McpDeps> = {}): McpDeps {
  return {
    appUrl: 'https://app.test',
    search: vi.fn(async () => []),
    getKnowledgeItem: vi.fn(async () => null),
    findSimilarCases: vi.fn(async () => []),
    createCase: vi.fn(async () => ({ caseId: 'c1' })),
    getCase: vi.fn(async () => ({ id: 'c1', locale: 'en' as const })),
    existingKnowledgeIds: vi.fn(async (ids: string[]) => new Set(ids.filter((i) => i === 'real'))),
    saveDiagnosis: vi.fn(async () => ({ diagnosisId: 'd1' })),
    recordStepFeedback: vi.fn(async () => {}),
    closeCase: vi.fn(async () => ({ knowledgeItemId: 'k1' })),
    listCases: vi.fn(async () => []),
    loadPlaybooks: vi.fn(async () => 'PLAYBOOK'),
    ...over,
  }
}

const tool = (deps: McpDeps, name: string) => createTools(deps).find((t) => t.name === name)!

test('registers all ten tools', () => {
  expect(createTools(fakeDeps()).map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort())
  expect(TOOL_NAMES).toHaveLength(10)
})

describe('save_diagnosis', () => {
  test('invalid payload returns isError and writes nothing', async () => {
    const deps = fakeDeps()
    const res = await tool(deps, 'save_diagnosis').handler({ caseId: 'c1', diagnosis: { category: 'email' }, retrievedIds: [] })
    expect(res.isError).toBe(true)
    expect(res.content[0].text).toMatch(/Invalid diagnosis/)
    expect(deps.saveDiagnosis).not.toHaveBeenCalled()
  })

  test('ghost source ids become agent reasoning', async () => {
    const deps = fakeDeps()
    const res = await tool(deps, 'save_diagnosis').handler({ caseId: 'c1', diagnosis: validDiagnosis(['ghost']), retrievedIds: ['ghost'] })
    expect(res.isError).toBeFalsy()
    const saved = vi.mocked(deps.saveDiagnosis).mock.calls[0][1]
    expect(saved.causes[0].fix[0]).toMatchObject({ agentReasoning: true, sourceIds: [] })
    expect(saved.causes[0].likelihood).toBe('possible')
  })

  test('real source ids are kept and the case link is returned', async () => {
    const deps = fakeDeps()
    const res = await tool(deps, 'save_diagnosis').handler({ caseId: 'c1', diagnosis: validDiagnosis(['real']), retrievedIds: ['real'] })
    expect(vi.mocked(deps.saveDiagnosis).mock.calls[0][1].causes[0].fix[0].sourceIds).toEqual(['real'])
    expect(res.content[0].text).toContain('https://app.test/en/cases/c1')
  })

  test('unknown case is an error', async () => {
    const deps = fakeDeps({ getCase: vi.fn(async () => null) })
    const res = await tool(deps, 'save_diagnosis').handler({ caseId: 'nope', diagnosis: validDiagnosis([]), retrievedIds: [] })
    expect(res.isError).toBe(true)
    expect(deps.saveDiagnosis).not.toHaveBeenCalled()
  })
})

test('create_case rejects a body shorter than 10 chars', async () => {
  const deps = fakeDeps()
  const res = await tool(deps, 'create_case').handler({ body: 'short', locale: 'en' })
  expect(res.isError).toBe(true)
  expect(deps.createCase).not.toHaveBeenCalled()
})

test('get_instructions includes locale rule and playbooks', async () => {
  const res = await tool(fakeDeps(), 'get_instructions').handler({ locale: 'he' })
  expect(res.content[0].text).toContain('Respond entirely in Hebrew')
  expect(res.content[0].text).toContain('PLAYBOOK')
})

describe('close_case (KCS fields)', () => {
  test('description names the KCS fields so Claude fills them', () => {
    const d = tool(fakeDeps(), 'close_case').description
    for (const f of ['issue', 'environment', 'rootCause', 'causeTest', 'fixThatWorked', 'internalResolution']) expect(d).toContain(f)
    expect(d).toMatch(/customer's own words/i)
  })

  test('an old-style draft without KCS fields still closes', async () => {
    const deps = fakeDeps()
    const draft = { outcome: 'resolved', rootCause: 'r', fixThatWorked: 'f', category: 'email', priorityVersion: null, interface: 'any', title: 't' }
    const res = await tool(deps, 'close_case').handler({ caseId: 'c1', draft })
    expect(res.isError).toBeFalsy()
    expect(vi.mocked(deps.closeCase).mock.calls[0][1]).toMatchObject({ issue: '', environment: '', causeTest: '', internalResolution: '' })
  })
})
