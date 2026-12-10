import { createAdminClient, ownerUserId } from '@/lib/supabase/admin'
import { searchKnowledge } from '@/lib/knowledge/search'
import { readPlaybook } from '@/lib/ai/playbooks/seed'
import * as repo from '@/lib/cases/repo'
import { confirmClose } from '@/lib/cases/service'
import type { McpDeps } from './tools'

export function appUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '')
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  return 'http://localhost:3000'
}

/** Production wiring for the connector: service-role client, all rows owned by OWNER_USER_ID. */
export function defaultDeps(): McpDeps {
  // Lazy so listing tools works even before the database env is configured.
  let cached: repo.Ctx | null = null
  const ctx = (): repo.Ctx => (cached ??= { db: createAdminClient(), ownerId: ownerUserId() })
  return {
    appUrl: appUrl(),
    search: (query, opts) => searchKnowledge(query, opts),
    getKnowledgeItem: (id) => repo.getKnowledgeItem(ctx(), id),
    findSimilarCases: async (query) =>
      (await searchKnowledge(query, { k: 20 })).filter((i) => i.docType === 'verified_fix').slice(0, 8),
    createCase: (input) => repo.insertCase(ctx(), input),
    getCase: (caseId) => repo.getCaseDetail(ctx(), caseId),
    existingKnowledgeIds: (ids) => repo.existingKnowledgeIds(ctx(), ids),
    saveDiagnosis: (caseId, diagnosis, retrievedIds) => repo.saveDiagnosis(ctx(), caseId, diagnosis, retrievedIds),
    recordStepFeedback: (input) => repo.setStepFeedback(ctx(), input),
    closeCase: (caseId, draft) => confirmClose(ctx(), caseId, draft),
    listCases: (filter) => repo.listCases(ctx(), filter),
    loadPlaybooks: async () => (await repo.loadPlaybookBodies(ctx())) || (await readPlaybook('email')),
  }
}
