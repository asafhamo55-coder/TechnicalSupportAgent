# Community sources: other people's Priority ERP problems and answers

Date: 2026-12-17. Goal: give the assistant real Priority ERP questions that other people asked in public, with the answers they got ("other tickets"), so a similar ticket is recognised and solved faster.

Ground rules applied: public data only, no logins or scraping behind auth, robots.txt and API terms respected, honest User-Agent `PrioritySupportAgent/0.1 (+personal support knowledge base)`. Priority's own customer portal (Xpert service calls) and anyone's private tickets are never used. Every item is stored as `doc_type = community`, `trust_tier = community` and shown as "community – unverified" unless the asker confirmed the fix.

## Summary

| Source | Public? | Volume (Dec 2026) | Licence / terms | Decision |
|---|---|---|---|---|
| Stack Overflow, tag `priority-web-sdk` | Yes, official Stack Exchange API | **36 questions, all with at least one answer** (12 have no upvoted/accepted answer) | Content CC BY-SA 4.0; API: 300 req/day per IP without a key, honour `backoff` | **Kept** → `community-stackoverflow` |
| Telegram group "Priority – פריוריטי חוכמת ההמונים" (`@PrioritySoftware`) | Public group (anyone can join), but a *group* has no web preview, so reading needs the MTProto user API | **660 members** (t.me page), years of Hebrew Q&A; message count unknown until first read (estimate: several thousand messages, hundreds of answered threads) | Telegram API Terms of Service; read-only, personal use | **Kept, disabled** → `community-telegram`, waits for Asaf's credentials |
| Stack Overflow free-text search ("priority erp", "priority software", `api/odata/Priority`, WINDBI, `tabula.ini`) | Yes | 1–26 hits each; everything relevant is already in the tag, the rest is noise (ARM interrupt priority, axios, OData in general) | — | Rejected: tag only |
| Other Stack Exchange sites (Super User, Server Fault, DBA, ru.SO) | Yes | 0 hits | — | Rejected |
| GitHub issues in `PrioritySoftware/*` | Yes | 13 issues across 7 repos, mostly doc requests or old Ionic demo bugs; no Discussions enabled | MIT (docs repo) | Rejected: too few, and the doc repo is already ingested by the dev-portal adapter |
| GitHub issues elsewhere mentioning Priority (`"priority erp"`, `priority-web-sdk`, `odata/Priority`) | Yes | ~450 hits, but they are spam (`Marsol ERP Priority <hash>` × 24), generic "priority" labels, or one developer's automated build logs (`SimonBarnett/bobiverse`, `priority-mcp`): not people's problems with answers | — | Rejected |
| Reddit | Search finds no Priority ERP threads; Reddit's Data API now needs OAuth and an approved app | ~0 | Reddit Data API terms | Rejected (no content; would need a login) |
| Hebrew forums (Tapuz, FXP, public Q&A) | Searched in Hebrew and English | No Priority ERP threads found | — | Rejected |
| G2 / SelectHub / Software Reviews | Public | Product reviews, not problems with fixes | Site terms forbid scraping | Rejected |
| Partner sites (priority-guru.co.il FAQ, pitronim.co.il) | Public (robots.txt allows; Cloudflare content signal `use=reference`) | Articles written by partners, not other people's tickets | — | Out of scope here: spec §5 source #7 (partner knowledge), a separate adapter |
| Priority Xpert service calls / logged-in Xpert / private WhatsApp groups | No | — | — | **Never** (explicitly excluded) |

Net result: the only two real "other people's tickets" sources are Stack Overflow (small, English, API/SDK-heavy) and the Telegram group (large, Hebrew, every module). Telegram is where the value is; it needs Asaf's one-time setup below.

## Stack Overflow (`community-stackoverflow`)

- API: `GET https://api.stackexchange.com/2.3/questions?site=stackoverflow&tagged=priority-web-sdk&filter=withbody&sort=activity` then `GET /2.3/questions/{id;id;…}/answers?filter=withbody&sort=votes` (100 ids per call). A full run is 2 requests; later runs pass `min=<last activity>` so only changed questions come back.
- Pacing: 1 s between calls, the API's `backoff` field is honoured, the run stops if `quota_remaining` < 5. An optional `STACKEXCHANGE_KEY` (Stack Apps key, not a secret) raises the quota; none is needed for 36 questions.
- One answered question → one item: `## Problem` (question), `## Accepted answer`, up to two more non-negative answers (`## Answer (score N)`, highest score, newer first on a tie, because later answers often correct older ones, e.g. "Since version 20.1 Priority supports webhooks"), `## Source` with the question link and the licence. Questions with no usable answer are skipped.
- Licence: CC BY-SA 4.0 requires attribution. We keep the link back to the question (which carries the authors' attribution) and the licence line in every item; author names are not stored (spec §10). The knowledge base is personal and not redistributed.
- Personal data: the adapter never reads `owner` fields (the committed fixtures have them removed); text runs through `scrubCommunity` (shared `scrub` for emails/phones/IPs, plus @mentions, profile links and trailing sign-off names) and again through `scrub` in `upsertKnowledge`.
- Category `api`; versions from text such as "version 20.1"; language detected (Hebrew error text inside an English question stays `en`).

## Telegram (`community-telegram`), disabled until set up

Why MTProto: `@PrioritySoftware` is a group, not a channel, so `t.me/s/PrioritySoftware` (the public web preview) redirects away. The only legitimate way to read it is the official Telegram API with a real user account that is a member, which is what the spec (§5 #2, §9) decided: Asaf's own account, read only.

How the adapter works (`src/lib/sources/community-telegram.ts`):
- `telegramConfigFromEnv()` returns null (adapter **disabled**, `syncTelegram` returns `{ disabled: true }` and touches nothing) unless `TELEGRAM_API_ID`, `TELEGRAM_API_HASH` and `TELEGRAM_SESSION` are all set.
- `TelegramReader` is the only part that talks to Telegram. `createGramJsReader` implements it with GramJS (npm `telegram`), imported lazily so the app builds without the package. It only `connect()`s with the existing session and fails if the session is not authorised: **it never starts a login and never posts.**
- `groupThreads` (no LLM, spec §13 removed the API): a reply belongs to the thread of the message it answers; the asker's follow-up within 10 min extends the question; a non-reply from someone else within 30 min of a question-like root (and not itself a question) counts as an answer; the asker's "תודה / עבד / הסתדר / worked" marks the thread **confirmed**; "+1"-style noise is dropped; replies to messages outside the read window are ignored.
- One thread with at least one answer → one item: `## Problem`, `## Answer N`, `## Status` (confirmed or "community answer, unverified"), `## Source` with `https://t.me/PrioritySoftware/<message id>`. Sender ids are used in memory only and never stored; text is scrubbed (names in @mentions, phones incl. Hebrew "ל-052…", emails, sign-offs). Greetings ("שלום לכולם,") are dropped from titles.
- Sync: first run backfills from the beginning, 100 messages per request, 2 s apart, at most 50 requests per run (the backfill continues next run). Each run re-reads the last 7 days so late replies join their question; the content hash in `upsertKnowledge` avoids re-embedding unchanged threads. GramJS sleeps through Telegram `FLOOD_WAIT` (up to 120 s).
- Later improvement: an optional "tidy this thread" pass through the Claude connector (spec §13), and LLM-free category rules.

### What Asaf needs to do (once)

1. In the Telegram app, make sure your account is a member of **Priority – פריוריטי חוכמת ההמונים** (`@PrioritySoftware`). Optionally tell the admins that you read the group for your own support notes (spec §5).
2. Open **https://my.telegram.org** in a browser, enter your phone number in international format (+972…), and type the code Telegram sends **inside the Telegram app** (not SMS).
3. Click **API development tools**. Fill in: App title `Priority Support Agent`, Short name `prioritysupport`, Platform `Desktop`, the rest empty. Click **Create application**.
4. Copy **App api_id** (a number) and **App api_hash** (32 letters/digits). Treat the hash like a password.
5. Create the session string once, on your Mac (this is the only time you log in; the app itself never does). In Terminal, in an empty folder outside the repo:
   ```bash
   npm init -y >/dev/null && npm install telegram input
   cat > login.mjs <<'EOF'
   import { TelegramClient } from 'telegram'
   import { StringSession } from 'telegram/sessions/index.js'
   import input from 'input'
   const client = new TelegramClient(new StringSession(''), Number(process.env.TELEGRAM_API_ID), process.env.TELEGRAM_API_HASH, { connectionRetries: 3 })
   await client.start({
     phoneNumber: () => input.text('Phone (+972…): '),
     phoneCode: () => input.text('Code from the Telegram app: '),
     password: () => input.text('Two-step verification password (if you have one): '),
     onError: (e) => console.error(e),
   })
   console.log('\nTELEGRAM_SESSION=' + client.session.save())
   await client.disconnect()
   EOF
   TELEGRAM_API_ID=<api_id> TELEGRAM_API_HASH=<api_hash> node login.mjs
   ```
   Copy the long `TELEGRAM_SESSION=…` line, then delete the folder. **The session string is a full login to your Telegram account**: never paste it in chat, email or git. You can revoke it any time in Telegram → Settings → Devices → terminate the "Priority Support Agent" session.
6. Put the three values in `.env.local` (and later in the worker's / Vercel's encrypted environment variables), never in `.env.example` or git:
   ```
   TELEGRAM_API_ID=…
   TELEGRAM_API_HASH=…
   TELEGRAM_SESSION=…
   ```
7. Install the reader library where it will run: `pnpm add telegram` (this repo or the always-on worker, spec §9). Then `pnpm seed:community`. The first runs backfill the history 5,000 messages at a time; run it again until `messages` comes back below 5,000.

Risks: Telegram can limit or ban accounts that hammer the API; the adapter reads slowly, hourly at most, and never writes. If Telegram shows a FLOOD_WAIT longer than 2 minutes the run fails and is retried next time.

## Wiring (for the merge)

Persistence is `supabaseCommunityRepo(db, key, name)` in `src/lib/sources/community-repo.ts` (same tables as the dev portal: `sources`, `source_runs`, `knowledge_items`). `communitySourceEnabled(db, key)` respects `sources.enabled = false`.

- Stack Overflow: weekly cron, e.g. `0 3 * * 1`, event `sources/community-stackoverflow.sync`. Load the first 36 items with `pnpm seed:community` (embedding them on the free Voyage tier takes a few minutes, longer than a serverless step); weekly runs then only see changed questions.
- Telegram: needs a persistent socket and the `telegram` package, so run it on the always-on worker (or from `pnpm seed:community` on the Mac) hourly. Registering it in Inngest is harmless: without credentials it returns `{ disabled: true }`.
