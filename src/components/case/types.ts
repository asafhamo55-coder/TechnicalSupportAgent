import type { RetrievedItem } from "@/lib/knowledge/types"
import type { KnowledgeImageView } from "@/lib/knowledge/image-view"

/**
 * A cited knowledge item as the case view needs it. `images`: the item's first screenshots with
 * short-lived signed URLs, attached by the case page (loadThumbnails) for the signed-in user.
 */
export type SourceRef = RetrievedItem & { images?: KnowledgeImageView[] }

export type StepOutcome = 'tried' | 'worked' | 'failed'

/** Saved feedback on one fix step. `stepIndex` indexes `cause.fix`. */
export type StepFeedback = { causeIndex: number; stepIndex: number; outcome: StepOutcome }

/** Emitted when the user cycles a step's control. `outcome: null` clears the feedback. */
export type StepFeedbackChange = { causeIndex: number; stepIndex: number; outcome: StepOutcome | null }

export type UiLocale = 'he' | 'en'
