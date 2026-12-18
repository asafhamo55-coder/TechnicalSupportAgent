/**
 * Loads the AI-compiled troubleshooting guides (knowledge/guides/<area>.<lang>.md) into the knowledge base.
 * Run: pnpm seed:guides            (reads .env.local; needs SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID)
 *      pnpm seed:guides --dry-run  (parse and list only; touches nothing)
 * Guides are stored without waiting for embeddings; `pnpm embed:pending` (or Inngest) adds them.
 */
import { loadGuides } from '@/lib/sources/guides'

async function main() {
  const guides = await loadGuides()
  if (process.argv.includes('--dry-run')) {
    for (const g of guides) console.log(`${g.externalId}\t${g.category ?? '-'}\t${g.body.length} chars\t${g.title}`)
    console.log(`${guides.length} guides parsed (dry run, nothing written)`)
    return
  }
  // Imported lazily so a dry run needs no Supabase credentials.
  const { upsertKnowledge } = await import('@/lib/knowledge/store')
  const { createAdminClient } = await import('@/lib/supabase/admin')
  const { reportPendingEmbeddings } = await import('./pending-embeddings')
  for (const g of guides) {
    const r = await upsertKnowledge(g)
    console.log(`guide ${g.externalId}: ${r.changed ? 'loaded' : 'unchanged'}`)
  }
  await reportPendingEmbeddings(createAdminClient())
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
