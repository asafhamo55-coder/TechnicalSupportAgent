# Claude-level depth in the app (A + B)

## Why
Asaf is not deep-technical. A Claude diagnosis (plain explanation, numbered steps with screen/menu/field and
what to expect, terms, answers to the customer's own questions, a test call, a customer reply) was much easier
to act on than the app's instant hints. He wants the app at that level. The real ticket: HTTP 400 "לא ניתן להפעיל
API במסגרת סוג הרשיון של המשתמש הנוכחי" with a PAT, and four explicit customer questions.

## Constraints (from earlier decisions)
- No Anthropic API key in production: deep diagnosis runs in claude.ai via the MCP connector. The in-app Haiku
  analysis stays off.
- Accuracy over speed: never show advice that does not match; content not grounded in the knowledge base or
  Priority's public docs is marked as unverified / DRAFT pending Asaf's review.
- Every user-visible string in Hebrew and English (messages/he.json, messages/en.json). Customer messages
  follow the CSAT style (short, warm, specific).
- Repo is public: no secrets in git.

## A. Claude's depth inside the app
Root cause found: the Priority Support Agent connector was never added to the claude.ai account, so Claude
could neither read the case nor save the diagnosis (also on 10 Dec). The server itself is healthy.

A1. Connector health. Record when Claude last called the MCP endpoint (any tool). The case page shows
"Claude isn't connected" with setup steps and a copy-URL button when the connector has never been used, or a
case was opened in Claude and no diagnosis arrived within a reasonable time. Owner-only (behind login).

A2. Two new optional sections in the saved diagnosis (`explain`), rendered on the case page and requested by
get_instructions / save_diagnosis:
- `customerQuestions`: each question the customer explicitly asked, a short plain answer, and sources
  (KB ids and/or URLs); an answer that is a best guess says so.
- `tryIt`: ready-to-run test calls or commands (label, code, what a success / failure looks like), with a
  security note (never paste real tokens; hide Authorization / X-App-Key before sharing screenshots).
Older diagnoses without them still render.

## B. Richer instant hints (no AI)
The rules playbooks in src/lib/assist/guidance.ts gain, per area (all optional, shape already added):
`why` (usual cause in simple words), per-check `where` (menu path / screen, verbatim) and `expect` (what you
should see), and `terms` (glossary). Content is drafted from knowledge/guides/*.md and the existing entries;
nothing invented: if the guides don't give a menu path, say "search the menu for X" as today.
The live panel renders them: why under the meaning line, where/expect under each check, a terms list.

## Approaches considered
- Turn on the in-app Haiku analysis: closest to Claude for each ticket, but needs an API key, which Asaf
  rejected. Not taken.
- Only richer rules (B): instant, but generic. Taken together with A.
- Only fixing the Claude flow (A): full depth, but nothing better while typing. Taken together with B.
Asaf chose A + B.

## Left to the builders
Exact UI layout (follow the existing components), migration naming (next number), thresholds for
"no diagnosis arrived" (a sensible default, stated in code).
