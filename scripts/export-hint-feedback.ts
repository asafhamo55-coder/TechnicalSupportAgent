/**
 * Prints "This hint is wrong" reports as eval-ticket lines (src/lib/assist/eval-tickets.ts format), for
 * review before pasting them into the eval set. Tickets are already scrubbed when saved.
 * Run: pnpm export:feedback            (reads .env.local; needs SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID)
 *      pnpm export:feedback --since 2026-12-01
 * Writes to stdout only; nothing is changed.
 */
import { createAdminClient, ownerUserId } from '@/lib/supabase/admin'
import { toEvalEntry, type HintFeedbackRow } from '@/lib/assist/feedback'

async function main() {
  const i = process.argv.indexOf('--since')
  const since = i > 0 ? process.argv[i + 1] : undefined
  let query = createAdminClient()
    .from('hint_feedback')
    .select('id, created_at, ticket_text, panel, reasons, correct_area, note')
    .eq('owner_id', ownerUserId())
    .order('created_at', { ascending: true })
  if (since) query = query.gte('created_at', since)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as HintFeedbackRow[]
  console.log(`  // --- hint feedback: ${rows.length} report(s), exported ${new Date().toISOString().slice(0, 10)} ---`)
  for (const row of rows) console.log(toEvalEntry(row))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
