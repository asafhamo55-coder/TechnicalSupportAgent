// Helpers for *.int.test.ts only (local Supabase). Not imported by app code.
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from './admin'
import { publicSupabaseEnv } from './env'

export type TestUser = { id: string; email: string; client: SupabaseClient }

/** Creates a confirmed user via the admin API and returns a client signed in as them. */
export async function createTestUser(): Promise<TestUser> {
  const admin = createAdminClient()
  const email = `int-${randomUUID()}@example.test`
  const password = `pw-${randomUUID()}`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user) throw error ?? new Error('createUser returned no user')

  const { url, anonKey } = publicSupabaseEnv()
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const signIn = await client.auth.signInWithPassword({ email, password })
  if (signIn.error) throw signIn.error
  return { id: data.user.id, email, client }
}

/** Deletes test users; their rows go with them (owner_id ... on delete cascade). */
export async function deleteTestUsers(...users: (TestUser | undefined)[]) {
  const admin = createAdminClient()
  for (const u of users) if (u) await admin.auth.admin.deleteUser(u.id)
}
