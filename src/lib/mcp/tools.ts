import { z } from 'zod'
import type { Diagnosis } from '@/lib/ai/schemas'
import { parseDiagnosisSubmission } from '@/lib/ai/diagnose'
import { buildDiagnosisInstructions } from '@/lib/ai/prompt'
import { CloseDraft, NewCaseInput, StepOutcome } from '@/lib/cases/schemas'
import type { RetrievedItem } from '@/lib/knowledge/types'

export const TOOL_NAMES = [
  'get_instructions',
  'search_knowledge',
  'get_knowledge_item',
  'find_similar_cases',
  'create_case',
  'get_case',
  'save_diagnosis',
  'record_step_feedback',
  'close_case',
  'list_cases',
] as const

export type CaseStatus = 'open' | 'resolved' | 'unresolved'

export interface McpDeps {
  appUrl: string
  search(query: string, opts: { versionHint?: string | null; k?: number }): Promise<RetrievedItem[]>
  getKnowledgeItem(id: string): Promise<unknown | null>
  findSimilarCases(query: string): Promise<unknown[]>
  createCase(input: NewCaseInput): Promise<{ caseId: string }>
  getCase(caseId: string): Promise<({ id: string; locale: 'he' | 'en' } & Record<string, unknown>) | null>
  existingKnowledgeIds(ids: string[]): Promise<Set<string>>
  saveDiagnosis(caseId: string, diagnosis: Diagnosis, retrievedIds: string[]): Promise<{ diagnosisId: string }>
  recordStepFeedback(input: { caseId: string; causeIndex: number; stepIndex: number; outcome: StepOutcome }): Promise<void>
  closeCase(caseId: string, draft: CloseDraft): Promise<{ knowledgeItemId: string }>
  listCases(filter: { status?: CaseStatus; query?: string }): Promise<unknown[]>
  loadPlaybooks(): Promise<string>
}

type TextResult = { content: { type: 'text'; text: string }[]; isError?: boolean }

export type ToolDef = {
  name: (typeof TOOL_NAMES)[number]
  title: string
  description: string
  inputSchema: z.ZodObject
  // Args are validated against inputSchema inside the handler, so callers may pass unknown input.
  handler(args: unknown): Promise<TextResult>
}

const ok = (value: unknown): TextResult => ({
  content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
})
const fail = (message: string): TextResult => ({ content: [{ type: 'text', text: message }], isError: true })

const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')

function define<S extends z.ZodObject>(
  name: ToolDef['name'],
  title: string,
  description: string,
  inputSchema: S,
  run: (args: z.infer<S>) => Promise<TextResult>,
): ToolDef {
  return {
    name,
    title,
    description,
    inputSchema,
    async handler(args) {
      const parsed = inputSchema.safeParse(args)
      if (!parsed.success) return fail(`Invalid input: ${issues(parsed.error)}`)
      return run(parsed.data)
    },
  }
}

const Locale = z.enum(['he', 'en'])
const caseUrl = (deps: McpDeps, locale: string, caseId: string) => `${deps.appUrl}/${locale}/cases/${caseId}`

export function createTools(deps: McpDeps): ToolDef[] {
  return [
    define(
      'get_instructions',
      'Get diagnosis instructions',
      'Rules for diagnosing a Priority ERP support case, plus the built-in playbooks. Call this before diagnosing.',
      z.object({ locale: Locale }),
      async ({ locale }) => ok(buildDiagnosisInstructions({ locale, playbook: await deps.loadPlaybooks() })),
    ),
    define(
      'search_knowledge',
      'Search knowledge base',
      'Hybrid (keyword + semantic) search over Priority docs, community answers and verified fixes. Use several queries, including exact error strings. Returns items with itemId to cite.',
      z.object({ query: z.string().min(2), versionHint: z.string().optional(), k: z.number().int().min(1).max(20).default(8) }),
      async ({ query, versionHint, k }) => ok(await deps.search(query, { versionHint: versionHint ?? null, k })),
    ),
    define(
      'get_knowledge_item',
      'Read knowledge item',
      'Full text and metadata of one knowledge item by itemId.',
      z.object({ id: z.string().uuid() }),
      async ({ id }) => {
        const item = await deps.getKnowledgeItem(id)
        return item ? ok(item) : fail(`No knowledge item ${id}`)
      },
    ),
    define(
      'find_similar_cases',
      'Find similar cases',
      "Search Asaf's verified fixes and open cases for problems like this one.",
      z.object({ query: z.string().min(2) }),
      async ({ query }) => ok(await deps.findSimilarCases(query)),
    ),
    define(
      'create_case',
      'Create case',
      'Create a new support case from a technical problem description (no customer details). Returns caseId and its URL.',
      NewCaseInput,
      async (input) => {
        const { caseId } = await deps.createCase(input)
        return ok({ caseId, url: caseUrl(deps, input.locale, caseId) })
      },
    ),
    define(
      'get_case',
      'Get case',
      'Case text, metadata, latest diagnosis and step feedback.',
      z.object({ caseId: z.string() }),
      async ({ caseId }) => {
        const c = await deps.getCase(caseId)
        return c ? ok(c) : fail(`No case ${caseId}`)
      },
    ),
    define(
      'save_diagnosis',
      'Save diagnosis',
      'Save a structured diagnosis for a case. retrievedIds = every itemId you got from search_knowledge/find_similar_cases for this case. On a validation error, fix the payload and call again.',
      z.object({ caseId: z.string(), diagnosis: z.unknown(), retrievedIds: z.array(z.string()) }),
      async ({ caseId, diagnosis, retrievedIds }) => {
        const c = await deps.getCase(caseId)
        if (!c) return fail(`No case ${caseId}`)
        const known = await deps.existingKnowledgeIds(retrievedIds)
        const result = parseDiagnosisSubmission(diagnosis, known)
        if (!result.ok) return fail(result.error)
        await deps.saveDiagnosis(caseId, result.diagnosis, [...known])
        return ok(`Saved. View it at ${caseUrl(deps, c.locale, caseId)}`)
      },
    ),
    define(
      'record_step_feedback',
      'Record step feedback',
      'Record that a diagnosis step was tried, worked or failed.',
      z.object({ caseId: z.string(), causeIndex: z.number().int().min(0), stepIndex: z.number().int().min(0), outcome: StepOutcome }),
      async (input) => {
        await deps.recordStepFeedback(input)
        return ok('Recorded.')
      },
    ),
    define(
      'close_case',
      'Close case',
      "Close a case. A resolved case becomes a verified fix in the knowledge base (customer details are scrubbed), written as a KCS article. Fill the draft's KCS fields: `issue` (the problem in the customer's own words, not yours), `environment` (version, deployment, interface, module: facts true before and after the fix), `rootCause` (the cause), `causeTest` (how to confirm this cause applies), `fixThatWorked` (the customer-facing resolution) and `internalResolution` (engineer-only steps, never sent to the customer). `issue`, `environment`, `causeTest` and `internalResolution` are optional but make the fix findable and reusable.",
      z.object({ caseId: z.string(), draft: CloseDraft }),
      async ({ caseId, draft }) => {
        const c = await deps.getCase(caseId)
        if (!c) return fail(`No case ${caseId}`)
        const { knowledgeItemId } = await deps.closeCase(caseId, draft)
        return ok({ closed: caseId, knowledgeItemId })
      },
    ),
    define(
      'list_cases',
      'List cases',
      'List cases, optionally by status or text.',
      z.object({ status: z.enum(['open', 'resolved', 'unresolved']).optional(), query: z.string().optional() }),
      async (filter) => ok(await deps.listCases(filter)),
    ),
  ]
}
