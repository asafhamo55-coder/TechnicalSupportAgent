import { z } from 'zod'
import { TAXONOMY } from '@/lib/ai/schemas'

/**
 * Shared contract (spec §14): the live, ticket-specific analysis produced by one Claude Haiku call.
 * Producer: src/lib/assist/analyze.ts. Consumer: the live panel.
 */
const Slot = z.object({
  is: z.array(z.string()), // facts the ticket states (verbatim where possible)
  isNot: z.array(z.string()), // what the ticket shows it is NOT (e.g. "the other 860 lines load")
  unknown: z.array(z.string()), // missing facts that matter
})

// Appended Dec 2026: install_failure (a new install that never worked is not a regression), client_crash
// (the Priority client itself crashes), client_parity (works in the Windows client, not in Web).
export const FAILURE_SHAPES = ['partial', 'total_after_change', 'single_user', 'intermittent', 'performance', 'unknown', 'install_failure', 'client_crash', 'client_parity'] as const

export const LiveAnalysis = z.object({
  grid: z.object({ what: Slot, where: Slot, when: Slot, extent: Slot }),
  area: z.object({
    primary: z.enum(TAXONOMY),
    secondary: z.enum(TAXONOMY).nullable(),
    confidence: z.enum(['high', 'medium', 'low']),
    evidence: z.array(z.string()).max(5), // phrases from the ticket that drove the area
  }),
  failureShape: z.enum(FAILURE_SHAPES),
  hypotheses: z
    .array(
      z.object({
        title: z.string(),
        explainsExtent: z.string(), // why the failing part fails AND why the passing part passes
        check: z.string(), // the one check that confirms or refutes it
        expected: z.string(), // what the check shows if this hypothesis is right
        sourceIds: z.array(z.string()),
      }),
    )
    .max(4),
  reproduce: z.object({
    setup: z.string(),
    steps: z.array(z.object({ text: z.string(), expected: z.string() })).min(1).max(6),
  }),
  questions: z.array(z.object({ question: z.string(), discriminates: z.string() })).max(3),
  customerSteps: z.array(z.string()).max(6),
  customerReply: z.string(),
})
export type LiveAnalysis = z.infer<typeof LiveAnalysis>

/** Area classification with confidence (rules). Producer: detect.ts `classify`. */
export type Classification = {
  primary: (typeof TAXONOMY)[number] | null
  secondary: (typeof TAXONOMY)[number] | null
  confidence: 'high' | 'medium' | 'low'
  evidence: string[]
}
