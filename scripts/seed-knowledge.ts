/**
 * One-off / manual knowledge load without Inngest: the email playbook + the Priority Developer Portal.
 * Run: pnpm seed:knowledge   (reads .env.local; needs SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID)
 * Documents are stored without waiting for embeddings (keyword-searchable at once); embeddings follow
 * via Inngest every 10 minutes, or right away with `pnpm embed:pending`.
 *
 * User-facing web sources are opt-in, because they fetch slowly:
 *   pnpm seed:knowledge --sources=release-notes,sop,priority-guru,pitronim,priority-site   (or --sources=all)
 *   more: freetech, progpitfalls, priority-forums-blog, priority-forums (Q&A topics), priority-youtube, priority-ninja
 *   --only-web        skip the playbook and developer portal
 *   --max-pages=N     page cap per site for this run (default: the site's own cap; release notes: 4 PDFs; sop: 3 PDFs)
 * `sop` loads Priority's SOP / user-guide PDFs (src/lib/sources/sop-catalog.ts) with their screenshots;
 * it needs migration 0005_knowledge_images (the `knowledge-images` bucket and table) applied first.
 * Each run picks up where the last one stopped (cursors in `sources`), so re-run until "remaining: 0".
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { upsertKnowledge } from '@/lib/knowledge/store'
import { syncDevPortal } from '@/lib/sources/devportal'
import { RELEASE_NOTES_SOURCE_KEY, syncReleaseNotes } from '@/lib/sources/releasenotes'
import { SOP_SOURCE_KEY, syncSop } from '@/lib/sources/sop'
import { SITES, syncSite } from '@/lib/sources/websites'
import { PLAYBOOKS, playbookToKnowledge, readPlaybook } from '@/lib/ai/playbooks/seed'
import { FORUM_SITE, syncForum } from '@/lib/sources/forum'
import { YOUTUBE_SOURCE_KEY, syncYouTube } from '@/lib/sources/youtube'
import { releaseNotesRepo, siteRepo, sopImageStore, sopRepo, supabaseDevPortalRepo, youtubeRepo } from '@/inngest/functions'
import { reportPendingEmbeddings } from './pending-embeddings'

const WEB_SOURCES = [RELEASE_NOTES_SOURCE_KEY, SOP_SOURCE_KEY, ...SITES.map((s) => s.key), FORUM_SITE.key, YOUTUBE_SOURCE_KEY]

function args() {
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
  const list = flag('sources')
  const sources = list === 'all' ? WEB_SOURCES : (list?.split(',').filter(Boolean) ?? [])
  const unknown = sources.filter((s) => !WEB_SOURCES.includes(s))
  if (unknown.length) throw new Error(`unknown source(s): ${unknown.join(', ')}; known: ${WEB_SOURCES.join(', ')}`)
  const maxPages = flag('max-pages') ? Number(flag('max-pages')) : undefined
  return { sources, maxPages, onlyWeb: process.argv.includes('--only-web') }
}

async function main() {
  const { sources, maxPages, onlyWeb } = args()
  const db = createAdminClient()

  if (!onlyWeb) {
    for (const name of PLAYBOOKS) {
      const r = await upsertKnowledge(playbookToKnowledge(name, await readPlaybook(name)))
      console.log(`playbook ${name}: ${r.changed ? 'loaded' : 'unchanged'}`)
    }
    // Storing no longer waits for embeddings, so files load in parallel (the sync's default concurrency).
    const result = await syncDevPortal({
      upsert: upsertKnowledge,
      repo: supabaseDevPortalRepo(db),
      token: process.env.GITHUB_TOKEN || undefined,
    })
    console.log('developer portal:', result)
  }

  // Sequential on purpose: one source at a time keeps the sites calm.
  for (const key of sources) {
    const site = SITES.find((s) => s.key === key)
    const result = site
      ? await syncSite(site, { upsert: upsertKnowledge, repo: siteRepo(db, site), maxPages })
      : key === SOP_SOURCE_KEY
        ? await syncSop({ upsert: upsertKnowledge, repo: sopRepo(db), images: sopImageStore(db), maxFiles: maxPages })
        : key === FORUM_SITE.key
          ? await syncForum({ upsert: upsertKnowledge, repo: siteRepo(db, FORUM_SITE), maxPages })
          : key === YOUTUBE_SOURCE_KEY
            ? await syncYouTube({ upsert: upsertKnowledge, repo: youtubeRepo(db) })
            : await syncReleaseNotes({ upsert: upsertKnowledge, repo: releaseNotesRepo(db), maxFiles: maxPages })
    console.log(`${key}:`, result)
  }
  await reportPendingEmbeddings(db)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
