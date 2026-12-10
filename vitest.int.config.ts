import { execSync } from 'node:child_process'
import path from 'node:path'
import { defineConfig } from 'vitest/config'

/**
 * Integration tests run against the local Supabase stack (`supabase start`).
 * Connection settings come from `supabase status -o env` (the local stack).
 * `.env.local` is deliberately NOT read, so tests can never hit a hosted project.
 * CI may override with explicit process env vars.
 */
function localSupabaseEnv(): Record<string, string> {
  try {
    const out = execSync('supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 10_000 })
    const vars = Object.fromEntries(
      out
        .split('\n')
        .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/))
        .filter((m): m is RegExpMatchArray => m !== null)
        .map((m) => [m[1], m[2]]),
    )
    return {
      NEXT_PUBLIC_SUPABASE_URL: vars.API_URL ?? '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: vars.ANON_KEY ?? '',
      SUPABASE_SERVICE_ROLE_KEY: vars.SERVICE_ROLE_KEY ?? '',
    }
  } catch {
    return {}
  }
}

const local = localSupabaseEnv()
const pick = (k: string) => process.env[`INT_${k}`] || local[k] || ''

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    include: ['src/**/*.int.test.ts', 'supabase/**/*.int.test.ts'],
    exclude: ['node_modules/**'],
    environment: 'node',
    // Tests share one database; run files one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: pick('NEXT_PUBLIC_SUPABASE_URL'),
      NEXT_PUBLIC_SUPABASE_ANON_KEY: pick('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      SUPABASE_SERVICE_ROLE_KEY: pick('SUPABASE_SERVICE_ROLE_KEY'),
    },
  },
})
