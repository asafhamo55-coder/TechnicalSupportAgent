import { cookies } from 'next/headers'
import { createServerClient as createSsrServerClient } from '@supabase/ssr'
import { publicSupabaseEnv } from './env'

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Acts as the signed-in user (session from cookies); RLS applies.
 * Async because `cookies()` is async in Next.js 15.
 */
export async function createServerClient() {
  const { url, anonKey } = publicSupabaseEnv()
  const cookieStore = await cookies()
  return createSsrServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options)
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The middleware refreshes the session, so this is safe to ignore.
        }
      },
    },
  })
}
