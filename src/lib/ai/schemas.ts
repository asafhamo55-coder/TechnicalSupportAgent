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
  // Added Dec 2026 (appended, so saved cases keep their keys).
  'form_design',
  'procedures',
  'inventory',
  'invoicing',
  'browser_extension',
  'office_export',
  'other',
] as const

export type TaxonomyKey = (typeof TAXONOMY)[number]

export function isTaxonomyKey(v: string): v is TaxonomyKey {
  return (TAXONOMY as readonly string[]).includes(v)
}

const Step = z.object({
  text: z.string(),
  sourceIds: z.array(z.string()),
  agentReasoning: z.boolean(),
  /** Short verbatim passage from the cited source that this step relies on. */
  quote: z.string().optional(),
})

const Cause = z.object({
  title: z.string(),
  likelihood: z.enum(['very_likely', 'likely', 'possible', 'unlikely']),
  why: z.string(),
  confirm: z.array(Step).min(1),
  fix: z.array(Step).min(1),
})

/** A public web page (e.g. Priority's official documentation) Claude read and relied on. */
const HttpUrl = z
  .string()
  .url()
  .refine((u) => /^https?:\/\//i.test(u), { message: 'must be an http(s) URL' })

export const WebSource = z.object({ title: z.string().min(1), url: HttpUrl })

/** One click-by-click step for a non-technical reader. */
const WalkthroughStep = z.object({
  /** What to do, in plain words: the exact Priority screen, menu, field and value. */
  action: z.string().min(1),
  /** Where it is in Priority: the menu path or screen name, verbatim (e.g. "System Management > … > Mail Options"). */
  where: z.string().optional(),
  /** What you should see after this step. */
  expect: z.string().optional(),
  /** Knowledge-base itemIds this step relies on (enforced like other steps). */
  sourceIds: z.array(z.string()).default([]),
  /** Public web pages this step relies on; each also belongs in `webSources`. */
  sourceUrls: z.array(HttpUrl).default([]),
})

const Term = z.object({ term: z.string().min(1), meaning: z.string().min(1) })

/** A question the customer asked in the ticket, answered in plain words. */
const CustomerQuestion = z.object({
  /** The customer's own question, verbatim or close to it. */
  question: z.string().min(1),
  /** Short, plain answer; a best guess says so. */
  answer: z.string().min(1),
  /** Knowledge-base itemIds the answer relies on (enforced like other steps). */
  sourceIds: z.array(z.string()).default([]),
  /** Public web pages the answer relies on; each also belongs in `webSources`. */
  sourceUrls: z.array(HttpUrl).default([]),
})

/** A ready-to-run test (a command or HTTP request with placeholders, never real secrets). */
const TryIt = z.object({
  /** What this test does. */
  label: z.string().min(1),
  /** The command or request, e.g. a curl GET with TOKEN / SERVER / COMPANY placeholders. */
  code: z.string().min(1),
  /** What you see when it works. */
  success: z.string().min(1),
  /** What each failure means. */
  failure: z.string().optional(),
})

const CUSTOMER_QUESTIONS_MAX = 8
const TRY_IT_MAX = 5

export const CONFIDENCE = ['high', 'medium', 'low'] as const

/**
 * The plain-language layer: what is going on and how to fix it, written for a non-technical reader.
 * Shown first on the case page; the technical diagnosis collapses below it.
 */
export const ExplanationSubmission = z.object({
  /** 2–4 sentences, no jargon: what is going on. */
  plainWords: z.string().min(1),
  /** The underlying cause, in simple terms. */
  whyItHappens: z.string().min(1),
  /** Numbered click-by-click fix, each step naming the exact Priority screen / menu / field. */
  fixWalkthrough: z.array(WalkthroughStep).min(1).max(15),
  /** How to know the fix worked. */
  howToKnowItWorked: z.string().min(1),
  /** Short glossary for every Priority / technical term used above. */
  terms: z.array(Term).max(15).default([]),
  confidence: z.enum(CONFIDENCE),
  /** One sentence on why this confidence. */
  confidenceWhy: z.string().optional(),
  /** If the fix did not work: what to check next, in order. */
  ifItDidntWork: z.array(z.string().min(1)).min(1).max(5),
  /** Ready-to-send message to the customer, in the ticket's language. */
  customerReply: z.object({ language: z.string().min(2), text: z.string().min(1) }),
  /**
   * The same reply in the other of Hebrew / English, so the technician can send either. Optional:
   * diagnoses saved before it existed (and tickets in a third language) have none.
   */
  customerReplyAlt: z.object({ language: z.string().min(2), text: z.string().min(1) }).optional(),
  /** Public pages (found by web search when the knowledge base was thin) that the explanation relies on. */
  webSources: z.array(WebSource).max(10).default([]),
  /** Answers to the questions the customer asked in the ticket. Optional: older diagnoses have none. */
  customerQuestions: z.array(CustomerQuestion).max(CUSTOMER_QUESTIONS_MAX).optional(),
  /** Ready-to-run tests (commands / HTTP requests). Optional: older diagnoses have none. */
  tryIt: z.array(TryIt).max(TRY_IT_MAX).optional(),
})

/**
 * The explanation as stored. ExplanationSubmission checks a new submission strictly (errors go back to
 * Claude); here a malformed optional section (customerQuestions, tryIt) is dropped rather than hiding
 * the rest of the explanation.
 */
export const Explanation = ExplanationSubmission.extend({
  customerQuestions: ExplanationSubmission.shape.customerQuestions.catch(undefined),
  tryIt: ExplanationSubmission.shape.tryIt.catch(undefined),
})

export const Diagnosis = z.object({
  category: z.string(), // one of TAXONOMY keys; normalized to 'other' after parsing if not
  summary: z.string(),
  // 1 · reproduce → 2 · pinpoint (causes) → 3 · guide the customer. Defaults keep older saved diagnoses readable;
  // new submissions must include reproduce steps (checked in parseDiagnosisSubmission).
  reproduce: z.array(Step).default([]),
  needFromCustomer: z.array(z.object({ question: z.string(), why: z.string() })),
  causes: z.array(Cause).min(1).max(5),
  recommendations: z.array(
    z.object({ kind: z.enum(['reply_draft', 'preventive', 'pattern', 'other']), text: z.string() }),
  ),
  customerReplyDraft: z.string(),
  /** Step-by-step instructions written for the end customer. */
  customerSteps: z.array(z.string()).default([]),
  /**
   * Plain-language layer. Optional so diagnoses saved before it existed still render; new submissions
   * must include it (checked in parseDiagnosisSubmission). A malformed stored value is dropped rather
   * than hiding the whole diagnosis.
   */
  explain: Explanation.optional().catch(undefined),
})

export type Diagnosis = z.infer<typeof Diagnosis>
export type Explanation = z.infer<typeof Explanation>
export type WalkthroughStep = z.infer<typeof WalkthroughStep>
export type ExplainTerm = z.infer<typeof Term>
export type CustomerQuestion = z.infer<typeof CustomerQuestion>
export type TryIt = z.infer<typeof TryIt>
export type WebSource = z.infer<typeof WebSource>
export type Confidence = (typeof CONFIDENCE)[number]
export type DiagnosisStep = z.infer<typeof Step>
export type DiagnosisCause = z.infer<typeof Cause>
