import { upsertKnowledge } from '@/lib/knowledge/store'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import { verifiedFixFromDraft } from './close'
import { getCaseDetail, markClosed, type Ctx } from './repo'
import type { CloseDraft } from './schemas'

/** Closes a case: writes the verified fix (or open issue) to the knowledge base, then marks the case closed. */
export async function confirmClose(
  ctx: Ctx,
  caseId: string,
  draft: CloseDraft,
  upsert: (k: KnowledgeInput) => Promise<{ id: string }> = (k) => upsertKnowledge(k, { bestEffortEmbedding: true }),
): Promise<{ knowledgeItemId: string }> {
  const c = await getCaseDetail(ctx, caseId)
  if (!c) throw new Error(`No case ${caseId}`)
  const closedAt = new Date().toISOString()
  const { id } = await upsert(verifiedFixFromDraft(draft, { caseId, locale: c.locale, closedAt }))
  await markClosed(ctx, caseId, draft, closedAt)
  return { knowledgeItemId: id }
}
