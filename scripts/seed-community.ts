/**
 * One-off / manual load of community Q&A ("other people's tickets") without Inngest:
 *  - Stack Overflow questions tagged priority-web-sdk (public Stack Exchange API)
 *  - Telegram @PrioritySoftware, only when TELEGRAM_API_ID / TELEGRAM_API_HASH / TELEGRAM_SESSION
 *    are set (otherwise reported as disabled) and the `telegram` package is installed.
 * Run: pnpm seed:community   (reads .env.local; needs SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID)
 * Threads are stored without waiting for embeddings (keyword-searchable at once);
 * `pnpm embed:pending` (or Inngest every 10 minutes) adds them.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { upsertKnowledge } from '@/lib/knowledge/store'
import { communitySourceEnabled, supabaseCommunityRepo } from '@/lib/sources/community-repo'
import { STACKOVERFLOW_SOURCE_KEY, STACKOVERFLOW_SOURCE_NAME, syncStackOverflow } from '@/lib/sources/community-stackoverflow'
import { reportPendingEmbeddings } from './pending-embeddings'
import { TELEGRAM_SOURCE_KEY, TELEGRAM_SOURCE_NAME, syncTelegram, telegramConfigFromEnv } from '@/lib/sources/community-telegram'

async function main() {
  const db = createAdminClient()

  if (await communitySourceEnabled(db, STACKOVERFLOW_SOURCE_KEY)) {
    const so = await syncStackOverflow({
      upsert: upsertKnowledge,
      repo: supabaseCommunityRepo(db, STACKOVERFLOW_SOURCE_KEY, STACKOVERFLOW_SOURCE_NAME),
    })
    console.log('stack overflow:', so)
  } else console.log('stack overflow: switched off in sources')

  const tg = telegramConfigFromEnv()
  if (!tg) console.log('telegram: disabled (TELEGRAM_API_ID / TELEGRAM_API_HASH / TELEGRAM_SESSION not set)')
  else if (!(await communitySourceEnabled(db, TELEGRAM_SOURCE_KEY))) console.log('telegram: switched off in sources')
  else {
    const res = await syncTelegram({
      upsert: upsertKnowledge,
      repo: supabaseCommunityRepo(db, TELEGRAM_SOURCE_KEY, TELEGRAM_SOURCE_NAME),
      config: tg,
    })
    console.log('telegram:', res)
  }
  await reportPendingEmbeddings(db)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
