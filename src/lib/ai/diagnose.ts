import { Diagnosis, TAXONOMY, isTaxonomyKey, type DiagnosisCause, type DiagnosisStep } from './schemas'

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
  }
}

export type DiagnosisSubmissionResult = { ok: true; diagnosis: Diagnosis } | { ok: false; error: string }

/**
 * Validates a diagnosis submitted by Claude through the MCP connector, then enforces citations
 * against the ids that were actually retrieved for this case. Errors are written for Claude to read
 * and correct its submission.
 */
export function parseDiagnosisSubmission(raw: unknown, retrievedIds: Set<string>): DiagnosisSubmissionResult {
  const parsed = Diagnosis.safeParse(raw)
  if (!parsed.success) {
    const error = parsed.error.issues
      .map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`)
      .join('; ')
    return { ok: false, error: `Invalid diagnosis: ${error}` }
  }
  if (parsed.data.reproduce.length === 0) {
    return { ok: false, error: 'Invalid diagnosis: reproduce: add at least one step that reproduces the issue (it comes first)' }
  }
  if (!isTaxonomyKey(parsed.data.category)) {
    return {
      ok: false,
      error: `Invalid diagnosis: category: "${parsed.data.category}" is not one of ${TAXONOMY.join(', ')}`,
    }
  }
  return { ok: true, diagnosis: enforceCitations(parsed.data, retrievedIds) }
}
