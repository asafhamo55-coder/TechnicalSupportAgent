import type { createAdminClient } from '@/lib/supabase/admin'
import { countPendingEmbeddings } from '@/lib/knowledge/backfill'

/** Seed scripts end with this: what is still waiting for embeddings, and how to finish it now. */
export async function reportPendingEmbeddings(db: ReturnType<typeof createAdminClient>) {
  const pending = await countPendingEmbeddings(db)
  if (pending === 0) console.log('embeddings: all chunks are searchable by meaning')
  else
    console.log(
      `embeddings: ${pending} chunks are keyword-searchable now and wait for embeddings ` +
        '(Inngest adds them every 10 minutes; run `pnpm embed:pending` to do it now)',
    )
}
