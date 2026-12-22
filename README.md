# Priority Support Agent

A single-user troubleshooting workbench for Priority ERP support tickets, in Hebrew and English.

- **The app** (Next.js on Vercel, data in Supabase) holds cases, a knowledge base built from Priority sources and your own verified fixes, live guidance while you type, and the case screen. Every step and message on that screen can be copied.
- **Claude** does the reasoning through your Claude subscription. The app plugs into claude.ai as a **custom connector**. The app itself never calls the Anthropic API.

Design: `docs/superpowers/specs/2026-12-10-priority-support-agent-design.md`. Plans: `docs/superpowers/plans/`.

## Daily use

**Home** (`/he`, `/en`) shows what to do next: a big **New ticket** button, cases in progress with their next step, cases still waiting for Claude, and a nudge to save fixes that worked. **Knowledge** is a searchable library (search box plus source, area, type and language filters; each result shows its best passage with the answering sentence highlighted). Each item opens as a readable article (`/knowledge/<id>`) with contents for long items, a copy button per numbered step, and the SOP screenshots in place at their `[Screenshot N]` markers (short-lived signed links from the private `knowledge-images` bucket; tap to enlarge). Citations on the case page link to these articles and show a small screenshot when the item has one. Below the library, the page shows what the assistant knows per source, how much is searchable by meaning, the last update (errors in plain words) and how many fixes you saved.

1. **New ticket** (`/cases/new`): paste the technical problem. No customer names, emails or phone numbers. While you type, the side panel shows:
   - the detected problem area;
   - questions to ask the customer, each copyable, plus "Copy all as a message";
   - the first checks;
   - related knowledge.
   Screenshots (an error dialog, the customer's permissions screen): paste them with Ctrl/Cmd+V anywhere on the page, drag them in, or choose files. Up to 8 per case, 5 MB each; very large images are scaled down to 2000 px. They are uploaded when the case is created, and can be added later on the case page. Claude reads them with `get_case_attachments`. They stay private (private Storage bucket, short-lived signed links); crop out customer personal details when you can.
2. **Create case**, then **Open in Claude**. Claude reads the case through the connector, searches the knowledge base and saves its diagnosis back. The case screen updates by itself.
3. Work through the causes and tick steps as tried / worked / didn't work. Copy steps, fix lists and the customer reply as you need them.
4. **Save this fix** appears as soon as a step is marked worked (or use **Close case**). The form is pre-filled from the diagnosis. A resolved case becomes a **verified fix**, which ranks first in future searches.

## The Claude connector

claude.ai → Settings → Connectors → **Add custom connector**:

- Name: `Priority Support Agent`
- URL: `https://priority-support-agent.vercel.app/mcp/<MCP_SECRET>`. The form `…/mcp/<MCP_SECRET>/mcp` works too.

The secret in the URL is the only credential. To revoke access, set a new `MCP_SECRET` in Vercel, redeploy and update the connector URL. Rotate it if the URL is ever shared.

`search_knowledge` results carry `screenshots: n`; `get_knowledge_item` returns the text followed by up to 4 of the item's screenshots as images with their captions (about 2 MB of base64 at most per response).

Tools: `get_instructions`, `search_knowledge`, `get_knowledge_item`, `find_similar_cases`, `create_case`, `get_case`, `get_case_attachments`, `save_diagnosis`, `record_step_feedback`, `close_case`, `list_cases`.

## Environment

See `.env.example`. Put production values in Vercel; put local values in `.env.local`, which is never committed.

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret. Used only on the server (connector, ingestion) |
| `ALLOWED_EMAIL` | The only email that can sign in |
| `OWNER_USER_ID` | `auth.users.id` of that user. Rows written by the connector and jobs belong to it |
| `MCP_SECRET` | 32+ random URL-safe characters; part of the connector URL |
| `VOYAGE_API_KEY` | Embeddings (`voyage-3.5`, 1024 dims). The free tier works: documents are stored first and embedded later by a paced backfill (see "Loading knowledge"), and searches fall back to keyword search when rate-limited |
| `APP_URL` | Optional. Used for links Claude returns; defaults to the Vercel production URL |
| `GITHUB_TOKEN` | Optional. Raises the GitHub rate limit for the developer-portal sync |
| `CRON_SECRET` | Random string. Vercel Cron sends it to `/api/keepalive` once a day so the free Supabase project never pauses |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Scheduled ingestion via Inngest (Vercel Marketplace integration) |

## Supabase settings the code assumes

- **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up". Only the existing user may exist. The app also rejects any other email at every layer.
- **Authentication → URL Configuration:** Site URL `https://priority-support-agent.vercel.app`. Redirect URLs: `https://priority-support-agent.vercel.app/auth/callback` and `http://localhost:3100/**`.
- **Storage:** migration `0004_attachments.sql` creates the private `case-attachments` bucket (images only, 5 MB) and its policies: the signed-in owner reads and writes only `<their user id>/<their case id>/…`. Never make the bucket public.
- **Errors:** migration `0008_app_errors.sql` adds `public.app_errors` (owner-only). Every uncaught error is recorded there with a short reference, a scrubbed message and the route; never a stack, request body or ticket text. The error screen shows the same reference, so `select * from app_errors where ref = '<ref>'` finds it. Until the migration is applied, errors still go to the Vercel log as `[app-error] ref=…`. `SENTRY_DSN` is not used.
- **"Claude isn't connected" banner:** migration `0010_claude_opened.sql` adds `cases.opened_in_claude_at` (set when "Open in Claude" or "Analyze in Claude" is clicked). An undiagnosed case shows setup steps and a "Copy connector URL" button when the connector was never used (heartbeat from `0009_health.sql`), or when the case was opened in Claude more than 10 minutes ago and Claude has not called the connector since. Until 0010 is applied, only the "never used" case is shown.
- **Uptime:** `GET /api/health` (no sign-in) returns only `{ ok, version }`.
- Migrations live in `supabase/migrations`. Apply them with `supabase link --project-ref <ref>` then `supabase db push`.

## Commands

```bash
pnpm dev                 # local app (http://localhost:3000)
pnpm test                # unit tests
pnpm test:int            # integration tests (needs `supabase start`, i.e. Docker)
pnpm e2e                 # Playwright smoke tests (starts its own dev server, auth bypassed)
pnpm seed:knowledge      # load playbooks + Priority Developer Portal into the knowledge base
pnpm seed:guides         # load the troubleshooting guides (knowledge/guides)
pnpm seed:community      # load community Q&A (Stack Overflow; Telegram when configured)
pnpm embed:pending       # add embeddings to everything stored without one (loops until none is pending)
pnpm signin-link         # print a one-time sign-in link without sending email
```

### Loading knowledge: store now, embed later

The free Voyage tier allows 3 requests and 10K tokens per minute, so embedding hundreds of documents takes hours. Loading therefore never waits for it:

1. **Store.** `upsertKnowledge` (every source sync and seed script) scrubs the document, splits it into chunks and stores them with `embedding = NULL`. They are keyword-searchable at once, and search already requires keyword evidence for every result. An unchanged document (same `content_hash`) is skipped; a changed one has its chunks replaced, which also clears their embeddings. Closing a case tries to embed the verified fix immediately and falls back to the same path when rate-limited.
2. **Embed later.** `embedPending` (`src/lib/knowledge/backfill.ts`) picks chunks without an embedding, verified first, then official, vendor and community, oldest first, and embeds about one free-tier minute of tokens per call (requests of up to ~8K estimated tokens). It runs:
   - on Inngest, `knowledge-embed-pending`: every 10 minutes and on the event `knowledge/embed.pending`, concurrency 1. Each run makes up to 6 short steps, with a one-minute `step.sleep` between them (90 s after a 429), so no step waits on Voyage and every step fits the serverless time limit.
   - locally with `pnpm embed:pending`: one round per minute until nothing is pending. On a 429 it backs off using `embed()`'s retry pacing. Safe to stop and re-run.
3. **Search** uses vectors only where they exist (`match_chunks_vector` skips NULL embeddings), so a document is found by keywords right away and also by meaning once embedded. The Knowledge page's "% searchable by meaning" is embedded chunks / all chunks, so it rises as the backfill runs.

Migration `0006_pending_embeddings.sql` adds a partial index that keeps the "chunks without an embedding" scan cheap.

The built-in Supabase email service sends only a few sign-in emails per hour. When it is exhausted, use `pnpm signin-link`.
