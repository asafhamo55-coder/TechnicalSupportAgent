/** Reads a required env var or throws a clear configuration error. */
export function requireEnv(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing required environment variable ${name}`)
  return value
}

// Next.js inlines NEXT_PUBLIC_* only for literal `process.env.X` accesses,
// so each var is read explicitly here.
export function publicSupabaseEnv() {
  return {
    url: requireEnv('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  }
}
