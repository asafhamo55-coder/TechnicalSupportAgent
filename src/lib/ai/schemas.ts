import { z } from 'zod'

export const TAXONOMY = [
  'email',
  'printing',
  'privileges',
  'bpm',
  'interfaces',
  'installation',
  'database',
  'licensing',
  'performance',
  'upgrades',
  'login',
  'api',
  'tts',
  'backup',
  'tax_authority',
  'mobile',
  'web_interface',
  'reports',
  'hardware_cloud',
  'payments',
  'other',
] as const

export type TaxonomyKey = (typeof TAXONOMY)[number]

export function isTaxonomyKey(v: string): v is TaxonomyKey {
  return (TAXONOMY as readonly string[]).includes(v)
}

const Step = z.object({ text: z.string(), sourceIds: z.array(z.string()), agentReasoning: z.boolean() })

const Cause = z.object({
  title: z.string(),
  likelihood: z.enum(['very_likely', 'likely', 'possible', 'unlikely']),
  why: z.string(),
  confirm: z.array(Step).min(1),
  fix: z.array(Step).min(1),
})

export const Diagnosis = z.object({
  category: z.string(), // one of TAXONOMY keys; normalized to 'other' after parsing if not
  summary: z.string(),
  needFromCustomer: z.array(z.object({ question: z.string(), why: z.string() })),
  causes: z.array(Cause).min(1).max(5),
  recommendations: z.array(
    z.object({ kind: z.enum(['reply_draft', 'preventive', 'pattern', 'other']), text: z.string() }),
  ),
  customerReplyDraft: z.string(),
})

export type Diagnosis = z.infer<typeof Diagnosis>
export type DiagnosisStep = z.infer<typeof Step>
export type DiagnosisCause = z.infer<typeof Cause>
