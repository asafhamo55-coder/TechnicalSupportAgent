/**
 * Prints a one-time sign-in link for ALLOWED_EMAIL without sending email (bypasses the email rate limit).
 * Run: pnpm signin-link [appUrl]   — needs SUPABASE_SERVICE_ROLE_KEY in .env.local. Treat the link like a password.
 */
import { createAdminClient } from '@/lib/supabase/admin'

async function main() {
  const appUrl = (process.argv[2] ?? 'https://priority-support-agent.vercel.app').replace(/\/$/, '')
  const email = process.env.ALLOWED_EMAIL
  if (!email) throw new Error('ALLOWED_EMAIL is not set')
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw error
  const hash = data.properties.hashed_token
  console.log(`${appUrl}/auth/callback?token_hash=${hash}&type=magiclink&next=/he`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
