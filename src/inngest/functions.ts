import { inngest } from './client'
// Task 3 (Supabase service-role client) and Task 4 (knowledge store) provide these.
import { createAdminClient } from '@/lib/supabase/admin'
import { upsertKnowledge } from '@/lib/knowledge/store'
import { DEVPORTAL_SOURCE_KEY, syncDevPortal, type DevPortalRepo } from '@/lib/sources/devportal'
import { PLAYBOOKS, playbookToKnowledge, readPlaybook } from '@/lib/ai/playbooks/seed'

function ownerId(): string {
  const id = process.env.OWNER_USER_ID
  if (!id) throw new Error('OWNER_USER_ID is not set')
  return id
}

/** `sources` / `source_runs` / `knowledge_items` access for the dev portal sync, via the service role. */
export function supabaseDevPortalRepo(db: ReturnType<typeof createAdminClient>): DevPortalRepo {
  const key = DEVPORTAL_SOURCE_KEY
  return {
    async getCursor() {
      const { data, error } = await db.from('sources').select('cursor').eq('key', key).maybeSingle()
      if (error) throw error
      return (data?.cursor as { sha?: string } | null) ?? null
    },
    async setCursor(cursor) {
      const { error } = await db
        .from('sources')
        .upsert(
          { key, name: 'Priority Developer Portal', trust_tier: 'official', cursor, owner_id: ownerId() },
          { onConflict: 'key' },
        )
      if (error) throw error
    },
    async knownExternalIds() {
      const ids = new Set<string>()
      const page = 1000
      for (let from = 0; ; from += page) {
        const { data, error } = await db
          .from('knowledge_items')
          .select('external_id')
          .eq('source_key', key)
          .range(from, from + page - 1)
        if (error) throw error
        for (const row of data ?? []) ids.add((row as { external_id: string }).external_id)
        if (!data || data.length < page) return ids
      }
    },
    async recordRun(run) {
      const { error } = await db.from('source_runs').insert({
        source_key: key,
        started_at: run.startedAt,
        finished_at: run.finishedAt,
        added: run.added,
        updated: run.updated,
        error: run.error,
        owner_id: ownerId(),
      })
      if (error) throw error
    },
  }
}

export const devportalSync = inngest.createFunction(
  { id: 'devportal-sync', concurrency: { limit: 1 } },
  [{ cron: '0 2 * * *' }, { event: 'sources/devportal.sync' }],
  async ({ step }) =>
    step.run('sync', () =>
      syncDevPortal({ upsert: upsertKnowledge, repo: supabaseDevPortalRepo(createAdminClient()) }),
    ),
)

export const playbooksSeed = inngest.createFunction(
  { id: 'playbooks-seed' },
  { event: 'app/playbooks.seed' },
  async ({ step }) => {
    const results: Record<string, { id: string; changed: boolean }> = {}
    for (const name of PLAYBOOKS) {
      results[name] = await step.run(`seed-${name}`, async () =>
        upsertKnowledge(playbookToKnowledge(name, await readPlaybook(name))),
      )
    }
    return results
  },
)

export const functions = [devportalSync, playbooksSeed]
