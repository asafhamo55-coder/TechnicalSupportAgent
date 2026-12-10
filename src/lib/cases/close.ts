import { scrub } from '@/lib/knowledge/scrub'
import type { KnowledgeInput } from '@/lib/knowledge/types'
import type { CloseDraft } from './schemas'

const LABELS = {
  en: {
    issue: 'Issue',
    environment: 'Environment',
    cause: 'Cause',
    causeTest: 'Cause test',
    resolution: 'Resolution',
    internal: 'Internal resolution',
    open: 'Open issue: ',
    tried: 'Tried',
  },
  he: {
    issue: 'בעיה',
    environment: 'סביבה',
    cause: 'גורם',
    causeTest: 'בדיקת גורם',
    resolution: 'פתרון',
    internal: 'פתרון פנימי',
    open: 'בעיה פתוחה: ',
    tried: 'נוסה',
  },
} as const

/**
 * Knowledge item created when a case is closed, written as a KCS article:
 * Issue · Environment · Cause · Cause test · Resolution · Internal resolution (empty sections are left out).
 * Unresolved cases are kept, but never outrank real fixes.
 */
export function verifiedFixFromDraft(
  draft: CloseDraft,
  ctx: { caseId: string; locale: 'he' | 'en'; closedAt: string },
): KnowledgeInput {
  const l = LABELS[ctx.locale]
  const resolved = draft.outcome === 'resolved'
  const sections: [string, string | undefined][] = [
    [l.issue, draft.issue?.trim() || draft.title],
    [l.environment, draft.environment],
    [l.cause, draft.rootCause],
    [l.causeTest, draft.causeTest],
    [resolved ? l.resolution : l.tried, draft.fixThatWorked],
    [l.internal, draft.internalResolution],
  ]
  const body = sections
    .map(([head, text]) => [head, text?.trim() ?? ''] as const)
    .filter(([, text]) => text)
    .map(([head, text]) => (text.includes('\n') ? `${head}:\n${text}` : `${head}: ${text}`))
    .join('\n\n')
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
