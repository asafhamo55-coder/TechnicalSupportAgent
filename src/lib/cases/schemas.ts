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

/**
 * Close-case draft, captured KCS-style: Issue (customer's words) · Environment · Cause (`rootCause`) ·
 * Cause test · Resolution (`fixThatWorked`, customer-facing) · Internal resolution (engineer-only).
 * The KCS fields default to '' so older callers and closures still validate.
 */
export const CloseDraft = z.object({
  outcome: z.enum(['resolved', 'unresolved']),
  rootCause: z.string(),
  fixThatWorked: z.string(),
  category: z.string(),
  priorityVersion: z.string().nullable(),
  interface: z.enum(['web', 'windows', 'cloud', 'any']),
  title: z.string(),
  /** The problem in the customer's own words. */
  issue: z.string().default(''),
  /** Facts true before and after the fix: version, deployment, interface, module. */
  environment: z.string().default(''),
  /** How to confirm this cause applies. */
  causeTest: z.string().default(''),
  /** Engineer-only steps (never sent to the customer). */
  internalResolution: z.string().default(''),
})
export type CloseDraft = z.infer<typeof CloseDraft>

export const StepOutcome = z.enum(['tried', 'worked', 'failed'])
export type StepOutcome = z.infer<typeof StepOutcome>
