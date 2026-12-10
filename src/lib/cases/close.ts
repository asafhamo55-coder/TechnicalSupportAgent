import { scrub } from '@/lib/knowledge/scrub'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { CloseDraft } from './schemas'

const LABELS = {
  en: { problem: 'Problem', cause: 'Root cause', fix: 'Fix', open: 'Open issue: ', tried: 'Tried' },
  he: { problem: 'בעיה', cause: 'גורם שורש', fix: 'פתרון', open: 'בעיה פתוחה: ', tried: 'נוסה' },
} as const

/** Knowledge item created when a case is closed. Unresolved cases are kept, but never outrank real fixes. */
export function verifiedFixFromDraft(
  draft: CloseDraft,
  ctx: { caseId: string; locale: 'he' | 'en'; closedAt: string },
): KnowledgeInput {
  const l = LABELS[ctx.locale]
  const resolved = draft.outcome === 'resolved'
  const body = [
    `${l.problem}: ${draft.title}`,
    `${l.cause}: ${draft.rootCause}`,
    `${resolved ? l.fix : l.tried}:\n${draft.fixThatWorked}`,
  ].join('\n\n')
  return {
    sourceKey: 'verified',
    externalId: ctx.caseId,
    sourceUrl: null,
    title: (resolved ? '' : l.open) + draft.title,
    language: ctx.locale,
    docType: 'verified_fix',
    trustTier: resolved ? 'verified' : 'community',
    priorityVersions: draft.priorityVersion ? [draft.priorityVersion] : [],
    interface: draft.interface,
    category: draft.category,
    publishedAt: ctx.closedAt,
    updatedAt: ctx.closedAt,
    body: scrub(body),
    caseId: ctx.caseId,
  }
}
