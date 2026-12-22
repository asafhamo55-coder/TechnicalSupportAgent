import { Diagnosis, Explanation, ExplanationSubmission, TAXONOMY, isTaxonomyKey, type DiagnosisCause, type DiagnosisStep } from './schemas'
import { sourceHost } from './explain'
import { OFFICIAL_PRIORITY_HOSTS, disallowedLinks } from './reply-links'

const LIKELIHOOD_ORDER: DiagnosisCause['likelihood'][] = ['unlikely', 'possible', 'likely', 'very_likely']

/**
 * Drops source ids that were not retrieved, labels uncited steps as agent reasoning,
 * and caps the likelihood of a cause that cites nothing at `possible`.
 */
export function enforceCitations(d: Diagnosis, retrievedIds: Set<string>): Diagnosis {
  const fixStep = (s: DiagnosisStep): DiagnosisStep => {
    const sourceIds = s.sourceIds.filter((id) => retrievedIds.has(id))
    // A quote is only shown when its source is real; an unverifiable quote is dropped.
    if (sourceIds.length === 0) {
      const { quote: _dropped, ...rest } = s
      return { ...rest, sourceIds, agentReasoning: true }
    }
    return { ...s, sourceIds }
  }
  return {
    ...d,
    reproduce: d.reproduce.map(fixStep),
    causes: d.causes.map((c) => {
      const confirm = c.confirm.map(fixStep)
      const fix = c.fix.map(fixStep)
      const cited = [...confirm, ...fix].some((s) => s.sourceIds.length > 0)
      const likelihood =
        !cited && LIKELIHOOD_ORDER.indexOf(c.likelihood) > LIKELIHOOD_ORDER.indexOf('possible') ? 'possible' : c.likelihood
      return { ...c, confirm, fix, likelihood }
    }),
    ...(d.explain ? { explain: enforceExplainCitations(d.explain, retrievedIds) } : {}),
  }
}

/**
 * Same rule for the plain-language layer: unknown knowledge ids are dropped, every web page a step
 * relies on is listed in `webSources`, and an explanation that cites nothing (no knowledge item, no
 * web page) cannot claim `high` confidence.
 */
export function enforceExplainCitations(e: Explanation, retrievedIds: Set<string>): Explanation {
  const fixWalkthrough = e.fixWalkthrough.map((s) => ({ ...s, sourceIds: s.sourceIds.filter((id) => retrievedIds.has(id)) }))
  const customerQuestions = e.customerQuestions?.map((q) => ({ ...q, sourceIds: q.sourceIds.filter((id) => retrievedIds.has(id)) }))
  const webSources = [...e.webSources]
  const known = new Set(webSources.map((w) => w.url))
  for (const url of [...fixWalkthrough, ...(customerQuestions ?? [])].flatMap((s) => s.sourceUrls)) {
    if (known.has(url)) continue
    known.add(url)
    webSources.push({ title: sourceHost(url), url })
  }
  const cited = webSources.length > 0 || fixWalkthrough.some((s) => s.sourceIds.length > 0)
  const confidence = !cited && e.confidence === 'high' ? 'medium' : e.confidence
  return { ...e, fixWalkthrough, ...(customerQuestions ? { customerQuestions } : {}), webSources, confidence }
}

/** `warnings`: accepted, but worth improving (e.g. fix steps without a source); sent back to Claude. */
export type DiagnosisSubmissionResult = { ok: true; diagnosis: Diagnosis; warnings: string[] } | { ok: false; error: string }

/**
 * Validates a diagnosis submitted by Claude through the MCP connector, then enforces citations
 * against the ids that were actually retrieved for this case. Errors are written for Claude to read
 * and correct its submission.
 */
export function parseDiagnosisSubmission(raw: unknown, retrievedIds: Set<string>): DiagnosisSubmissionResult {
  const parsed = Diagnosis.safeParse(raw)
  if (!parsed.success) return { ok: false, error: `Invalid diagnosis: ${describeIssues(parsed.error.issues)}` }
  if (parsed.data.reproduce.length === 0) {
    return { ok: false, error: 'Invalid diagnosis: reproduce: add at least one step that reproduces the issue (it comes first)' }
  }
  if (!isTaxonomyKey(parsed.data.category)) {
    return {
      ok: false,
      error: `Invalid diagnosis: category: "${parsed.data.category}" is not one of ${TAXONOMY.join(', ')}`,
    }
  }
  // The stored schema drops a malformed `explain` so old rows keep rendering; a new submission must
  // carry a valid one, so it is checked strictly here and the errors are sent back to Claude.
  const rawExplain = typeof raw === 'object' && raw !== null ? (raw as { explain?: unknown }).explain : undefined
  if (rawExplain === undefined) {
    return {
      ok: false,
      error:
        'Invalid diagnosis: explain: add the plain-language explanation (plainWords, whyItHappens, fixWalkthrough, howToKnowItWorked, terms, confidence, ifItDidntWork, customerReply, customerReplyAlt, webSources, and customerQuestions / tryIt when they apply), written for a non-technical reader',
    }
  }
  const explain = ExplanationSubmission.safeParse(rawExplain)
  if (!explain.success) return { ok: false, error: `Invalid diagnosis: ${describeIssues(explain.error.issues, ['explain'])}` }
  const linkError =
    customerReplyLinkError(explain.data.customerReply.text) ??
    (explain.data.customerReplyAlt ? customerReplyLinkError(explain.data.customerReplyAlt.text, 'explain.customerReplyAlt.text') : null)
  if (linkError) return { ok: false, error: linkError }
  const diagnosis = enforceCitations({ ...parsed.data, explain: explain.data }, retrievedIds)
  return { ok: true, diagnosis, warnings: citationWarnings(diagnosis) }
}

/**
 * The customer reply goes to the customer as-is, so it may only link to official Priority pages: a
 * link from third-party reference text (a partner site, a forum, a chat) could be planted there.
 */
export function customerReplyLinkError(text: string, field = 'explain.customerReply.text'): string | null {
  const bad = disallowedLinks(text)
  if (bad.length === 0) return null
  return `Invalid diagnosis: ${field}: remove ${bad.length === 1 ? 'this link' : 'these links'} (${bad.join(', ')}). The customer reply may only link to official Priority pages (${OFFICIAL_PRIORITY_HOSTS.join(', ')}); list any other page you relied on in explain.webSources instead, then call save_diagnosis again.`
}

/**
 * Fix steps that cite nothing (after unknown ids are dropped). Not an error: some steps really are
 * reasoning. The technician sees them flagged; Claude is told so it can cite a source when one exists.
 */
export function citationWarnings(d: Diagnosis): string[] {
  const steps = (d.explain?.fixWalkthrough ?? []).flatMap((s, i) => (s.sourceIds.length === 0 && s.sourceUrls.length === 0 ? [i + 1] : []))
  if (steps.length === 0) return []
  return [
    `Warning: explain.fixWalkthrough step${steps.length === 1 ? '' : 's'} ${steps.join(', ')} cite${steps.length === 1 ? 's' : ''} no source (no sourceIds from search results and no sourceUrls), so the technician sees ${steps.length === 1 ? 'it' : 'them'} as unverified. If a knowledge item or an official Priority page supports ${steps.length === 1 ? 'it' : 'them'}, add the citation (prefer official sources, and the exact page in explain.webSources) and call save_diagnosis again.`,
  ]
}

function describeIssues(issues: { path: PropertyKey[]; message: string }[], prefix: PropertyKey[] = []): string {
  return issues
    .map((i) => {
      const path = [...prefix, ...i.path]
      return `${path.length ? path.map(String).join('.') : '(root)'}: ${i.message}`
    })
    .join('; ')
}
