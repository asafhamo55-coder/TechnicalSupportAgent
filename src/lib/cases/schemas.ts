import { z } from 'zod'

export const NewCaseInput = z.object({
  body: z.string().trim().min(10), // no upper limit: whole email threads are welcome
  priorityVersion: z.string().regex(/^\d{2}\.\d$/).optional(),
  deployment: z.enum(['cloud', 'onprem', 'unknown']).default('unknown'),
  interface: z.enum(['web', 'windows', 'unknown']).default('unknown'),
  label: z.string().max(80).optional(),
  locale: z.enum(['he', 'en']),
})
export type NewCaseInput = z.infer<typeof NewCaseInput>

export const CloseDraft = z.object({
  outcome: z.enum(['resolved', 'unresolved']),
  rootCause: z.string(),
  fixThatWorked: z.string(),
  category: z.string(),
  priorityVersion: z.string().nullable(),
  interface: z.enum(['web', 'windows', 'cloud', 'any']),
  title: z.string(),
})
export type CloseDraft = z.infer<typeof CloseDraft>

export const StepOutcome = z.enum(['tried', 'worked', 'failed'])
export type StepOutcome = z.infer<typeof StepOutcome>
