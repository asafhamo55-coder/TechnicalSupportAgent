import type { SupabaseClient } from '@supabase/supabase-js'
import { buildDashboard, type DashCaseRow, type DashDiagnosisRow, type DashFeedbackRow, type Dashboard } from './dashboard'

export type HomeData = Dashboard & { knowledgeDocs: number; verifiedFixes: number }

/**
 * Reads what the home screen needs as the signed-in user (RLS scopes every row to the owner).
 * Open cases are capped at 50: more than that is a list job, and the Cases page has it.
 */
export async function loadHome(db: SupabaseClient): Promise<HomeData> {
  const { data: cases, error } = await db
    .from('cases')
    .select('id, created_at, title, body, status')
    .in('status', ['open', 'diagnosing'])
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  const ids = (cases ?? []).map((c) => c.id as string)

  const [diagnoses, feedback, docs, fixes] = await Promise.all([
    ids.length
      ? db.from('diagnoses').select('id, case_id, created_at').eq('status', 'ready').in('case_id', ids)
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? db.from('step_feedback').select('case_id, diagnosis_id, outcome, created_at').in('case_id', ids)
      : Promise.resolve({ data: [], error: null }),
    db.from('knowledge_items').select('id', { count: 'exact', head: true }),
    db
      .from('knowledge_items')
      .select('id', { count: 'exact', head: true })
      .eq('doc_type', 'verified_fix')
      .eq('trust_tier', 'verified'),
  ])
  for (const r of [diagnoses, feedback, docs, fixes]) if (r.error) throw r.error

  return {
    ...buildDashboard(
      (cases ?? []) as DashCaseRow[],
      (diagnoses.data ?? []) as DashDiagnosisRow[],
      (feedback.data ?? []) as DashFeedbackRow[],
    ),
    knowledgeDocs: docs.count ?? 0,
    verifiedFixes: fixes.count ?? 0,
  }
}
