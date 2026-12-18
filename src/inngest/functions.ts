import { inngest } from './client'
// Task 3 (Supabase service-role client) and Task 4 (knowledge store) provide these.
import { createAdminClient } from '@/lib/supabase/admin'
import { upsertKnowledge } from '@/lib/knowledge/store'
import { embedPending } from '@/lib/knowledge/backfill'
import { DEVPORTAL_SOURCE_KEY, syncDevPortal, type DevPortalRepo } from '@/lib/sources/devportal'
import { PLAYBOOKS, playbookToKnowledge, readPlaybook } from '@/lib/ai/playbooks/seed'
import type { TrustTier } from '@/lib/knowledge/types'
import type { SourceRepo, StepRunner } from '@/lib/sources/common'
import { RELEASE_NOTES_SOURCE_KEY, syncReleaseNotes, type ReleaseNotesCursor } from '@/lib/sources/releasenotes'
import { SITES, syncSite, type SiteCursor } from '@/lib/sources/websites'
import { SOP_SOURCE_KEY, SOP_SOURCE_NAME, syncSop, type SopCursor } from '@/lib/sources/sop'
import { supabaseSopImageStore } from '@/lib/sources/sop-images'
import { supabaseCommunityRepo } from '@/lib/sources/community-repo'
import { STACKOVERFLOW_SOURCE_KEY, STACKOVERFLOW_SOURCE_NAME, syncStackOverflow } from '@/lib/sources/community-stackoverflow'
import { FORUM_SITE, syncForum } from '@/lib/sources/forum'
import { YOUTUBE_SOURCE_KEY, YOUTUBE_SOURCE_NAME, syncYouTube, type YouTubeCursor } from '@/lib/sources/youtube'

function ownerId(): string {
  const id = process.env.OWNER_USER_ID
  if (!id) throw new Error('OWNER_USER_ID is not set')
  return id
}

/** `sources` / `source_runs` / `knowledge_items` access for one source, via the service role. */
export function supabaseSourceRepo<C>(
  db: ReturnType<typeof createAdminClient>,
  source: { key: string; name: string; trustTier: TrustTier },
): SourceRepo<C> {
  const { key } = source
  return {
    async getCursor() {
      const { data, error } = await db.from('sources').select('cursor').eq('key', key).maybeSingle()
      if (error) throw error
      return (data?.cursor as C | null) ?? null
    },
    async setCursor(cursor) {
      const { error } = await db
        .from('sources')
        .upsert(
          { key, name: source.name, trust_tier: source.trustTier, cursor, owner_id: ownerId() },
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

export function supabaseDevPortalRepo(db: ReturnType<typeof createAdminClient>): DevPortalRepo {
  return supabaseSourceRepo<{ sha?: string }>(db, { key: DEVPORTAL_SOURCE_KEY, name: 'Priority Developer Portal', trustTier: 'official' })
}

export const releaseNotesRepo = (db: ReturnType<typeof createAdminClient>) =>
  supabaseSourceRepo<ReleaseNotesCursor>(db, { key: RELEASE_NOTES_SOURCE_KEY, name: 'Priority release notes (CDN PDFs)', trustTier: 'official' })

export const sopRepo = (db: ReturnType<typeof createAdminClient>) =>
  supabaseSourceRepo<SopCursor>(db, { key: SOP_SOURCE_KEY, name: SOP_SOURCE_NAME, trustTier: 'official' })

export const sopImageStore = (db: ReturnType<typeof createAdminClient>) => supabaseSopImageStore(db, ownerId())

export const siteRepo = (db: ReturnType<typeof createAdminClient>, site: (typeof SITES)[number]) =>
  supabaseSourceRepo<SiteCursor>(db, { key: site.key, name: site.name, trustTier: site.trustTier })

/** Every page / section becomes its own Inngest step, so one slow embedding never hits the route's maxDuration. */
function stepRunner(step: { run: (id: string, fn: () => Promise<unknown>) => Promise<unknown>; sleep: (id: string, ms: number) => Promise<unknown> }): StepRunner {
  return {
    // step.run returns the JSON round-trip of the value; every value we pass through is plain JSON.
    run: <T,>(id: string, fn: () => Promise<T>) => step.run(id, fn) as Promise<T>,
    sleep: async (id, ms) => void (await step.sleep(id, ms)),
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

// Weekly, Monday night. Each run reads at most ~20 small requests plus 4 PDFs from Priority's CDN.
export const releaseNotesSync = inngest.createFunction(
  { id: 'release-notes-sync', concurrency: { limit: 1 } },
  [{ cron: '30 3 * * 1' }, { event: 'sources/release-notes.sync' }],
  async ({ step }) =>
    syncReleaseNotes({ upsert: upsertKnowledge, repo: releaseNotesRepo(createAdminClient()), runner: stepRunner(step) }),
)

// Weekly, Wednesday night: 3 SOP PDFs per run (plus up to 10 HEAD re-checks of loaded ones), screenshots included.
export const sopSync = inngest.createFunction(
  { id: 'sop-sync', concurrency: { limit: 1 } },
  [{ cron: '30 3 * * 3' }, { event: 'sources/sop.sync' }],
  async ({ step }) => {
    const db = createAdminClient()
    return syncSop({ upsert: upsertKnowledge, repo: sopRepo(db), images: sopImageStore(db), runner: stepRunner(step) })
  },
)

// One function per site so a failing site never blocks the others. Weekly, a page cap per run.
export const siteSyncs = SITES.map((site, i) =>
  inngest.createFunction(
    { id: `site-sync-${site.key}`, concurrency: { limit: 1 } },
    [{ cron: `0 ${4 + i} * * 2` }, { event: `sources/${site.key}.sync` }],
    async ({ step }) => syncSite(site, { upsert: upsertKnowledge, repo: siteRepo(createAdminClient(), site), runner: stepRunner(step) }),
  ),
)

// Weekly; only questions changed since the last run. The first load runs locally (`pnpm seed:community`).
// Telegram is not registered here: it needs a persistent connection and Asaf's credentials (docs/research/2026-12-17-community-sources.md).
export const communityStackOverflowSync = inngest.createFunction(
  { id: 'community-stackoverflow-sync', concurrency: { limit: 1 } },
  [{ cron: '0 3 * * 1' }, { event: 'sources/community-stackoverflow.sync' }],
  async ({ step }) =>
    step.run('sync', () =>
      syncStackOverflow({
        upsert: upsertKnowledge,
        repo: supabaseCommunityRepo(createAdminClient(), STACKOVERFLOW_SOURCE_KEY, STACKOVERFLOW_SOURCE_NAME),
      }),
    ),
)

export const youtubeRepo = (db: ReturnType<typeof createAdminClient>) =>
  supabaseSourceRepo<YouTubeCursor>(db, { key: YOUTUBE_SOURCE_KEY, name: YOUTUBE_SOURCE_NAME, trustTier: 'official' })

// Priority Forums Q&A (~6,400 topics): weekly, 40 topics per run, newest-unseen first; send the event again to go faster.
export const forumSync = inngest.createFunction(
  { id: 'priority-forums-sync', concurrency: { limit: 1 } },
  [{ cron: '0 4 * * 3' }, { event: `sources/${FORUM_SITE.key}.sync` }],
  async ({ step }) => syncForum({ upsert: upsertKnowledge, repo: siteRepo(createAdminClient(), FORUM_SITE), runner: stepRunner(step) }),
)

// Priority's YouTube how-to videos: a hand-collected list (YouTube's robots.txt disallows the feed). Monthly.
export const youtubeSync = inngest.createFunction(
  { id: 'priority-youtube-sync', concurrency: { limit: 1 } },
  [{ cron: '0 5 1 * *' }, { event: `sources/${YOUTUBE_SOURCE_KEY}.sync` }],
  async ({ step }) => syncYouTube({ upsert: upsertKnowledge, repo: youtubeRepo(createAdminClient()), runner: stepRunner(step) }),
)

/** Steps per embed-pending run: each embeds about one free-tier minute of tokens, then sleeps a minute. */
export const EMBED_PENDING_STEPS = 6

// "Store now, embed later": sources store chunks without embeddings; this adds them, within the free
// Voyage tier (3 requests / 10K tokens per minute). Each step makes at most a few requests and never waits
// inside the step (wait: false), so it fits the serverless limit; the pacing is step.sleep between steps.
// A run takes ~6 minutes, so with a 10-minute cron and concurrency 1 runs never overlap.
export const embedPendingJob = inngest.createFunction(
  { id: 'knowledge-embed-pending', concurrency: { limit: 1 } },
  [{ cron: '*/10 * * * *' }, { event: 'knowledge/embed.pending' }],
  async ({ step }) => {
    let embedded = 0
    let pending = 0
    for (let i = 0; i < EMBED_PENDING_STEPS; i++) {
      const r = await step.run(`embed-${i}`, () => embedPending({ limit: 200, wait: false }))
      embedded += r.embedded
      pending = r.pending
      if (pending === 0) break
      if (i < EMBED_PENDING_STEPS - 1) await step.sleep(`pace-${i}`, r.rateLimited ? '90s' : '60s')
    }
    return { embedded, pending }
  },
)

export const functions = [
  devportalSync,
  playbooksSeed,
  releaseNotesSync,
  sopSync,
  ...siteSyncs,
  communityStackOverflowSync,
  forumSync,
  youtubeSync,
  embedPendingJob,
]
