import type { SupabaseClient } from '@supabase/supabase-js'
import { loadKnowledgeOverview } from '@/lib/knowledge/overview-load'
import type { KnowledgeOverview } from '@/lib/knowledge/overview'
import { lastRuns, type RunStamp } from './status'

export type HealthData = {
  connector: { lastAt: string | null; tool: string | null }
  keepaliveLastAt: string | null
  knowledge: KnowledgeOverview | null
  lastOkBySource: Record<string, string>
  lastRunAt: string | null
  /** A part could not be read (e.g. migration 0009 not applied yet). The rest still shows. */
  partial: boolean
}

type Beat = { kind: string; last_at: string; detail: string | null }

/** Read-only, as the signed-in user (RLS: owner rows only). Each part fails on its own. */
export async function loadHealth(db: SupabaseClient): Promise<HealthData> {
  let partial = false
  async function soft<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn()
    } catch (err) {
      partial = true
      console.error(`health: ${label} failed`, err instanceof Error ? err.message : err)
      return fallback
    }
  }

  const [beats, knowledge, runs] = await Promise.all([
    soft<Beat[]>(
      'heartbeats',
      async () => {
        const { data, error } = await db.from('health_heartbeats').select('kind, last_at, detail')
        if (error) throw error
        return (data ?? []) as Beat[]
      },
      [],
    ),
    soft<KnowledgeOverview | null>('knowledge', () => loadKnowledgeOverview(db), null),
    soft(
      'runs',
      async () => {
        const { data, error } = await db
          .from('source_runs')
          .select('source_key, started_at, finished_at, error')
          .order('started_at', { ascending: false })
          .limit(300)
        if (error) throw error
        return lastRuns((data ?? []) as RunStamp[])
      },
      { lastOkBySource: {} as Record<string, string>, lastRunAt: null as string | null },
    ),
  ])

  const connector = beats.find((b) => b.kind === 'connector')
  const keepalive = beats.find((b) => b.kind === 'keepalive')
  return {
    connector: { lastAt: connector?.last_at ?? null, tool: connector?.detail ?? null },
    keepaliveLastAt: keepalive?.last_at ?? null,
    knowledge,
    ...runs,
    partial,
  }
}

/**
 * When Claude last called the connector, for the case page's setup banner. As the signed-in user (RLS).
 * null = never; undefined = could not tell (e.g. migration 0009 not applied), which shows no banner.
 */
export async function loadConnectorLastAt(db: SupabaseClient): Promise<string | null | undefined> {
  try {
    const { data, error } = await db.from('health_heartbeats').select('last_at').eq('kind', 'connector').maybeSingle()
    if (error) throw error
    return (data?.last_at as string | undefined) ?? null
  } catch (err) {
    console.error('health: connector heartbeat read failed', err instanceof Error ? err.message : err)
    return undefined
  }
}
