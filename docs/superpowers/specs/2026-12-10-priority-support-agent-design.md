# Priority Support Agent — Design

**Date:** 2026-12-10
**Owner:** Asaf (sole user)
**Status:** Draft for approval

---

## 1. Intent

Asaf handles technical support tickets from end customers of **Priority ERP** (Priority Software). Support here means keeping the system healthy, configuring it correctly and fixing failures: email setup, printing and document design, permissions, interfaces, the TTS scheduler, upgrades, licensing, login problems and Israeli Tax Authority integration.

He wants a **standalone web app** with the same UI/UX standard as his HomeownerHub app. He pastes in a ticket (a problem description, plus any error text or screenshots). The agent then:

1. troubleshoots: classifies the problem and asks for the missing facts,
2. guides: gives ranked likely causes, each with step-by-step checks and fixes and cited sources,
3. recommends: suggests reply templates, preventive checks and recurring patterns that ease his work.

The agent **never connects to a customer's Priority system**. It works only from what Asaf gives it plus its own knowledge base.

The knowledge base **keeps enriching itself**. It pulls in public sources on a schedule, and it learns from every ticket Asaf solves, from the first ticket onward. There is no historical ticket archive.

### Why now
- No support or troubleshooting assistant exists for Priority. Priority's own AI (aiERP / v26 Companion, May 2026) covers finance, sales and supply chain, not support or administration.
- Microsoft turns off basic SMTP authentication by default for existing Microsoft 365 tenants **at the end of December 2026**. Priority customers sending mail with username/password or app passwords will start failing (`535 5.7.3`, `5.7.139`), so a wave of email tickets is imminent.

### Success looks like
- For a typical ticket, Asaf has a credible, cited diagnosis plan within a minute of pasting it.
- Closing a case takes about 30 seconds, so he actually does it, and his own verified fixes increasingly answer new tickets.
- The UI feels like HomeownerHub: clear, calm, mobile-friendly, with honest AI labels.

## 2. Goals, non-goals, anti-goals

**Goals**
- Ticket in, then a structured diagnosis, guided resolution and recommendations.
- Hebrew and English throughout, with a one-click switch.
- A self-enriching knowledge base built from public sources and Asaf's verified fixes.
- Every claim traceable to a source, with its date and Priority version.

**Non-goals (v1)**
- No connection to any customer Priority environment (no API, OData, MCP, SDK or database access).
- No multi-user support, teams or approval workflows. Asaf is the only user.
- No integration with an external ticketing system. Tickets are pasted in.
- No Priority client Help Wizard (CHM) content and no logged-in Priority Xpert content.

**Anti-goals** (the product fails if any of these happens, even if it technically works)
- **Confident wrong answers.** The agent cannot see the live system, so it must say "most likely X — confirm by Y" and never state a cause as fact.
- **Uncited advice.** Every resolution step links to where it came from.
- **Customer data leaking into the knowledge base.** Names, emails, phone numbers and company names are removed before anything is stored as knowledge.
- **Stale answers presented as current.** A fix from v17 must not be offered as-is for a v25 cloud customer.
- **Closing a case feels like paperwork.** If closing is slow, the learning loop dies.

## 3. Constraints

- Single user, hosted web app usable from both phone and laptop.
- Reuse HomeownerHub's stack and design language (see §6). This is a **new, separate repo** in `~/Technical Support Agent Priority SW`, not a new app inside the HomeownerHub monorepo.
- Polite, legal ingestion: respect robots.txt and rate limits, keep source attribution, and keep only technical content from community sources.
- Bilingual with right-to-left support. About 54% of Priority's knowledge base and all Tax Authority content is Hebrew-only.

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| **A** | **Hosted web app on the HomeownerHub stack** (Next.js + Supabase/pgvector + Inngest + Claude, on Vercel) | Small monthly hosting and AI cost; ticket text lives in Asaf's cloud database (with customer details removed) | **Chosen.** It is the only option that meets the HomeownerHub UI standard, ingests in the background while the laptop is closed, and works from the phone during a call. |
| B | Local Mac app with a local database | Most private, no hosting cost; but ingestion stops when the laptop is off, there is no phone access, and HomeownerHub components are hard to reuse | Rejected |
| C | Claude Project or skill with a knowledge folder | Fastest to set up; but no app, no case history, no close-the-case flow and no bilingual UI | Rejected: fails the core UI requirement |

## 5. Knowledge sources (the heart of the system)

All sources feed one knowledge base. Each stored item has: `source`, `source_url`, `title`, `language` (he/en), `doc_type` (faq / sop / release_note / dev_doc / community / verified_fix / user_saved / vendor_doc), `priority_versions[]`, `interface` (windows / web / cloud / any), `category` (taxonomy, §7), `trust_tier`, `published_at`, `updated_at`, `ingested_at`, a content hash, and text chunks with embeddings.

### Trust tiers (ranking order)
1. **Verified fix**: solved by Asaf, highest weight. Labeled "You solved this on <date>".
2. **Official**: Priority Software documentation.
3. **Vendor**: Microsoft or Google admin docs, for the email side.
4. **Community**: Telegram, partner sites, GitHub, Stack Overflow. Labeled "community – unverified" unless a reply confirms the fix worked.

### Source list (v1, in ingestion priority order)

| # | Source | What it gives | How we ingest | Refresh | Notes / risk |
|---|---|---|---|---|---|
| 1 | **Priority public support knowledge base (Xpert KB)**, ~6,887 articles (3,701 HE / 3,186 EN): FAQs, SOPs, install/upgrade guides, release notes, videos | Error message to fix pairs across every problem category; the highest-value source | Build the list of article IDs (the work queue) from `https://support.priority-software.com/sitemap.xml` (one request). Fetch each article as JSON from `GET https://xpertapi.priority-software.com/api/DocumentSearch/getDetails?id=<ID>&language=<Hebrew\|English>` (fields include `htmlRaw`, `priorityVersions`, `tags`, `dbType`, `updateDate`, `fileUrl`). Discover new IDs (e.g. `FQI26*`, `LBI26*`) via `POST .../DocumentSearch/query` keyword sweeps, because sitemap `lastmod` is frozen at 2023-01. | **Slow, low-volume mode (decided; no bulk download):** (a) **on demand**: when Asaf works a ticket, the agent runs a live KB search for that ticket and fetches only the top few articles, which are then cached; (b) **slow trickle**: a background job fetches a small daily quota (default 150 articles/day, adjustable in Settings), spaced out evenly through the day, highest value first (newest versions and the taxonomy categories Asaf actually sees most). Full coverage builds up over roughly 6–8 weeks. Each article is fetched once, then re-fetched only when its `updateDate` changes. The job **stops automatically** on any 403/429 or other block signal and shows an alert. No proxies, no disguised identity. | Public level-0 articles only, no login. The API is **undocumented**, so read at ≤1 request/second, cache, and send a clear User-Agent. **Read-only use of public articles; ingestion is not blocked on Priority's reply** (decided). Asaf may still email Priority as a courtesy. If Priority asks us to stop, or blocks access, the adapter is disabled. Keep `fileUrl` PDFs as linked documents. |
| 2 | **Telegram group "Priority – פריוריטי חוכמת ההמונים"** (`@PrioritySoftware`, ~660 members, Hebrew) | Real-world problems and fixes, newest issues first | Telegram MTProto API (official user API, `api_id`/`api_hash` from my.telegram.org) through **Asaf's existing account**, which joins the group. One-time full history backfill, then hourly incremental reads. **Read only, never posts.** Messages are grouped into threads (question plus replies, using reply chains and time windows), and an LLM turns each thread into a Q&A item: problem, fix, version hints, whether someone confirmed it worked. | Hourly | Remove author names and phone numbers, keep the message link for reference. Asaf optionally lets the group admins know. The session credential is stored encrypted. |
| 3 | **Priority Developer Portal**, repo `PrioritySoftware/PrioritySoftware.github.io` (MIT): SDK (~135 pages), REST/OData, Web SDK, webhooks, ODBC, MCP, OIDC migration, troubleshooting | Interfaces, BPM, printouts (WINHTML / Word templates), Send-Mail, STACK_ERR, performance monitoring, API errors | `git pull` the repo; parse Markdown in `_sdk`, `_restapi`, `_api`, `_mcp`, `_troubleshooting`, `_tutorial` | Nightly | MIT license, no risk. Commits weekly. |
| 4 | **Release notes and SOPs on `cdn.priority-software.com/docs/`** (PDF and HTML, EN and HE), e.g. `Release_Notes_v25_1_E.pdf`, `SOP_Setup_Email_22_1_E.html`, `SOP_Tax_Authorities_IL_25_0_H.pdf`, `Install_App_Server_22_0_H.pdf` | "Which version changed X", Israeli Tax Authority rules, install requirements | PDF text extraction (OCR fallback for image-only PDFs); discover URLs through KB `fileUrl` fields and known naming patterns | On new version (about twice a year) and weekly discovery | Public |
| 5 | **Priority support policy pages**: Support Services Agreement (IL), `/support/`, `/il/support/`, Tax-regulation FAQ `/il/resources/invoice-tax-regulation/` | Severity levels (4h / 24h / 48h), hours, exclusions (private developments, unsupported versions), escalation | HTML fetch | Monthly | Small and stable |
| 6 | **Vendor email docs**: Microsoft Exchange Online SMTP AUTH and OAuth docs, the basic-auth deprecation timeline post, Google Workspace SMTP docs | The Microsoft 365 / Gmail side of email failures | HTML fetch of a curated URL list | Weekly | Public |
| 7 | **Israeli partner and community knowledge**: priority-guru.co.il FAQ and articles, pitronim.co.il blog, ErpIL video tutorials (YouTube channel `UCN_le1Vo9HTi74NHGKSkyVw`, via transcripts), Priority YouTube channel RSS | Practical Hebrew how-tos (Outlook, TTS, print design, backups) | HTML crawl (WordPress), YouTube RSS plus captions | Weekly | Tag as community; much of it is older, so version-filter it |
| 8 | **Code and Q&A**: Stack Overflow tag `priority-web-sdk` (Stack Exchange API), GitHub READMEs (`assafch/Priority-Mcp`, `HirezRa/n8n-nodes-priority`, `skdevelop-priority/priority-erp-examples`) | API quirks and integration errors | Stack Exchange API; GitHub API for READMEs and docs only | Weekly | Low volume; community tier |
| 9 | **"Save to knowledge"** (manual): any post, email, link, screenshot or note Asaf pastes in | Anything the crawlers miss (other WhatsApp groups, colleague tips) | Paste box or URL in the UI; the agent extracts, removes customer details and categorizes, and Asaf confirms | Instant | Community tier unless Asaf marks it verified |
| 9b | **Telegram "Save to knowledge" bot** (requested by Asaf) | Lets Asaf capture useful posts from *any* Telegram chat or group, not only @PrioritySoftware | A private Telegram bot (Bot API, webhook into the app). Asaf **forwards** a message, several messages, a photo or screenshot with caption, or a link to the bot. The bot runs the same flow as the web "Save to knowledge": extract, remove customer and author details, categorize. It replies with a short preview (title, category, language) and buttons **[Save] [Edit in app] [Discard]**. Optional caption tags: `#verified` (mark as a verified fix) and `#case142` (attach to a case). The bot only responds to Asaf's Telegram user ID and ignores everyone else. | Instant | Community tier unless tagged `#verified`. Forwarded-from metadata keeps the original chat name and link when Telegram provides it. |
| 10 | **Verified fixes**: closed cases (§8) | Asaf's own experience | Generated at case close | Instant | Top trust tier |

**Explicitly excluded:** Priority client Help Wizard (CHM, needs an installed client, copyrighted), logged-in Xpert content, Xpert service-call or ticket data, private groups Asaf is not in, Facebook/LinkedIn/Reddit (no real groups found), the Muut forum (dead).

### Ingestion pipeline (all sources)
`fetch → normalize to text (HTML/PDF/Markdown → clean text, keep headings) → detect language → remove customer details (community and user sources) → classify (category, versions, interface) → chunk → embed → upsert, deduped by content hash → record in source health log`

- Every source adapter is an independent scheduled job. A failure in one source never blocks the others.
- **Contradiction detector:** when a new item conflicts with a verified fix or an official item on the same topic (e.g. a release note changes how mail auth works), create a "Knowledge alert" for Asaf instead of silently overriding.
- **Sources page** in the app: per source, show last run, items added or updated, errors, and a manual "run now" button.

## 6. UI/UX

Same standard as HomeownerHub (`~/HomeownerHub/DESIGN_STRATEGY.md`, `~/HomeownerHub/packages/ui`):
- **Tokens and components:** copy HomeownerHub's tokens (`tokens.ts`, `tailwind.config.ts`) and its core components (Button, Card, Alert, Form Input, Modal/Sheet, Dropdown, Toggle, Tooltip, Progress, Table, Avatar) into this repo. Use Inter for English and a Hebrew-capable companion font (e.g. Heebo or Assistant). This product gets its own sub-brand accent (my call: blue plus teal, a "technical" dialect).
- **Mobile-first:** every screen works at 375px, with a 44px minimum tap target and 16px minimum body text.
- **AI transparency patterns** from HomeownerHub §7: AI badge, inline citations, confidence indicator.
- **Bilingual:** one-click **עב / EN** toggle in the header that flips the UI language and direction (RTL/LTR) and is remembered. The agent answers in the selected UI language whatever language the ticket is in. Each answer has a **"Translate"** button to produce the other language (for a customer reply). Priority screen, form and field names appear in both languages, e.g. "הגדרות שרת דואר (Mail Servers)".

### Screens
1. **New ticket** (home): one large paste area for the technical problem description, plus optional screenshots, error text, Priority version, cloud/on-prem and Web/Windows (each optional; the agent asks if they matter). There is **no customer field**: Asaf enters technical questions only, never customer details (decided). Cases can have an optional free-text label of Asaf's own (e.g. "client A") if he wants it.
2. **Case view** (the core screen):
   ```
   ┌──────────────────────────────────────────────────────────┐
   │ ◆ Priority Support Agent              [ עב | EN ]  ⚙     │
   ├──────────────────────────────────────────────────────────┤
   │ Case #142 · Email · v25.1 Cloud · Open                   │
   │ "Invoices stopped sending by mail since Monday…"         │
   ├──────────────────────────────────────────────────────────┤
   │ ❓ Need from customer (2)   [Copy as message]            │
   │   • Which mail method: O365 / Outlook / SMTP?            │
   │   • Exact error text from the mail log                   │
   ├──────────────────────────────────────────────────────────┤
   │ 🤖 Likely causes                                         │
   │  1 ▸ Basic SMTP auth disabled by Microsoft  ●●●○ likely  │
   │      Confirm: … Fix: step 1…5   [Sources: MS, KB FQI…]   │
   │  2 ▸ Mail method was redefined (wiped O365) ●●○○         │
   │  3 ▸ …                                                   │
   ├──────────────────────────────────────────────────────────┤
   │ 💡 Recommendations  · reply draft · preventive check     │
   ├──────────────────────────────────────────────────────────┤
   │ 💬 Chat with the agent about this case …                 │
   │                                  [ Close case ✓ ]        │
   └──────────────────────────────────────────────────────────┘
   ```
   - **Likely causes** are ranked, each with a likelihood indicator, a "how to confirm" step, numbered fix steps naming exact Priority menus/forms/constants, and source chips (trust tier plus date plus version). Each step can be ticked off as tried.
   - **Need from customer:** the missing facts, with a one-click "copy as message" to the customer in Hebrew or English.
   - **Chat:** a follow-up conversation in the context of the case ("tried step 2, now I get error X").
   - **Recommendations:** a customer reply draft, a preventive tip (e.g. "audit all customers on basic SMTP before Dec 31"), and links to similar past cases.
3. **Close case** (sheet, about 30 seconds): the agent pre-fills root cause, the fix that worked, version, interface and category from the conversation. Asaf edits and confirms. This creates a **verified fix** with customer details removed. An "Unresolved / escalated to Priority" outcome is also allowed and is stored as a known-open issue.
4. **Cases list:** search and filter by status, category, customer, date. Each case keeps its full history.
5. **Knowledge:** search the knowledge base directly; browse by category; open an item with its source link; "Save to knowledge" paste box; Knowledge alerts (contradictions).
6. **Sources:** health and status per source (§5).
7. **Insights** (recommendations at the portfolio level): top categories this month, recurring problems (by category, version and Asaf's optional case labels), time to resolve, and suggested preventive actions or checklists (e.g. "3 customers hit TTS failures after upgrade → add a post-upgrade TTS check").
8. **Command palette** (⌘K, cmdk): jump to a case, search knowledge, start a new ticket.

## 7. Problem taxonomy (initial categories)

Seeded from the research. Used for classification, filters and insights:

Email (O365/Gmail OAuth via Priority Connect · Outlook plugin · SMTP Mail Servers · document mailing · TTS mail) · Printing & document design (HTML printouts, Word templates, labels, fonts) · Users & privileges · BPM / statuses / business rules · Interfaces & imports (form loads, STACK_ERR, journal loads) · Installation / application server / tabula.ini / IIS / SSL · Database (SQL Server / Oracle errors, restore, integrity) · Licensing · Performance · Upgrades / CU / BIN · Login / authentication / SSO / OIDC · REST/OData API & webhooks · TTS scheduler · Backups · Israel Tax Authority / allocation numbers / e-invoicing · Priority Mobile / app generator · Web interface / browser / plugin · Reports / Analytics / portals · Hardware & cloud ops · Payments / SHVA / bank / payroll files · Other.

**Built-in playbook at launch: Email.** A curated decision tree written into the agent's system knowledge.
1. First question: which of the three methods (O365/Gmail OAuth via Priority Connect, Outlook plugin, Other Servers SMTP), and when it was last defined. Redefining one method wipes the previous one.
2. Then the Microsoft basic-auth timeline, SMTP error codes (`535 5.7.3`, `5.7.57`, `5.7.139`), port/TLS combinations, Authenticated SMTP per mailbox, the MAILCRM constant, and TTS group mail.

Further playbooks (TTS, licensing, Tax Authority) are left for after v1.

## 8. How the agent works (diagnosis flow)

1. **Intake:** Asaf enters technical content only. A lightweight safety-net scrub (emails, phone numbers, URLs with tenant names) still runs before anything becomes knowledge. Extract error strings, version, interface, module and symptoms. Classify the category.
2. **Retrieve:** hybrid search (vector plus keyword, important for exact error codes like `80040e14`), filtered and boosted by version and interface, ranked by trust tier, then by how recent and how relevant. Similar past cases are pulled separately.
3. **Reason:** Claude produces structured output (JSON schema): missing facts to ask for, a ranked causes list (each with a confirm step, fix steps and source references), recommendations, and a customer reply draft. Every fix step must reference at least one retrieved source; any step without a source is labeled "agent reasoning – no source".
4. **Converse:** follow-up chat re-retrieves with the updated context.
5. **Learn:** case close produces a verified fix. Retrieval feedback (which sources helped, from the "tried, worked / didn't work" ticks) adjusts ranking weights.

## 9. Architecture

- **App:** Next.js 15 / React 19, Tailwind, Radix, cmdk, lucide, framer-motion, next-intl (or equivalent) for HE/EN and RTL. Hosted on Vercel.
- **Data:** Supabase Postgres with pgvector (knowledge chunks, embeddings), full-text search (keyword half of hybrid search), Storage (screenshots, source PDFs), Auth (single user; magic link or passkey).
- **Telegram group reader:** GramJS needs a persistent socket and a one-time interactive login, so it runs as a **small always-on worker** (e.g. Fly.io or Railway) using Asaf's existing account (decided), not as serverless. It uses low-frequency polling (hourly) and a stable IP to avoid Telegram anti-abuse resets. It writes raw threads to Supabase; Inngest processes them.
- **Telegram bot:** Bot API (e.g. grammY) on a Next.js route handler webhook, with a secret-token header check and an allow-list of exactly Asaf's Telegram user ID. Heavy processing is handed off to an Inngest job; the bot replies when the job is done.
- **Background jobs:** Inngest, with one scheduled function per source adapter plus classify/embed fan-out. Telegram uses GramJS (MTProto), with the session string encrypted in Supabase.
- **LLM:** Claude via the Anthropic API. **Opus 5.5 (`claude-opus-5-5`) for diagnosis, chat and close-case drafting** (decided by Asaf; quality over cost, no hard budget ceiling). My call: Haiku 5.5 for bulk classification and summarizing during ingestion (thousands of items), with Opus used where ingestion quality matters (Telegram thread → Q&A). Use prompt caching for the system prompt and playbooks.
- **Embeddings:** a multilingual embedding model with good Hebrew quality (my call: Voyage multilingual; the builder validates Hebrew retrieval quality before committing).
- **Observability:** Sentry, as in HomeownerHub.
- **Data model** (key tables): `cases`, `case_messages`, `case_attachments`, `diagnoses` (structured JSON per run), `verified_fixes`, `knowledge_items`, `knowledge_chunks`, `sources`, `source_runs`, `knowledge_alerts`, `feedback`.

## 10. Privacy & security

- Single authenticated user; Supabase row-level security anyway.
- **Asaf never enters customer details**, only technical descriptions (decided), so ticket text may go to Claude and be stored in `cases` as-is. The safety-net scrub still runs before text enters `knowledge_items`, and always runs on community sources (Telegram, forwarded posts).
- Secrets (Anthropic key, Telegram session, embedding key) are kept in env/Vault, never sent to the client.
- Community authors' names are never stored.

## 10b. Delivery

- **Full v1, no rush** (decided). There is no thin "email-first" release before the December SMTP cutoff.
- Suggested build order inside v1:
  1. foundation (app shell, design system, HE/EN, auth, data model);
  2. case flow (new ticket → diagnosis → chat → close case → verified fix) with the Email playbook;
  3. sources in priority order (Xpert KB, Telegram group, dev portal, CDN docs, policy, vendor email docs, partners, code/Q&A);
  4. Save to knowledge (web and Telegram bot);
  5. Knowledge, Sources and Insights screens, contradiction alerts, command palette.
- **Bilingual Priority names:** build a glossary by matching paired HE/EN KB articles (same ID with `_H`/`_E` suffix) and the dev portal. Where no pair is found, show only the name the source uses, and never let the model invent a translation.
- **Validation:** Claude drafts the Email playbook and a 30-ticket evaluation set from research. **Asaf reviews both** (he is the domain expert) before they are treated as ground truth.

## 11. Open items left to the builder

- Exact chunking sizes, ranking weights and the hybrid-search formula.
- Thread-grouping heuristics for Telegram.
- Choice of PDF/OCR library.
- Final model choice after a small evaluation set (e.g. 30 real-world tickets drafted from KB and Telegram examples, scored for correct top cause and citations).
- Specific Hebrew font.

## 12. Calls made by Claude (not explicitly decided by Asaf)

- New standalone repo, copying HomeownerHub tokens and components rather than sharing the package.
- Blue plus teal sub-brand accent.
- Voyage multilingual embeddings; Haiku for bulk ingestion (Opus 5.5 for diagnosis was Asaf's decision).
- Telegram reader on a small always-on worker (Fly.io/Railway).
- Bilingual glossary from paired KB articles; never invent translations.
- Ingestion schedules (daily / hourly / nightly / weekly as listed).
- Email as the only built-in playbook in v1.
- Insights screen included in v1.

---

## 13. Change (2026-12-10): AI runs in Claude, not via the API — decided by Asaf (option B)

The app **does not call the Anthropic API**. Asaf's Claude subscription does the reasoning inside claude.ai / Claude Desktop. The app plugs into Claude as a **custom connector**, a remote MCP server, which is Anthropic's supported way to give Claude your own tools.

**Flow:**
1. Asaf pastes a ticket into Claude, or clicks "Open in Claude" on a case he started in the app. That button opens `https://claude.ai/new?q=<prompt>` with the case id.
2. Claude calls the connector:
   - `get_instructions(locale)` returns the diagnosis rules and playbooks;
   - `search_knowledge` and `find_similar_cases` retrieve material;
   - `create_case` runs if the case doesn't exist yet;
   - `save_diagnosis(caseId, diagnosis)` is validated against the `Diagnosis` schema, and `enforceCitations` runs on it.
3. The app's case screen renders the saved diagnosis (cause cards, citations, step ticks, need-from-customer). Follow-up questions happen in the Claude chat. Claude can save an updated diagnosis at any time.
4. Closing a case works two ways:
   - in Claude via `close_case(caseId, draft)` (Claude drafts it), or
   - in the app's close sheet, pre-filled from the diagnosis without AI and edited by Asaf.

   Both create the verified fix.

**Connector tools (v1):**
- `get_instructions`
- `search_knowledge(query, versionHint?, k?)`
- `get_knowledge_item(id)`
- `find_similar_cases(query)`
- `create_case(...)`
- `get_case(caseId)`
- `save_diagnosis(caseId, diagnosis)`
- `record_step_feedback(...)`
- `close_case(caseId, draft)`
- `list_cases(status?, query?)`

The server also sends `instructions` at initialize time, so Claude knows the workflow without being told.

**Connector security:** single user. v1 uses a long random secret in the connector URL (`/mcp/<MCP_SECRET>` (or `/mcp/<MCP_SECRET>/mcp`)), compared in constant time, with HTTPS only. Writes use the service role with `OWNER_USER_ID`. If the URL leaks, rotating `MCP_SECRET` revokes it. OAuth for the connector is a later upgrade.

**Effects on the rest of the design:**
- No in-app chat and no AI translate button (both happen in Claude).
- No API-key cost; embeddings still use Voyage, which is not Anthropic.
- Ingestion classification becomes rule-based (path, keyword and tag rules) instead of Haiku.
- Telegram thread → Q&A summarization (Plan 3) will run either through Claude via the connector (a "process inbox" tool) or as a scheduled Claude Code job on Asaf's Mac. That is decided in Plan 3.
- Model choice (§9) no longer applies to the app. Asaf picks the model in Claude.

---

## 14. Change (2026-12-10): live ticket analysis with Claude Haiku (decided by Asaf)

Research (`docs/research/2026-12-10-support-methodology.md`) showed that rule-based guidance cannot reach the "top support engineer" bar. The live panel now runs a hybrid:

1. **Rules (instant):** extracted facts, setup, related knowledge (what exists today).
2. **One Claude Haiku 5.5 call per ticket (~3 s, ~$0.001)** with a strict JSON schema produces:
   - an IS / IS-NOT fact grid (what, where, when, extent);
   - the primary and secondary area, with a confidence level and the evidence for it;
   - the failure shape (partial / total after change / single user / intermittent / performance / unknown);
   - up to 4 hypotheses, each of which must explain the extent (why these fail AND why the others pass), plus one check and its expected result;
   - a reproduce plan: a minimal failing case plus a known-good control, each step with its expected result;
   - at most 3 questions, only for unknown facts, each naming the hypothesis it discriminates;
   - steps for the customer and a reply draft.

   Citations must be ids of the retrieved knowledge; unknown ids are stripped. AI output is labeled.
3. **Deep dive** stays in claude.ai via the connector (Asaf's subscription).

The app uses `ANTHROPIC_API_KEY` only for this Haiku call. Model: `claude-haiku-5-5`, `effort: low`. If the call fails or the key is missing, the rules-only panel remains.
