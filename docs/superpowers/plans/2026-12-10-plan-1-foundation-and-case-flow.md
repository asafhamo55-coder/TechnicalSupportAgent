# Plan 1 — Foundation & Case Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployed, single-user, bilingual (HE/EN) web app where Asaf pastes a Priority ERP problem and gets a cited diagnosis, can chat about it, and closes the case into a verified fix. The knowledge base is seeded from the Priority Developer Portal plus a built-in Email playbook.

**Architecture:** A single Next.js 15 app (App Router), not a monorepo. Supabase Postgres + pgvector holds cases and the knowledge base, with hybrid search combining vector and full-text results by Reciprocal Rank Fusion (RRF). Inngest runs background jobs (diagnosis, ingestion). Claude Opus 5.5 produces structured diagnoses through `messages.parse` with a Zod schema. The UI copies HomeownerHub's tokens and components.

**Tech Stack:** Next.js 15, React 19, TypeScript 5, Tailwind 3, Radix, lucide-react, next-intl, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), pgvector, Inngest 3, `@anthropic-ai/sdk`, Voyage embeddings (REST), Zod 4, Vitest, Playwright, Sentry, pnpm, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-10-priority-support-agent-design.md`

**Follow-on plans (not in this plan):**
- Plan 2: Knowledge ingestion (Xpert KB slow mode, CDN docs, policy pages, vendor email docs, partners, code/Q&A).
- Plan 3: Telegram (group reader worker and Save-to-knowledge bot).
- Plan 4: Knowledge, Sources and Insights screens, contradiction alerts, command palette, web Save-to-knowledge.

## Global Constraints

- Diagnosis/chat/close-summary model: `claude-opus-5-5`, `thinking: {type: "adaptive"}`, `output_config.effort: "high"` set explicitly. Use server-side fallbacks: `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`. Always check `stop_reason` (`refusal`, `max_tokens`) before reading the output. No assistant prefill, no `budget_tokens`, no `temperature`.
- Ingestion classification model: `claude-haiku-5-5`.
- Embeddings: Voyage `voyage-3.5`, 1024 dimensions, behind `embed()` so the provider can be swapped.
- Single user. Access is allowed only for the email in env `ALLOWED_EMAIL`. Supabase RLS is on for every table (`auth.uid() = owner_id`).
- Every UI string lives in `messages/en.json` and `messages/he.json`. `he` renders `dir="rtl"`, `en` renders `dir="ltr"`. The locale is in the URL (`/he/...`, `/en/...`) and remembered in a cookie.
- The agent answers in the **UI locale**, whatever language the ticket is in. Error strings, form names and code are quoted verbatim.
- Every fix step cites ≥1 retrieved knowledge item id or is labeled `agent_reasoning` ("Agent reasoning – no source").
- Trust tiers, highest first: `verified` > `official` > `vendor` > `community`.
- Mobile-first: every screen works at a 375px width. Tap targets are ≥44px; body text is ≥16px.
- No customer data fields anywhere (decided). `scrub()` still runs before any text is written to `knowledge_items`.
- Fonts: Inter (Latin) and Heebo (Hebrew) through `next/font/google`.
- Sub-brand accent: teal `#0D9488` alongside HomeownerHub brand blue `#2563EB`.

## Review Focus

1. **Hebrew ticket with the UI in English (and the reverse).** Expect the diagnosis in the UI language with the original error text quoted verbatim. Test is in Task 7 (`buildDiagnosisPrompt` locale instruction).
2. **Exact error codes** (`535 5.7.3`, `80040e14`, `ORA-28000`) must find the matching article even when embeddings rank it low. Expect keyword search to surface it. Test is in Task 4 (`fuseResults`, keyword-only hit kept in the top k).
3. **Empty or near-empty knowledge base (day one).** Expect a diagnosis that still renders, with every step labeled `agent_reasoning` and likelihood capped at `possible`. Test is in Task 7 (`enforceCitations`).
4. **A Claude refusal, `max_tokens` stop, or parse failure.** Expect the case to show a retryable error state, never a blank screen or a crash. Test is in Task 7 (`runDiagnosis` returns `{status:'failed'}`).
5. **A long pasted email thread with signatures, phone numbers and emails.** Expect nothing truncated silently, and the knowledge base never storing an email or phone number. Tests are in Task 4 (`scrub`) and Task 10 (closed-case text scrubbed).

---

## File Structure

```
package.json  pnpm-lock.yaml  next.config.ts  tailwind.config.ts  postcss.config.mjs
tsconfig.json  vitest.config.ts  playwright.config.ts  .env.example  middleware.ts
messages/en.json  messages/he.json
supabase/config.toml  supabase/migrations/0001_init.sql  supabase/migrations/0002_search.sql
src/
  i18n/routing.ts  i18n/request.ts  i18n/dir.ts
  app/[locale]/layout.tsx           # html lang/dir, fonts, header with LocaleToggle
  app/[locale]/page.tsx             # New ticket
  app/[locale]/login/page.tsx
  app/[locale]/cases/page.tsx       # Cases list
  app/[locale]/cases/[id]/page.tsx  # Case view
  app/auth/callback/route.ts
  app/api/inngest/route.ts
  app/api/cases/[id]/chat/route.ts  # streaming chat
  components/ui/*                   # copied from HomeownerHub packages/ui/src/components
  components/LocaleToggle.tsx
  components/case/{NewTicketForm,NeedFromCustomer,CauseCard,SourceChip,Recommendations,CaseChat,CloseCaseSheet}.tsx
  lib/supabase/{server,browser,admin}.ts
  lib/auth/allowed.ts
  lib/knowledge/{types,scrub,chunk,embed,store,search,fuse}.ts
  lib/sources/devportal.ts
  lib/ai/{client,schemas,prompt,diagnose,chat,close}.ts
  lib/ai/playbooks/email.md
  lib/cases/{repo,actions}.ts
  inngest/{client,functions}.ts
tests/e2e/smoke.spec.ts
```

Tests sit next to code as `*.test.ts`. Pure modules are unit-tested with Vitest. DB-backed tests are `*.int.test.ts`, run against local Supabase (`supabase start`) via `pnpm test:int`.

---

### Task 1: Scaffold the app with the HomeownerHub design system

**Files:**
- Create: `package.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `.env.example`, `.gitignore`, `src/app/globals.css`, `src/components/ui/*`, `src/lib/tokens.ts`
- Test: `src/lib/tokens.test.ts`

**Interfaces:**
- Produces: `@/components/ui/{Button,Card,Alert,Input,Textarea,Dialog,DropdownMenu,Tooltip,Badge,StatusBadge,EmptyState,Skeleton,PageHeader,Tabs}`; `tokens` from `@/lib/tokens`, with `tokens.color.accent === '#0D9488'`.

- [ ] **Step 1:** Run `git init`. Create a Next 15 app with pnpm, TypeScript, Tailwind, App Router, `src/` dir and the `@/*` alias. Add dev deps `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`. Set scripts: `dev`, `build`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:int` (`vitest run --config vitest.int.config.ts`), `e2e` (`playwright test`).
- [ ] **Step 2:** Copy `~/HomeownerHub/packages/ui/src/tokens.ts` → `src/lib/tokens.ts` and `~/HomeownerHub/packages/ui/tailwind.config.ts` → `tailwind.config.ts`. Copy the component files listed in Interfaces plus their `lib/` helpers into `src/components/ui/`. Rewrite `@homeowner-portal/ui` imports to `@/components/ui` / `@/lib`. Drop HOA-specific pieces (`HubSwitcher`, `BarBGate`, `NoOrgSelected`, `BrandLogo`). Add the `accent` color `#0D9488` to tokens and Tailwind.
- [ ] **Step 3: Write the failing test** `src/lib/tokens.test.ts`:
```ts
import { tokens } from './tokens'
test('brand + accent colors', () => {
  expect(tokens.color.brand).toBe('#2563EB')
  expect(tokens.color.accent).toBe('#0D9488')
})
```
Adapt the property path to the real shape of the copied `tokens.ts`, keeping both asserted values.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS once the accent is added. If it passes before the edit, the assertion is wrong; fix it.
- [ ] **Step 5:** Run `pnpm typecheck && pnpm build`. Expected: both succeed.
- [ ] **Step 6: Commit** `feat: scaffold app with HomeownerHub design system`.

### Task 2: Bilingual shell — next-intl, RTL, locale toggle

**Files:**
- Create: `src/i18n/{routing,request,dir}.ts`, `middleware.ts`, `messages/{en,he}.json`, `src/app/[locale]/layout.tsx`, `src/components/LocaleToggle.tsx`
- Test: `src/i18n/dir.test.ts`, `src/i18n/messages.test.ts`

**Interfaces:**
- Produces: `type Locale = 'he' | 'en'`; `locales: Locale[]`; `defaultLocale: 'he'`; `dirFor(locale: Locale): 'rtl' | 'ltr'`; `<LocaleToggle />` (renders `עב | EN`, swaps the locale segment of the current path, keeps the query string).

- [ ] **Step 1: Write failing tests:**
```ts
// dir.test.ts
import { dirFor } from './dir'
test('he is rtl, en is ltr', () => { expect(dirFor('he')).toBe('rtl'); expect(dirFor('en')).toBe('ltr') })
// messages.test.ts — key parity so no string is missing in one language
import en from '../../messages/en.json'; import he from '../../messages/he.json'
const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`])
test('he and en have identical keys', () => { expect(keys(he).sort()).toEqual(keys(en).sort()) })
```
- [ ] **Step 2:** Run `pnpm test src/i18n`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement `dirFor`, the next-intl routing (`localePrefix: 'always'`, cookie `NEXT_LOCALE`) and the middleware. In the layout, set `<html lang={locale} dir={dirFor(locale)}>` and load Inter + Heebo through `next/font/google` as CSS variables. The header shows the app name ("Priority Support Agent" / "סוכן תמיכה Priority") and `LocaleToggle`. Use Tailwind logical properties (`ms-`/`me-`/`ps-`/`pe-`, `text-start`) everywhere, never `ml-`/`mr-`/`text-left`.
- [ ] **Step 4:** Run `pnpm test src/i18n`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: bilingual HE/EN shell with RTL and locale toggle`.

### Task 3: Supabase schema, single-user auth

**Files:**
- Create: `supabase/config.toml`, `supabase/migrations/0001_init.sql`, `src/lib/supabase/{server,browser,admin}.ts`, `src/lib/auth/allowed.ts`, `src/app/[locale]/login/page.tsx`, `src/app/auth/callback/route.ts`, `vitest.int.config.ts`
- Test: `src/lib/auth/allowed.test.ts`, `supabase/schema.int.test.ts`

**Interfaces:**
- Produces: `isAllowedEmail(email: string | null | undefined, allowed = process.env.ALLOWED_EMAIL): boolean` (case-insensitive, trimmed); `createServerClient()`, `createBrowserClient()`, `createAdminClient()` (service role, server-only, used by Inngest jobs).
- Tables (all with `id uuid pk default gen_random_uuid()`, `owner_id uuid not null references auth.users`, `created_at timestamptz default now()`, RLS `owner_id = auth.uid()`):
  - `cases`: `title text`, `body text not null`, `label text`, `priority_version text`, `deployment text check in ('cloud','onprem','unknown')`, `interface text check in ('web','windows','unknown')`, `category text`, `status text check in ('open','diagnosing','resolved','unresolved') default 'open'`, `locale text not null`, `closed_at timestamptz`
  - `case_attachments`: `case_id`, `storage_path text`, `mime text`
  - `case_messages`: `case_id`, `role text check in ('user','assistant')`, `content text`, `locale text`
  - `diagnoses`: `case_id`, `status text check in ('pending','ready','failed')`, `result jsonb`, `error text`, `model text`, `retrieved_ids uuid[]`
  - `step_feedback`: `case_id`, `diagnosis_id`, `cause_index int`, `step_index int`, `outcome text check in ('tried','worked','failed')`
  - `sources`: `key text unique`, `name text`, `trust_tier text`, `enabled bool default true`, `cursor jsonb`
  - `source_runs`: `source_key text`, `started_at`, `finished_at`, `added int`, `updated int`, `error text`
  - `knowledge_items`: `source_key text`, `external_id text`, `source_url text`, `title text`, `language text check in ('he','en')`, `doc_type text check in ('faq','sop','release_note','dev_doc','community','verified_fix','user_saved','vendor_doc','playbook')`, `trust_tier text check in ('verified','official','vendor','community')`, `priority_versions text[]`, `interface text`, `category text`, `published_at`, `updated_at`, `content_hash text`, `body text`, `case_id uuid null`, unique (`source_key`,`external_id`)
  - `knowledge_chunks`: `item_id` (cascade), `ord int`, `text text`, `embedding vector(1024)`, `tsv tsvector generated always as (to_tsvector('simple', text)) stored`. Indexes: HNSW on embedding (`vector_cosine_ops`), GIN on tsv.
  - Knowledge tables are owned by the single user too. Jobs write with the service role and set `owner_id` from env `OWNER_USER_ID`.

- [ ] **Step 1: Write failing test** `allowed.test.ts`:
```ts
test('only the configured email', () => {
  expect(isAllowedEmail(' Asaf@X.com ', 'asaf@x.com')).toBe(true)
  expect(isAllowedEmail('other@x.com', 'asaf@x.com')).toBe(false)
  expect(isAllowedEmail(undefined, 'asaf@x.com')).toBe(false)
  expect(isAllowedEmail('asaf@x.com', '')).toBe(false)
})
```
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement `isAllowedEmail`. Write `0001_init.sql` with `create extension if not exists vector`, the tables, indexes and RLS above. Login is a magic link (`signInWithOtp`). It refuses non-allowed emails before calling Supabase, and the callback route signs out and redirects to `/login?error=denied` when the email is not allowed. Middleware chains next-intl and redirects unauthenticated users to `/[locale]/login`.
- [ ] **Step 4: Write the integration test** `schema.int.test.ts`. It creates two users through the admin client, inserts a case as user A, and asserts user B's client sees `0` rows of `cases`. (RLS is the guard even with one real user.)
- [ ] **Step 5:** Run `supabase start && supabase db reset && pnpm test && pnpm test:int`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: supabase schema with RLS and single-user magic-link auth`.

### Task 4: Knowledge core — scrub, chunk, embed, store, hybrid search

**Files:**
- Create: `src/lib/knowledge/{types,scrub,chunk,embed,store,search,fuse}.ts`, `supabase/migrations/0002_search.sql`
- Test: `src/lib/knowledge/{scrub,chunk,fuse}.test.ts`, `src/lib/knowledge/search.int.test.ts`

**Interfaces:**
- Produces:
  - `type TrustTier = 'verified'|'official'|'vendor'|'community'`
  - `type KnowledgeInput = { sourceKey: string; externalId: string; sourceUrl: string|null; title: string; language: 'he'|'en'; docType: DocType; trustTier: TrustTier; priorityVersions: string[]; interface: 'web'|'windows'|'cloud'|'any'; category: string|null; publishedAt: string|null; updatedAt: string|null; body: string; caseId?: string }`
  - `scrub(text: string): string`: replaces emails with `[email]`, phone numbers (IL formats `05X-XXXXXXX`, `+972…`, and generic 9+ digit runs with separators) with `[phone]`, and IPv4 addresses with `[ip]`. It must **not** alter error codes like `535 5.7.3`, `80040e14`, `ORA-28000` or version strings like `25.1`.
  - `chunk(text: string, opts?: { maxChars?: number; overlap?: number }): string[]`: default `maxChars 1800`, `overlap 200`. Splits on headings, then paragraphs, never mid-word, and drops no text.
  - `embed(texts: string[], inputType: 'document'|'query'): Promise<number[][]>`: Voyage `POST https://api.voyageai.com/v1/embeddings`, model `voyage-3.5`, `output_dimension: 1024`, batches of 64.
  - `upsertKnowledge(input: KnowledgeInput): Promise<{ id: string; changed: boolean }>`: computes the sha256 `content_hash` of the scrubbed body. If unchanged it returns `changed:false` with no re-embed; otherwise it replaces the chunks.
  - `fuseResults(vector: Hit[], keyword: Hit[], opts: { k?: number; rrfK?: number; tierBoost?: Record<TrustTier, number>; versionHint?: string|null }): Hit[]`, where `Hit = { chunkId: string; itemId: string; trustTier: TrustTier; priorityVersions: string[]; rank: number }`. RRF score `1/(rrfK+rank)` summed across both lists (`rrfK` default 60), multiplied by `tierBoost` (default verified 1.5, official 1.2, vendor 1.1, community 1.0), then ×1.15 when `versionHint` matches the major version of any item version. Returns the top `k` (default 12), deduplicated to one best chunk per item.
  - `searchKnowledge(query: string, opts?: { versionHint?: string|null; k?: number }): Promise<RetrievedItem[]>`, where `RetrievedItem = { itemId: string; title: string; sourceUrl: string|null; trustTier: TrustTier; docType: DocType; updatedAt: string|null; priorityVersions: string[]; snippet: string; caseId: string|null }`.
  - SQL functions in `0002_search.sql`: `match_chunks_vector(q vector(1024), n int)` and `match_chunks_keyword(q text, n int)` (uses `websearch_to_tsquery('simple', q)`). Both return `chunk_id, item_id, trust_tier, priority_versions, rank`.

- [ ] **Step 1: Write failing tests:**
```ts
// scrub.test.ts
test('masks contact data, keeps error codes and versions', () => {
  const s = scrub('Call 052-1234567 or +972 52 123 4567, mail dana@corp.co.il. Error 535 5.7.3 and 80040e14 on v25.1, ORA-28000, host 10.0.0.12')
  expect(s).not.toMatch(/dana@|052-1234567|123 4567|10\.0\.0\.12/)
  expect(s).toContain('535 5.7.3'); expect(s).toContain('80040e14'); expect(s).toContain('ORA-28000'); expect(s).toContain('25.1')
})
// chunk.test.ts
test('no text lost and chunks bounded', () => {
  const text = Array.from({ length: 40 }, (_, i) => `## H${i}\n` + 'word '.repeat(120)).join('\n\n')
  const parts = chunk(text, { maxChars: 1800, overlap: 0 })
  expect(parts.every(p => p.length <= 1800)).toBe(true)
  expect(parts.join(' ').replace(/\s+/g, ' ').trim()).toBe(text.replace(/\s+/g, ' ').trim())
})
// fuse.test.ts
test('keyword-only exact error hit survives into top k', () => {
  const vector = Array.from({ length: 20 }, (_, i) => hit(`v${i}`, 'community', i + 1))
  const keyword = [hit('exact', 'official', 1)]
  expect(fuseResults(vector, keyword, { k: 12 }).map(h => h.itemId)).toContain('exact')
})
test('verified outranks community at equal rank', () => {
  const r = fuseResults([hit('c', 'community', 1)], [hit('v', 'verified', 1)], {})
  expect(r[0].itemId).toBe('v')
})
```
(`hit(itemId, tier, rank)` is a local helper building a `Hit` with `chunkId = itemId + '-0'`.)
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement `scrub`, `chunk`, `fuseResults` to the signatures above.
- [ ] **Step 4:** Run them. Expected: PASS.
- [ ] **Step 5:** Implement `embed`, `upsertKnowledge`, the SQL functions and `searchKnowledge`. `searchKnowledge` embeds the query (`inputType 'query'`), calls both SQL functions with `n = 40`, fuses, then loads item metadata. Write `search.int.test.ts`: upsert one item whose body contains `80040e14` and 5 unrelated items (stub `embed` with deterministic vectors via `vi.mock`), then assert `searchKnowledge('error 80040e14')[0].itemId` is the `80040e14` item's id. Also assert that a second `upsertKnowledge` with the same body returns `changed:false`.
- [ ] **Step 6:** Run `pnpm test && pnpm test:int`. Expected: PASS.
- [ ] **Step 7: Commit** `feat: knowledge core with scrub, chunking, embeddings and hybrid RRF search`.

### Task 5: Developer Portal source + Email playbook seed

**Files:**
- Create: `src/lib/sources/devportal.ts`, `src/lib/ai/playbooks/email.md`, `src/inngest/client.ts`, `src/inngest/functions.ts`, `src/app/api/inngest/route.ts`
- Test: `src/lib/sources/devportal.test.ts`, `src/lib/sources/__fixtures__/send-mail.md`

**Interfaces:**
- Consumes: `upsertKnowledge`, `scrub` (Task 4).
- Produces:
  - `DEVPORTAL_REPO = 'PrioritySoftware/PrioritySoftware.github.io'`; `DEVPORTAL_DIRS = ['_sdk','_restapi','_api','_mcp','_troubleshooting','_tutorial']`
  - `parseDevPortalDoc(path: string, raw: string): KnowledgeInput`: strips YAML front matter (title from `title:` or the first `#` heading), converts the Markdown to plain text keeping headings, and sets `sourceUrl = 'https://prioritysoftware.github.io/' + <dir without leading underscore> + '/' + <basename without .md>`, `docType 'dev_doc'`, `trustTier 'official'`, `language 'en'`, `interface 'any'`, `externalId = path`.
  - `syncDevPortal(): Promise<{ added: number; updated: number; skipped: number }>`: reads the HEAD commit SHA via the GitHub API (`GET /repos/{repo}/commits/main`). If it equals `sources.cursor.sha`, it returns early. Otherwise it lists the tree (`/git/trees/{sha}?recursive=1`), filters `.md` files under `DEVPORTAL_DIRS`, fetches raw content from `raw.githubusercontent.com`, upserts each file, stores the new SHA and writes a `source_runs` row. Uses optional `GITHUB_TOKEN`.
  - Inngest: `inngest = new Inngest({ id: 'priority-support-agent' })`; function `devportal-sync` on cron `0 2 * * *` (nightly) plus event `sources/devportal.sync`; function `playbooks-seed` on event `app/playbooks.seed` that upserts `email.md` as `sourceKey 'playbook'`, `externalId 'email'`, `docType 'playbook'`, `trustTier 'official'`.
- `email.md` content (Claude drafts it from the spec §7 and the research; header line `<!-- DRAFT — pending Asaf review -->`) must cover, in this order:
  1. First question: which mail method (Gmail/O365 OAuth via Priority Connect / Outlook plugin / Other Servers SMTP via the Mail Servers form), and when it was last defined. Redefining one wipes the previous one.
  2. Microsoft basic SMTP AUTH disabled by default end of Dec 2026, with symptoms `535 5.7.3` / `5.7.139`.
  3. `5.7.57` (client not authenticated).
  4. Port/TLS combinations (587 STARTTLS vs 465 SSL).
  5. Authenticated SMTP per mailbox.
  6. App passwords dying with basic auth.
  7. Outlook option missing → plugin not installed.
  8. Constant `MAILCRM`.
  9. TTS group mail not sent.
  10. "Send Test Message".

  Cite the source URLs from the spec research inline.

- [ ] **Step 1:** Save a real copy of `_sdk/Send-Mail.md` from the repo as the fixture. **Write the failing test:**
```ts
test('parses Send-Mail dev doc', () => {
  const k = parseDevPortalDoc('_sdk/Send-Mail.md', fixture)
  expect(k.sourceUrl).toBe('https://prioritysoftware.github.io/sdk/Send-Mail')
  expect(k.title.length).toBeGreaterThan(0)
  expect(k.body).toContain('MAILMSG')
  expect(k.body).not.toMatch(/^---/m)
  expect(k).toMatchObject({ docType: 'dev_doc', trustTier: 'official', language: 'en' })
})
```
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement `parseDevPortalDoc`, `syncDevPortal`, the Inngest client/functions/route, and draft `email.md`.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Manual verification:** run `npx inngest-cli dev` and `pnpm dev`, then send event `sources/devportal.sync`. Expected: a `source_runs` row with `added ≥ 100` and `error null`. Send it again. Expected: early return (SHA unchanged). Send `app/playbooks.seed`. Expected: one `playbook` item.
- [ ] **Step 6: Commit** `feat: developer portal ingestion and draft email playbook`.

### Task 6: Case creation — New ticket page

**Files:**
- Create: `src/lib/cases/{repo,actions}.ts`, `src/components/case/NewTicketForm.tsx`, `src/app/[locale]/page.tsx`
- Test: `src/lib/cases/actions.test.ts`

**Interfaces:**
- Produces:
  - `NewCaseInput = z.object({ body: z.string().trim().min(10).max(100_000), priorityVersion: z.string().regex(/^\d{2}\.\d$/).optional(), deployment: z.enum(['cloud','onprem','unknown']).default('unknown'), interface: z.enum(['web','windows','unknown']).default('unknown'), label: z.string().max(80).optional(), locale: z.enum(['he','en']) })`
  - Server action `createCase(formData: FormData): Promise<{ caseId: string } | { error: string }>`: validates, inserts `cases` (status `diagnosing`) and a `diagnoses` row (`pending`), uploads screenshots (≤5 files, ≤10 MB each, image/*) to Storage bucket `case-attachments`, sends Inngest event `case/diagnose.requested` `{ caseId, diagnosisId }`, and redirects to `/[locale]/cases/[id]`.
- UI: one large Textarea ("Describe the problem…" / "תאר את הבעיה…"), optional fields collapsed under "More details" (version, cloud/on-prem, Web/Windows, label), a screenshot dropzone, and a submit button. There is no customer field.

- [ ] **Step 1: Write failing test** (schema behavior):
```ts
test('NewCaseInput', () => {
  expect(NewCaseInput.safeParse({ body: 'short', locale: 'he' }).success).toBe(false)
  expect(NewCaseInput.safeParse({ body: 'x'.repeat(50), priorityVersion: '25.1', locale: 'en' }).success).toBe(true)
  expect(NewCaseInput.safeParse({ body: 'x'.repeat(50), priorityVersion: 'v25', locale: 'en' }).success).toBe(false)
  expect(NewCaseInput.parse({ body: 'x'.repeat(50), locale: 'en' }).deployment).toBe('unknown')
})
```
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement the schema, repo, action and page.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: new ticket intake`.

### Task 7: Diagnosis engine

**Files:**
- Create: `src/lib/ai/{client,schemas,prompt,diagnose}.ts`; add function `diagnose-case` to `src/inngest/functions.ts`
- Test: `src/lib/ai/{prompt,diagnose}.test.ts`

**Interfaces:**
- Consumes: `searchKnowledge`, `RetrievedItem` (Task 4); case rows (Task 6).
- Produces:
  - `anthropic` client singleton; `DIAGNOSIS_MODEL = 'claude-opus-5-5'`.
  - `Diagnosis` Zod schema:
```ts
const Step = z.object({ text: z.string(), sourceIds: z.array(z.string()), agentReasoning: z.boolean() })
const Cause = z.object({
  title: z.string(),
  likelihood: z.enum(['very_likely','likely','possible','unlikely']),
  why: z.string(),
  confirm: z.array(Step).min(1),
  fix: z.array(Step).min(1),
})
export const Diagnosis = z.object({
  category: z.string(),                // one of TAXONOMY keys
  summary: z.string(),
  needFromCustomer: z.array(z.object({ question: z.string(), why: z.string() })),
  causes: z.array(Cause).min(1).max(5),
  recommendations: z.array(z.object({ kind: z.enum(['reply_draft','preventive','pattern','other']), text: z.string() })),
  customerReplyDraft: z.string(),
})
```
  - `TAXONOMY` (keys used for `category`): `email, printing, privileges, bpm, interfaces, installation, database, licensing, performance, upgrades, login, api, tts, backup, tax_authority, mobile, web_interface, reports, hardware_cloud, payments, other`. Display labels for each key live in `messages/*.json`.
  - `buildDiagnosisPrompt(input: { caseBody: string; locale: 'he'|'en'; versionHint: string|null; deployment: string; interface: string; retrieved: RetrievedItem[]; playbook: string }): { system: string; user: string }`. `system` contains, verbatim: `Respond entirely in ${locale === 'he' ? 'Hebrew' : 'English'}`, the rule "You cannot see the customer's system: phrase causes as hypotheses with a confirm step", the rule that every step must list the `sourceIds` it relies on from the provided sources or set `agentReasoning: true`, and the playbook text. `user` lists the sources as `<source id="…" tier="…" version="…" updated="…">snippet</source>` followed by the case.
  - `enforceCitations(d: Diagnosis, retrievedIds: Set<string>): Diagnosis`: removes unknown `sourceIds`; marks a step whose `sourceIds` end up empty as `agentReasoning: true`; caps a cause's likelihood at `possible` when none of its steps cite a source.
  - `runDiagnosis(caseId: string, diagnosisId: string): Promise<{ status: 'ready' } | { status: 'failed'; error: string }>`: loads the case, calls `searchKnowledge(case.body, { versionHint })`, builds the prompt and calls the API, then writes the diagnosis row and sets the case status `open`. API call:
```ts
const res = await anthropic.beta.messages.parse({
  model: DIAGNOSIS_MODEL, max_tokens: 16000,
  thinking: { type: 'adaptive' }, output_config: { effort: 'high', format: zodOutputFormat(Diagnosis) },
  betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
  system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
  messages: [{ role: 'user', content: user }],
})
```
    Before reading `parsed_output`, check `stop_reason`: `refusal` → failed (`'refused'`); `max_tokens` → failed (`'too_long'`); `parsed_output == null` → failed (`'unparseable'`). Screenshots are attached as image blocks before the text. If the `beta.messages.parse` + `fallbacks` typing is missing in the installed SDK version, fetch the TS SDK docs listed in the claude-api skill's `shared/live-sources.md` instead of guessing.
  - Inngest `diagnose-case` on `case/diagnose.requested`, retries 2.

- [ ] **Step 1: Write failing tests:**
```ts
// prompt.test.ts
test('answers in UI locale regardless of ticket language', () => {
  const p = buildDiagnosisPrompt({ caseBody: 'המיילים לא נשלחים, שגיאה 535 5.7.3', locale: 'en', versionHint: '25.1', deployment: 'cloud', interface: 'web', retrieved: [], playbook: 'PB' })
  expect(p.system).toContain('Respond entirely in English')
  expect(p.user).toContain('535 5.7.3')
  expect(p.system).toContain('PB')
})
// diagnose.test.ts
test('enforceCitations strips unknown ids and caps uncited causes', () => {
  const d = enforceCitations(sampleDiagnosis({ sourceIds: ['ghost'] , likelihood: 'very_likely' }), new Set(['real']))
  expect(d.causes[0].fix.every(s => s.agentReasoning && s.sourceIds.length === 0)).toBe(true)
  expect(d.causes[0].likelihood).toBe('possible')
})
test('runDiagnosis fails cleanly on refusal', async () => {
  mockAnthropicParse({ stop_reason: 'refusal', parsed_output: null })
  expect(await runDiagnosis(caseId, diagId)).toEqual({ status: 'failed', error: 'refused' })
})
test('runDiagnosis fails cleanly on max_tokens', async () => {
  mockAnthropicParse({ stop_reason: 'max_tokens', parsed_output: null })
  expect(await runDiagnosis(caseId, diagId)).toEqual({ status: 'failed', error: 'too_long' })
})
```
(`sampleDiagnosis` and `mockAnthropicParse` are local test helpers. The repo and `searchKnowledge` are mocked via `vi.mock`.)
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement to the interfaces above.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Manual check** with a real key: create a case "Invoices stopped sending by email since Monday, error 535 5.7.3, v25.1 cloud". Expected: category `email`, and the first `needFromCustomer` item asks which mail method is used.
- [ ] **Step 6: Commit** `feat: cited diagnosis engine on Opus 5.5`.

### Task 8: Case view UI

**Files:**
- Create: `src/app/[locale]/cases/[id]/page.tsx`, `src/components/case/{NeedFromCustomer,CauseCard,SourceChip,Recommendations}.tsx`, server action `recordStepFeedback` and `translateText` in `src/lib/cases/actions.ts`
- Test: `src/components/case/{CauseCard,SourceChip}.test.tsx`

**Interfaces:**
- Consumes: `Diagnosis`, `RetrievedItem`.
- Produces:
  - `<SourceChip item={RetrievedItem} />`: label by tier. The `verified` label is the localized "You solved this on {date}" / "פתרת את זה ב-{date}". `community` shows "Community – unverified". Links to `sourceUrl` (opens in a new tab); `verified` links to `/[locale]/cases/[caseId]`.
  - `<CauseCard cause index sources onFeedback />`: title; a likelihood meter (4 dots); "How to confirm" and "Fix" numbered steps, each with a checkbox (tried → worked/failed) and its SourceChips; steps with `agentReasoning` show the badge "Agent reasoning – no source".
  - `<NeedFromCustomer items />` with "Copy as message" (copies the questions formatted as a polite customer message in the UI locale).
  - `recordStepFeedback(input: { caseId; diagnosisId; causeIndex; stepIndex; outcome })` writes `step_feedback`.
  - `translateText(text: string, to: 'he'|'en'): Promise<string>`: Opus 5.5, `effort: 'low'`, a plain-text response that keeps error codes, form names and code verbatim. Backs a "Translate" button on the customer reply draft.
  - Page states: `pending` (skeleton, plus "Analyzing…" with polling every 3s via `router.refresh()`), `failed` (Alert with the error and a "Retry" button that re-sends the event), `ready` (summary header → NeedFromCustomer → causes → Recommendations → chat → Close case button).
- [ ] **Step 1: Write failing tests:**
```tsx
test('agent-reasoning step shows no-source badge', () => {
  render(<Intl locale="en"><CauseCard cause={causeWith({ agentReasoning: true, sourceIds: [] })} index={0} sources={[]} onFeedback={() => {}} /></Intl>)
  expect(screen.getByText('Agent reasoning – no source')).toBeInTheDocument()
})
test('verified chip shows solved date in Hebrew', () => {
  render(<Intl locale="he"><SourceChip item={item({ trustTier: 'verified', updatedAt: '2026-12-01' })} /></Intl>)
  expect(screen.getByText(/פתרת את זה ב/)).toBeInTheDocument()
})
```
(`Intl` wraps `NextIntlClientProvider` with the real message files.)
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement the components, page, actions and messages.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: case view with causes, citations, step feedback, translate`.

### Task 9: Case chat (streaming)

**Files:**
- Create: `src/lib/ai/chat.ts`, `src/app/api/cases/[id]/chat/route.ts`, `src/components/case/CaseChat.tsx`
- Test: `src/lib/ai/chat.test.ts`

**Interfaces:**
- Consumes: `searchKnowledge`, `Diagnosis`, the `case_messages` repo.
- Produces:
  - `buildChatRequest(input: { caseBody: string; diagnosis: Diagnosis; history: { role: 'user'|'assistant'; content: string }[]; newMessage: string; retrieved: RetrievedItem[]; locale: 'he'|'en' }): { system: string; messages: Anthropic.MessageParam[] }`. The system prompt repeats the locale rule and citation rule (cite as `[source:<id>]`) and embeds the case body and the diagnosis JSON. It is cached with `cache_control`. Messages are append-only: the full history, then the new user message, with fresh retrieved sources in a `<sources>` block inside that new user turn.
  - `POST /api/cases/[id]/chat` with body `{ message: string }`: retrieves with `searchKnowledge(caseBody + '\n' + message)`, streams via `anthropic.messages.stream` (`claude-opus-5-5`, adaptive thinking, `effort: 'high'`, `max_tokens: 32000`, fallbacks as in Global Constraints), and returns a text stream. On finish it persists both messages. On refusal it streams the localized "I can't help with that request" text.
  - `<CaseChat caseId locale initialMessages />`: renders `[source:<id>]` markers as SourceChips.
- [ ] **Step 1: Write failing test:**
```ts
test('chat request is append-only and carries new sources in the last user turn', () => {
  const r = buildChatRequest({ caseBody: 'B', diagnosis: d, history: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }], newMessage: 'tried step 2, now error X', retrieved: [item({ itemId: 'k1' })], locale: 'he' })
  expect(r.messages.slice(0, 2)).toEqual([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }])
  const last = JSON.stringify(r.messages.at(-1))
  expect(last).toContain('tried step 2'); expect(last).toContain('k1')
  expect(r.system).toContain('Respond entirely in Hebrew')
})
```
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: streaming case chat with fresh retrieval`.

### Task 10: Close case → verified fix

**Files:**
- Create: `src/lib/ai/close.ts`, `src/components/case/CloseCaseSheet.tsx`, server actions `draftClose`/`confirmClose` in `src/lib/cases/actions.ts`
- Test: `src/lib/ai/close.test.ts`

**Interfaces:**
- Consumes: `upsertKnowledge`, `scrub`, `Diagnosis`, chat history, `step_feedback`.
- Produces:
  - `CloseDraft = z.object({ outcome: z.enum(['resolved','unresolved']), rootCause: z.string(), fixThatWorked: z.string(), category: z.string(), priorityVersion: z.string().nullable(), interface: z.enum(['web','windows','cloud','any']), title: z.string() })`
  - `draftCloseSummary(caseId: string): Promise<CloseDraft>`: Opus 5.5 `messages.parse` with `effort: 'medium'`, using the case, diagnosis, chat and step feedback (steps marked `worked` are strong signals). Written in the UI locale.
  - `verifiedFixFromDraft(draft: CloseDraft, ctx: { caseId: string; locale: 'he'|'en'; closedAt: string }): KnowledgeInput`: `sourceKey 'verified'`, `externalId = caseId`, `docType 'verified_fix'`, `trustTier 'verified'`, `body = scrub(` "Problem/Root cause/Fix" text `)`, `title = draft.title`, `priorityVersions = draft.priorityVersion ? [draft.priorityVersion] : []`, `caseId`. For `outcome 'unresolved'`: `docType 'verified_fix'` with title prefix "Open issue: " / "בעיה פתוחה: " and `trustTier 'community'`, so it never outranks real fixes.
  - `confirmClose(caseId, draft)`: upserts the knowledge item and sets the case `status` + `closed_at`.
  - `<CloseCaseSheet>`: a Radix Dialog (full-screen on mobile) pre-filled from `draftCloseSummary`, with editable fields and Confirm. Target: under 30 seconds from open to done.
- [ ] **Step 1: Write failing tests:**
```ts
test('resolved draft becomes a scrubbed verified fix', () => {
  const k = verifiedFixFromDraft({ ...draft, fixThatWorked: 'Re-ran OAuth, contact dana@corp.co.il 052-1234567' }, { caseId: 'c1', locale: 'en', closedAt: '2026-12-11' })
  expect(k).toMatchObject({ trustTier: 'verified', docType: 'verified_fix', externalId: 'c1', caseId: 'c1' })
  expect(k.body).not.toMatch(/dana@|052-1234567/)
})
test('unresolved never ranks as verified', () => {
  const k = verifiedFixFromDraft({ ...draft, outcome: 'unresolved' }, { caseId: 'c2', locale: 'he', closedAt: '2026-12-11' })
  expect(k.trustTier).toBe('community'); expect(k.title.startsWith('בעיה פתוחה: ')).toBe(true)
})
```
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: close case into verified fix`.

### Task 11: Cases list, smoke E2E, deploy

**Files:**
- Create: `src/app/[locale]/cases/page.tsx`, `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `README.md`
- Test: `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: the cases repo.
- Produces: a Cases list (DataTable; stacked cards below 640px) with filters for status and category, and a text search over `title`/`body`/`label` via `ilike`. Each row shows status, category, label, date and title.

- [ ] **Step 1: Write the E2E smoke test.** It uses env `E2E_BYPASS_AUTH=1`, which middleware honors **only** when `NODE_ENV !== 'production'`. It asserts:
  - `/he` has `html[dir=rtl]` and the Hebrew new-ticket heading;
  - clicking `EN` lands on `/en` with `html[dir=ltr]`;
  - at a 375px viewport, `document.documentElement.scrollWidth <= 375` on `/en`, `/en/cases` and `/he/cases`.
- [ ] **Step 2:** Run `pnpm e2e`. Expected: FAIL until the list page exists, then PASS.
- [ ] **Step 3: Deploy.**
  - Create a Supabase project, run `supabase db push`, create Storage bucket `case-attachments` (private), and set Auth Site URL to the Vercel domain.
  - Create a Vercel project with env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_EMAIL`, `OWNER_USER_ID`, `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, `GITHUB_TOKEN` (optional), `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `SENTRY_DSN`.
  - Connect the Inngest app to `/api/inngest`.
  - Document all of this in `README.md` and `.env.example`.
- [ ] **Step 4: Production verification:**
  1. Log in with the allowed email. A different email must be refused.
  2. Trigger `sources/devportal.sync` and `app/playbooks.seed`.
  3. Create an English case and a Hebrew case (535 5.7.3 email, and a TTS "tasks don't run" in Hebrew). Each must reach `ready` with ≥1 cited source.
  4. Chat once, close one case as resolved, and confirm a `verified_fix` knowledge item exists.
  5. Create a near-duplicate case. Its diagnosis must show the "You solved this on…" chip.
- [ ] **Step 5: Commit** `feat: cases list, e2e smoke, deployment docs`.

---

## Self-review notes

- **Spec coverage in this plan:** intent/case flow (§1, §6 screens 1–4), bilingual (§6), trust tiers and citations (§5, §8), anti-goals (Review Focus 3–5), Email playbook (§7), Developer Portal source (§5 #3), verified fixes (§5 #10), architecture (§9), privacy (§10).
- **Deferred to Plans 2–4 by design:** sources #1, 2, 4–9; Knowledge/Sources/Insights screens; contradiction detector; ⌘K palette; web and Telegram Save-to-knowledge; the bilingual glossary (it needs the Xpert KB pairs, so it lands in Plan 2); the 30-ticket evaluation set (Plan 2, once the KB has content).

---

## Amendment A (2026-12-10): no Anthropic API — Claude connector instead (spec §13)

This amendment overrides the tasks below where they conflict. Global Constraints change as follows:
- The diagnosis/chat/close **API-model** lines and the Haiku line are void.
- The app has **no** `@anthropic-ai/sdk` dependency and no `ANTHROPIC_API_KEY`.
- New env var: `MCP_SECRET`, at least 32 random URL-safe characters.

**Task 6 (amended):** after `createCase`, the case page shows **"Open in Claude"**, which links to `https://claude.ai/new?q=` + `encodeURIComponent(openInClaudePrompt(caseId, locale))`. No Inngest event is sent.
- `openInClaudePrompt(caseId: string, locale: 'he'|'en'): string` returns, in the UI locale, "Diagnose Priority support case <caseId> using the Priority Support Agent connector: call get_case, then follow get_instructions."
- Test: the prompt contains the case id and is in the correct language (English: contains "Diagnose"; Hebrew: contains "אבחן").
- The diagnosis row is no longer created at intake; `save_diagnosis` creates it.

**Task 7 (amended):** keep `Diagnosis`, `TAXONOMY`, `enforceCitations`. Replace `buildDiagnosisPrompt` with `buildDiagnosisInstructions({ locale, playbook })`. Add `parseDiagnosisSubmission(raw, retrievedIds)`. There is no `runDiagnosis`, Anthropic client or Inngest diagnose function.

**Task 8 (amended):**
- Remove `translateText` and the Translate button.
- The page states are now:
  - "No diagnosis yet": an "Open in Claude" button, with polling every 5s;
  - `ready`: the saved diagnosis.
  The `pending`/`failed` states are removed.
- Diagnoses are versioned: each `save_diagnosis` inserts a new row and the page shows the latest.

**Task 9 (replaced): Claude connector (MCP server)**
- **Files:** `src/lib/mcp/{auth,tools,server}.ts`, `src/app/mcp/[key]/[transport]/route.ts`; tests `src/lib/mcp/{auth,tools}.test.ts`.
- **Deps:** `mcp-handler`, `@modelcontextprotocol/sdk`.
- **Interfaces:**
  - `isValidMcpKey(key: string, secret = process.env.MCP_SECRET): boolean`. Constant-time comparison (`crypto.timingSafeEqual` on equal-length buffers); false when the secret is unset or shorter than 32 characters.
  - `registerTools(server, deps)` registers these tools. `deps` holds repo and search functions so tests use fakes.
    | Tool | Input schema | Behavior |
    |---|---|---|
    | `get_instructions` | `{ locale: 'he'\|'en' }` | Returns `buildDiagnosisInstructions` plus the playbooks text |
    | `search_knowledge` | `{ query: string; versionHint?: string; k?: number (1–20, default 8) }` | Returns RetrievedItem[] as JSON |
    | `get_knowledge_item` | `{ id: uuid }` | Full body plus metadata |
    | `find_similar_cases` | `{ query: string }` | Searches verified fixes and open cases |
    | `create_case` | NewCaseInput minus files | Returns `{ caseId, url }` |
    | `get_case` | `{ caseId }` | Body, metadata, latest diagnosis, step feedback |
    | `save_diagnosis` | `{ caseId; diagnosis; retrievedIds: string[] }` | Runs `parseDiagnosisSubmission` (citations restricted to `retrievedIds` that exist in `knowledge_items`); on failure returns `isError: true` with the zod error text so Claude can fix and resubmit; on success inserts a `diagnoses` row and sets the case category |
    | `record_step_feedback` | as Task 8 | |
    | `close_case` | `{ caseId; draft: CloseDraft }` | `confirmClose` |
    | `list_cases` | `{ status?; query? }` | |
  - The server `instructions` describe the workflow: get_case/create_case → get_instructions → search_knowledge (several queries, including exact error strings) and find_similar_cases → save_diagnosis → answer the user in chat with a short summary and a link to the case page.
  - Route: `createMcpHandler(server => registerTools(server, defaultDeps), { serverInfo }, { basePath: '/mcp/' + key })`. Returns 404 unless `isValidMcpKey(key)`. Middleware excludes `/mcp`.
- **Tests:**
  - `isValidMcpKey` rejects a wrong key, a short secret, an unset secret and a different length; accepts the exact key.
  - `save_diagnosis` with an invalid payload returns `isError` and writes nothing.
  - `save_diagnosis` with a ghost sourceId stores the step as `agentReasoning`.
  - `create_case` rejects a body shorter than 10 characters.
  - The tool list contains all 10 tool names.
- **Commit:** `feat: Claude connector (MCP) with diagnosis tools`.

**Task 10 (amended):**
- Remove `draftCloseSummary`.
- `<CloseCaseSheet>` pre-fills, without AI:
  - `rootCause` = the title of the cause with the most `worked` feedback, else the first cause;
  - `fixThatWorked` = that cause's fix steps with `worked`, else all of them;
  - `category` = the case category.
- `prefillCloseDraft(diagnosis, feedback): CloseDraft` is pure and tested.
- `verifiedFixFromDraft`/`confirmClose` are unchanged and shared with the `close_case` tool.

**Task 11 (amended):**
- Env list: drop `ANTHROPIC_API_KEY`, add `MCP_SECRET`.
- Production verification:
  1. Add the custom connector in claude.ai (Settings → Connectors → Add custom connector → `https://<domain>/mcp/<MCP_SECRET>/mcp`).
  2. Diagnose an English and a Hebrew ticket through Claude; each must appear in the app with ≥1 cited source.
  3. Close one case through Claude and one in the app.
- README documents connector setup.

**Review Focus changes:**
- Item 4 (refusal/parse failure) becomes: "Claude submits a malformed diagnosis → `save_diagnosis` returns a readable error and nothing is stored" (Task 9 test).
- Item 1 is covered by the `buildDiagnosisInstructions` locale test.
