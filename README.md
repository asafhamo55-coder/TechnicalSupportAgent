# Priority Support Agent

A single-user troubleshooting workbench for Priority ERP support tickets, in Hebrew and English.

- **The app** (Next.js on Vercel, data in Supabase) holds cases, a knowledge base built from Priority sources and your own verified fixes, live guidance while you type, and the case screen. Every step and message on that screen can be copied.
- **Claude** does the reasoning through your Claude subscription. The app plugs into claude.ai as a **custom connector**. The app itself never calls the Anthropic API.

Design: `docs/superpowers/specs/2026-12-10-priority-support-agent-design.md`. Plans: `docs/superpowers/plans/`.

## Daily use

1. **New ticket:** paste the technical problem. No customer names, emails or phone numbers. While you type, the side panel shows:
   - the detected problem area;
   - questions to ask the customer, each copyable, plus "Copy all as a message";
   - the first checks;
   - related knowledge.
2. **Create case**, then **Open in Claude**. Claude reads the case through the connector, searches the knowledge base and saves its diagnosis back. The case screen updates by itself.
3. Work through the causes and tick steps as tried / worked / didn't work. Copy steps, fix lists and the customer reply as you need them.
4. **Close case**. The form is pre-filled from the diagnosis. A resolved case becomes a **verified fix**, which ranks first in future searches.

## The Claude connector

claude.ai → Settings → Connectors → **Add custom connector**:

- Name: `Priority Support Agent`
- URL: `https://priority-support-agent.vercel.app/mcp/<MCP_SECRET>`. The form `…/mcp/<MCP_SECRET>/mcp` works too.

The secret in the URL is the only credential. To revoke access, set a new `MCP_SECRET` in Vercel, redeploy and update the connector URL. Rotate it if the URL is ever shared.

Tools: `get_instructions`, `search_knowledge`, `get_knowledge_item`, `find_similar_cases`, `create_case`, `get_case`, `save_diagnosis`, `record_step_feedback`, `close_case`, `list_cases`.

## Environment

See `.env.example`. Put production values in Vercel; put local values in `.env.local`, which is never committed.

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret. Used only on the server (connector, ingestion) |
| `ALLOWED_EMAIL` | The only email that can sign in |
| `OWNER_USER_ID` | `auth.users.id` of that user. Rows written by the connector and jobs belong to it |
| `MCP_SECRET` | 32+ random URL-safe characters; part of the connector URL |
| `VOYAGE_API_KEY` | Embeddings (`voyage-3.5`, 1024 dims). The free tier works: ingestion paces itself, and searches fall back to keyword search when rate-limited |
| `APP_URL` | Optional. Used for links Claude returns; defaults to the Vercel production URL |
| `GITHUB_TOKEN` | Optional. Raises the GitHub rate limit for the developer-portal sync |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Scheduled ingestion via Inngest (Vercel Marketplace integration) |

## Supabase settings the code assumes

- **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up". Only the existing user may exist. The app also rejects any other email at every layer.
- **Authentication → URL Configuration:** Site URL `https://priority-support-agent.vercel.app`. Redirect URLs: `https://priority-support-agent.vercel.app/auth/callback` and `http://localhost:3100/**`.
- Migrations live in `supabase/migrations`. Apply them with `supabase link --project-ref <ref>` then `supabase db push`.

## Commands

```bash
pnpm dev                 # local app (http://localhost:3000)
pnpm test                # unit tests
pnpm test:int            # integration tests (needs `supabase start`, i.e. Docker)
pnpm e2e                 # Playwright smoke tests (starts its own dev server, auth bypassed)
pnpm seed:knowledge      # load playbooks + Priority Developer Portal into the knowledge base
pnpm signin-link         # print a one-time sign-in link without sending email
```

The built-in Supabase email service sends only a few sign-in emails per hour. When it is exhausted, use `pnpm signin-link`.
