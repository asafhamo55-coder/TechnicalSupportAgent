/**
 * One-off / manual knowledge load without Inngest: the email playbook + the Priority Developer Portal.
 * Run: pnpm seed:knowledge   (reads .env.local; needs SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID, VOYAGE_API_KEY)
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { upsertKnowledge } from '@/lib/knowledge/store'
import { syncDevPortal } from '@/lib/sources/devportal'
import { PLAYBOOKS, playbookToKnowledge, readPlaybook } from '@/lib/ai/playbooks/seed'
import { supabaseDevPortalRepo } from '@/inngest/functions'

async function main() {
  for (const name of PLAYBOOKS) {
    const r = await upsertKnowledge(playbookToKnowledge(name, await readPlaybook(name)))
    console.log(`playbook ${name}: ${r.changed ? 'loaded' : 'unchanged'}`)
  }
  const result = await syncDevPortal({
    upsert: upsertKnowledge,
    repo: supabaseDevPortalRepo(createAdminClient()),
    token: process.env.GITHUB_TOKEN || undefined,
    // One file at a time keeps within the free embedding rate limit.
    concurrency: 1,
  })
  console.log('developer portal:', result)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
