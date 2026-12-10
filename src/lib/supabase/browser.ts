import { createBrowserClient as createSsrBrowserClient } from '@supabase/ssr'
import { publicSupabaseEnv } from './env'

/** Supabase client for Client Components. Uses the anon key; RLS applies. */
export function createBrowserClient() {
  const { url, anonKey } = publicSupabaseEnv()
  return createSsrBrowserClient(url, anonKey)
}
