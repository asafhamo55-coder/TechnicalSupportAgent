/**
 * Supabase implementation of `CommunitySourceRepo` (sources / source_runs / knowledge_items),
 * via the service-role client. Same shape as the dev portal repo in src/inngest/functions.ts,
 * parameterised by source key so every community adapter can share it.
 */
import type { createAdminClient } from '@/lib/supabase/admin'
import { ownerUserId } from '@/lib/supabase/admin'
import type { CommunitySourceRepo } from './community-common'

type Db = ReturnType<typeof createAdminClient>

export function supabaseCommunityRepo(db: Db, key: string, name: string): CommunitySourceRepo {
  return {
    async getCursor() {
      const { data, error } = await db.from('sources').select('cursor').eq('key', key).maybeSingle()
      if (error) throw error
      return (data?.cursor as Record<string, unknown> | null) ?? null
    },
    async setCursor(cursor) {
      const { error } = await db
        .from('sources')
        .upsert({ key, name, trust_tier: 'community', cursor, owner_id: ownerUserId() }, { onConflict: 'key' })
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
        owner_id: ownerUserId(),
      })
      if (error) throw error
    },
  }
}

/** False when Asaf switched the source off (sources.enabled = false); a missing row counts as on. */
export async function communitySourceEnabled(db: Db, key: string): Promise<boolean> {
  const { data, error } = await db.from('sources').select('enabled').eq('key', key).maybeSingle()
  if (error) throw error
  return (data as { enabled?: boolean } | null)?.enabled !== false
}
