'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { requireAllowedUser } from '@/lib/auth/allowed'
import * as repo from './repo'
import { confirmClose } from './service'
import { CloseDraft, NewCaseInput, StepOutcome } from './schemas'

async function userCtx(): Promise<repo.Ctx> {
  const db = await createServerClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  return { db, ownerId: requireAllowedUser(user) }
}

export type CreateCaseState = { error?: string }

export async function createCaseAction(_prev: CreateCaseState, form: FormData): Promise<CreateCaseState> {
  const blank = (k: string) => {
    const v = String(form.get(k) ?? '').trim()
    return v === '' ? undefined : v
  }
  const parsed = NewCaseInput.safeParse({
    body: form.get('body'),
    priorityVersion: blank('priorityVersion'),
    deployment: blank('deployment'),
    interface: blank('interface'),
    label: blank('label'),
    locale: form.get('locale'),
  })
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.path.join('.')).join(', ') }
  const { caseId } = await repo.insertCase(await userCtx(), parsed.data)
  redirect(`/${parsed.data.locale}/cases/${caseId}`)
}

export async function stepFeedbackAction(input: {
  caseId: string
  causeIndex: number
  stepIndex: number
  outcome: StepOutcome | null
}): Promise<void> {
  const outcome = input.outcome === null ? null : StepOutcome.parse(input.outcome)
  await repo.setStepFeedback(await userCtx(), { ...input, outcome })
  revalidatePath('/[locale]/cases/[id]', 'page')
}

export async function closeCaseAction(caseId: string, draft: unknown): Promise<{ error?: string }> {
  const parsed = CloseDraft.safeParse(draft)
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.path.join('.')).join(', ') }
  await confirmClose(await userCtx(), caseId, parsed.data)
  revalidatePath('/[locale]/cases', 'layout')
  return {}
}
