/**
 * Gives every stored chunk an embedding ("searchable by meaning"), paced for the free Voyage tier.
 * Run: pnpm embed:pending   (reads .env.local; needs SUPABASE_SERVICE_ROLE_KEY, VOYAGE_API_KEY)
 *   --once        one round only (about one minute of the free tier)
 *   --budget=N    estimated tokens per round (default 10000, the free tier's tokens per minute)
 * Loops until nothing is pending. Safe to stop and re-run at any time; Inngest does the same every 10 minutes.
 */
import { embedPending } from '@/lib/knowledge/backfill'
import { FREE_TIER } from '@/lib/knowledge/embed'

const ROUND_MS = 60_000
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
  const budget = Number(flag('budget') ?? FREE_TIER.tokensPerMinute)
  const once = process.argv.includes('--once')

  let total = 0
  for (let round = 1; ; round++) {
    const started = Date.now()
    // wait: true lets embed() back off on a 429 by itself.
    const r = await embedPending({ limit: 500, budget, wait: true })
    total += r.embedded
    console.log(`round ${round}: embedded ${r.embedded} chunks (~${r.tokens} tokens, ${r.requests} requests); pending: ${r.pending}`)
    if (r.pending === 0 || once) break
    if (r.embedded === 0 && !r.rateLimited) throw new Error(`no progress with ${r.pending} chunks pending`)
    // One round per minute keeps within the per-minute token and request limits.
    await sleep(Math.max(0, ROUND_MS - (Date.now() - started)))
  }
  console.log(`done: ${total} chunks embedded`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
