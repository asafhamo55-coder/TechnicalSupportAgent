import type { RetrievedItem } from "@/lib/knowledge/types"

/** A cited knowledge item as the case view needs it. */
export type SourceRef = RetrievedItem

export type StepOutcome = 'tried' | 'worked' | 'failed'

/** Saved feedback on one fix step. `stepIndex` indexes `cause.fix`. */
export type StepFeedback = { causeIndex: number; stepIndex: number; outcome: StepOutcome }

/** Emitted when the user cycles a step's control. `outcome: null` clears the feedback. */
export type StepFeedbackChange = { causeIndex: number; stepIndex: number; outcome: StepOutcome | null }

export type UiLocale = 'he' | 'en'
