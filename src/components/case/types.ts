import type { DocType, TrustTier } from '@/lib/knowledge/types'

/**
 * A cited knowledge item as the case view needs it.
 * Field-for-field identical to `RetrievedItem` from plan Task 4
 * (`src/lib/knowledge/types.ts`), which is being built concurrently.
 * Once it lands, replace this with `export type SourceRef = RetrievedItem`.
 */
export type SourceRef = {
  itemId: string
  title: string
  sourceUrl: string | null
  trustTier: TrustTier
  docType: DocType
  updatedAt: string | null
  priorityVersions: string[]
  snippet: string
  caseId: string | null
}

export type StepOutcome = 'tried' | 'worked' | 'failed'

/** Saved feedback on one fix step. `stepIndex` indexes `cause.fix`. */
export type StepFeedback = { causeIndex: number; stepIndex: number; outcome: StepOutcome }

/** Emitted when the user cycles a step's control. `outcome: null` clears the feedback. */
export type StepFeedbackChange = { causeIndex: number; stepIndex: number; outcome: StepOutcome | null }

export type UiLocale = 'he' | 'en'
