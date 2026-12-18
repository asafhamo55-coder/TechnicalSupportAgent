/**
 * The home screen's "what now" grouping. Pure: the loader (./load.ts) fetches rows, this decides
 * which open case goes where and what its next step is.
 */

export type CaseStatusValue = 'open' | 'diagnosing' | 'resolved' | 'unresolved'

/** Statuses that still need work (closing a case sets resolved / unresolved). */
export const isOpenStatus = (s: string): boolean => s === 'open' || s === 'diagnosing'

export type DashCaseRow = { id: string; created_at: string; title: string | null; body: string; status: CaseStatusValue }
export type DashDiagnosisRow = { id: string; case_id: string; created_at: string }
export type DashFeedbackRow = { case_id: string; diagnosis_id: string; outcome: 'tried' | 'worked' | 'failed'; created_at: string }

/**
 * analyze: no diagnosis yet, Claude has to look at it.
 * try: diagnosed, nothing tried yet.
 * continue: some steps tried, none worked.
 * save: a step worked; the fix is ready to be saved.
 */
export type NextStep = 'analyze' | 'try' | 'continue' | 'save'

export type DashItem = {
  id: string
  title: string
  status: CaseStatusValue
  createdAt: string
  /** Latest of: case created, diagnosis saved, step ticked. */
  lastActivity: string
  nextStep: NextStep
  /** Steps marked on the latest diagnosis. */
  tried: number
  worked: number
}

export type Dashboard = {
  /** Diagnosed open cases, most recently touched first. */
  inProgress: DashItem[]
  /** Open cases Claude has not analysed yet, newest first. */
  waiting: DashItem[]
  /** Subset of inProgress where a step worked: the fix can be saved. */
  readyToSave: DashItem[]
}

const later = (a: string, b: string) => (Date.parse(b) > Date.parse(a) ? b : a)

export function caseTitle(c: Pick<DashCaseRow, 'title' | 'body'>): string {
  return (c.title?.trim() || c.body.trim().split('\n')[0]).slice(0, 120)
}

export function buildDashboard(cases: DashCaseRow[], diagnoses: DashDiagnosisRow[], feedback: DashFeedbackRow[]): Dashboard {
  const latest = new Map<string, DashDiagnosisRow>()
  for (const d of diagnoses) {
    const cur = latest.get(d.case_id)
    if (!cur || Date.parse(d.created_at) > Date.parse(cur.created_at)) latest.set(d.case_id, d)
  }

  const items: DashItem[] = cases
    .filter((c) => isOpenStatus(c.status))
    .map((c) => {
      const d = latest.get(c.id)
      const fb = d ? feedback.filter((f) => f.case_id === c.id && f.diagnosis_id === d.id) : []
      const worked = fb.filter((f) => f.outcome === 'worked').length
      let lastActivity = c.created_at
      if (d) lastActivity = later(lastActivity, d.created_at)
      for (const f of fb) lastActivity = later(lastActivity, f.created_at)
      const nextStep: NextStep = !d ? 'analyze' : worked > 0 ? 'save' : fb.length > 0 ? 'continue' : 'try'
      return { id: c.id, title: caseTitle(c), status: c.status, createdAt: c.created_at, lastActivity, nextStep, tried: fb.length, worked }
    })

  const byRecent = (key: 'lastActivity' | 'createdAt') => (a: DashItem, b: DashItem) => Date.parse(b[key]) - Date.parse(a[key])
  const inProgress = items.filter((i) => i.nextStep !== 'analyze').sort(byRecent('lastActivity'))
  const waiting = items.filter((i) => i.nextStep === 'analyze').sort(byRecent('createdAt'))
  return { inProgress, waiting, readyToSave: inProgress.filter((i) => i.nextStep === 'save') }
}
