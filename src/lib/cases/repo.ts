import type { SupabaseClient } from '@supabase/supabase-js'
import { Diagnosis } from '@/lib/ai/schemas'
import type { RetrievedItem } from '@/lib/knowledge/types'
import type { CloseDraft, NewCaseInput, StepOutcome } from './schemas'
import type { StepFeedback } from './prefill'

/**
 * Case persistence. Every function takes the client and the owner id so the same code serves
 * the signed-in UI (user client, RLS) and the Claude connector (service role + OWNER_USER_ID).
 */
export type Ctx = { db: SupabaseClient; ownerId: string }

export type CaseRow = {
  id: string
  created_at: string
  title: string | null
  body: string
  label: string | null
  priority_version: string | null
  deployment: string | null
  interface: string | null
  category: string | null
  status: 'open' | 'diagnosing' | 'resolved' | 'unresolved'
  locale: 'he' | 'en'
  closed_at: string | null
  /** Last "Open in Claude" click (migration 0010). Missing before the migration is applied. */
  opened_in_claude_at?: string | null
}

export type CaseDetail = CaseRow & {
  diagnosis: { id: string; created_at: string; result: Diagnosis; retrievedIds: string[] } | null
  feedback: StepFeedback[]
  sources: RetrievedItem[]
  /** Screenshots attached to the case (images live in the private `case-attachments` bucket). */
  attachmentCount?: number
}

const firstLine = (body: string) => body.trim().split('\n')[0].slice(0, 120)

export async function insertCase({ db, ownerId }: Ctx, input: NewCaseInput): Promise<{ caseId: string }> {
  const { data, error } = await db
    .from('cases')
    .insert({
      owner_id: ownerId,
      title: firstLine(input.body),
      body: input.body,
      label: input.label ?? null,
      priority_version: input.priorityVersion ?? null,
      deployment: input.deployment,
      interface: input.interface,
      locale: input.locale,
      status: 'open',
    })
    .select('id')
    .single()
  if (error) throw error
  return { caseId: data.id as string }
}

/** Stamps the case as just opened in claude.ai. */
export async function markOpenedInClaude({ db }: Ctx, caseId: string, at: string = new Date().toISOString()): Promise<void> {
  const { error } = await db.from('cases').update({ opened_in_claude_at: at }).eq('id', caseId)
  if (error) throw error
}

export async function getCaseDetail({ db }: Ctx, caseId: string): Promise<CaseDetail | null> {
  const { data: c, error } = await db.from('cases').select('*').eq('id', caseId).maybeSingle()
  if (error) throw error
  if (!c) return null
  const { data: d, error: dErr } = await db
    .from('diagnoses')
    .select('id, created_at, result, retrieved_ids')
    .eq('case_id', caseId)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (dErr) throw dErr
  const parsed = d ? Diagnosis.safeParse(d.result) : null
  const diagnosis = d && parsed?.success ? { id: d.id as string, created_at: d.created_at as string, result: parsed.data, retrievedIds: (d.retrieved_ids ?? []) as string[] } : null

  let feedback: StepFeedback[] = []
  let sources: RetrievedItem[] = []
  if (diagnosis) {
    const { data: fb, error: fbErr } = await db
      .from('step_feedback')
      .select('cause_index, step_index, outcome')
      .eq('diagnosis_id', diagnosis.id)
    if (fbErr) throw fbErr
    feedback = (fb ?? []).map((r) => ({ causeIndex: r.cause_index, stepIndex: r.step_index, outcome: r.outcome }))
    sources = await knowledgeRefs({ db, ownerId: '' }, diagnosis.retrievedIds)
  }
  const { count: attachmentCount, error: aErr } = await db
    .from('case_attachments')
    .select('id', { count: 'exact', head: true })
    .eq('case_id', caseId)
  if (aErr) throw aErr
  return { ...(c as CaseRow), diagnosis, feedback, sources, attachmentCount: attachmentCount ?? 0 }
}

export async function knowledgeRefs({ db }: Ctx, ids: string[]): Promise<RetrievedItem[]> {
  if (ids.length === 0) return []
  const { data, error } = await db
    .from('knowledge_items')
    .select('id, title, source_url, trust_tier, doc_type, updated_at, priority_versions, case_id, body, source_key')
    .in('id', ids)
  if (error) throw error
  return (data ?? []).map((i) => ({
    itemId: i.id,
    title: i.title,
    sourceUrl: i.source_url,
    trustTier: i.trust_tier,
    docType: i.doc_type,
    updatedAt: i.updated_at,
    priorityVersions: i.priority_versions ?? [],
    snippet: String(i.body ?? '').slice(0, 300),
    caseId: i.case_id,
    sourceKey: i.source_key ?? null,
  }))
}

export async function existingKnowledgeIds({ db }: Ctx, ids: string[]): Promise<Set<string>> {
  const uuids = ids.filter((i) => /^[0-9a-f-]{36}$/i.test(i))
  if (uuids.length === 0) return new Set()
  const { data, error } = await db.from('knowledge_items').select('id').in('id', uuids)
  if (error) throw error
  return new Set((data ?? []).map((r) => r.id as string))
}

export async function getKnowledgeItem({ db }: Ctx, id: string) {
  const { data, error } = await db
    .from('knowledge_items')
    .select('id, title, source_url, trust_tier, doc_type, updated_at, priority_versions, category, language, body, case_id')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function saveDiagnosis(
  { db, ownerId }: Ctx,
  caseId: string,
  diagnosis: Diagnosis,
  retrievedIds: string[],
): Promise<{ diagnosisId: string }> {
  const { data, error } = await db
    .from('diagnoses')
    .insert({ owner_id: ownerId, case_id: caseId, status: 'ready', result: diagnosis, retrieved_ids: retrievedIds, model: 'claude.ai' })
    .select('id')
    .single()
  if (error) throw error
  const { error: cErr } = await db.from('cases').update({ category: diagnosis.category }).eq('id', caseId)
  if (cErr) throw cErr
  return { diagnosisId: data.id as string }
}

/** Sets (or clears, when outcome is null) the feedback on one fix step of the case's latest diagnosis. */
export async function setStepFeedback(
  ctx: Ctx,
  input: { caseId: string; causeIndex: number; stepIndex: number; outcome: StepOutcome | null },
): Promise<void> {
  const detail = await getCaseDetail(ctx, input.caseId)
  if (!detail?.diagnosis) throw new Error(`Case ${input.caseId} has no diagnosis`)
  const key = { diagnosis_id: detail.diagnosis.id, cause_index: input.causeIndex, step_index: input.stepIndex }
  const { error: delErr } = await ctx.db.from('step_feedback').delete().match(key)
  if (delErr) throw delErr
  if (input.outcome === null) return
  const { error } = await ctx.db
    .from('step_feedback')
    .insert({ ...key, owner_id: ctx.ownerId, case_id: input.caseId, outcome: input.outcome })
  if (error) throw error
}

export async function markClosed({ db }: Ctx, caseId: string, draft: CloseDraft, closedAt: string): Promise<void> {
  const { error } = await db
    .from('cases')
    .update({ status: draft.outcome, closed_at: closedAt, category: draft.category })
    .eq('id', caseId)
  if (error) throw error
}

export async function listCases(
  { db }: Ctx,
  filter: { status?: string; category?: string; query?: string } = {},
): Promise<CaseRow[]> {
  let q = db.from('cases').select('*').order('created_at', { ascending: false }).limit(200)
  if (filter.status) q = q.eq('status', filter.status)
  if (filter.category) q = q.eq('category', filter.category)
  if (filter.query) {
    const term = filter.query.replace(/[%,()]/g, ' ').trim()
    if (term) q = q.or(`title.ilike.%${term}%,body.ilike.%${term}%,label.ilike.%${term}%`)
  }
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as CaseRow[]
}

export async function loadPlaybookBodies({ db }: Ctx): Promise<string> {
  const { data, error } = await db.from('knowledge_items').select('title, body').eq('doc_type', 'playbook')
  if (error) throw error
  return (data ?? []).map((p) => `## ${p.title}\n\n${p.body}`).join('\n\n')
}
