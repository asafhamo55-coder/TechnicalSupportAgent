# More public Priority knowledge sources (research, 2026-12-17)

Follow-up to `2026-12-17-sources.md` (release notes, Priority Guru, Pitronim, priority-software.com pages) and `2026-12-17-community-sources.md` (Stack Overflow, Telegram). Goal: more legitimate, public how-to and troubleshooting content for a non-technical Priority user, ideally step by step with screenshots.

Ground rules (unchanged): public pages only, no logins, robots.txt obeyed (the honest User-Agent `PrioritySupportAgent/0.1 (+personal support knowledge base)` is not named by any site, so the `*` group applies), terms checked, nothing downloaded beyond HTML/XML, no API keys, no Anthropic calls. Research used about 45 requests, 1.5-2 s or more apart: robots.txt files, sitemaps, three YouTube pages read by hand and a handful of sample pages. The committed fixtures are short synthetic copies that keep each site's real markup and use our own text.

## Kept

| Source | What it is | Access notes | Est. documents | Adapter |
|---|---|---|---|---|
| **Priority Forums Q&A** `https://priority-forums.com/he/forums/` | Public Hebrew bbPress forum about Priority since 2008. Forums "שימוש במערכת" (using the system) and "אפיון ופיתוח פריוריטי" (design and development), plus "דרושים" (jobs, skipped). **6,395 topics** in 7 Yoast topic sitemaps (real lastmod) and ~20 reply sitemaps (≈19,000 replies, so ~3 replies per topic). Real users' problems with answers from implementers, the closest thing to "other tickets" in Hebrew. | robots.txt (`*`) disallows only `/he/administrator/`, `/he/wp-admin/`-style system folders. Reading needs no login (posting does). No terms page restricting reading. User-generated content: author names, avatars and profile links are never read; post text runs through `scrubCommunity` (phones, emails, @handles, sign-offs) and `scrub` again on upsert. | **~4,000-4,500** answered topics (unanswered and job topics are skipped) | `src/lib/sources/forum.ts`, key `priority-forums`, `community` / `community`; each topic → `## Problem`, `## Asker follow-up`, `## Answer N`, `## Status` (confirmed when the asker thanked / said it worked), `## Source` |
| **Priority Forums tutorial posts** `https://priority-forums.com/he/<post>/` | The site owner's own series "בניית דוחות בפריוריטי" (report generator, parts 1-3, keys, table joins) and cash-flow management, with screenshots. | Same robots.txt. `post-sitemap.xml` (8 posts; 2 promotional ones filtered out). Old (2008, edited 2019); image paths are old relative Joomla paths, kept as markers anyway. | ~6 | `websites.ts` site `priority-forums-blog`, `community` |
| **Freetech (פריטק), a Priority partner** `https://freetech.co.il` | ~38 short Hebrew posts, ~28 of them how-tos: reset/restore password, update past exchange rates, add fields to screens, send mail from the Priority server via Gmail, copying a user's permissions, SSL for web access, production reporting, serial numbers, Excel interfaces, invoice allocation numbers... Some include screenshots. | robots.txt allows everything and explicitly welcomes AI agents (ClaudeBot, GPTBot... `Allow: /`). `post-sitemap.xml` (All in One SEO, `<loc>` wrapped in CDATA, now read by `parseSitemap`); marketing and course posts filtered out by path. | ~25-28 (short tips are kept when they read as steps, see below) | `websites.ts` site `freetech`, `community` |
| **Programming Pitfalls in Priority** `https://progpitfalls.blogspot.com` | English blog by a long-time Priority developer (since 2020): error messages, report and procedure bugs, Web-interface vs Windows differences, sending reports by mail, printing, BPM, interfaces. Technical, but it explains many errors that reach support. | Blogger robots.txt disallows only `/search` and `/share-widget`. `sitemap.xml` lists 145 posts with lastmod. No licence stated; used as a personal reference with a link back, like the partner sites. | **~144** | `websites.ts` site `progpitfalls`, `community` |
| **Priority Software YouTube how-to playlists** (channel `@Priority_software`, id `UCuOhaPagwvRNqyf7pVKi57A`) | "Priority ERP How-to videos - Step-by-step guides for users" (19 videos: analytics, custom reports on the homepage, sales report, pivot reports, custom expressions, short module overviews) and "Priority ERP סרטוני הדרכה - מדריכים שלב אחר שלב למשתמשים" (11 videos: **logging in with Microsoft/Google/email + troubleshooting**, **updating the VAT rate**, year-end webinar incl. VAT, version 25.1 launch webinars, digital price quotes, Helpbook, multi-company, rentals). | **YouTube's robots.txt disallows `/feeds/videos.xml` for every agent** (and `/timedtext_video`, so no transcripts), and YouTube's Terms of Service forbid automated access except by public search engines. So the channel is **not crawled**: the two playlist pages and three watch pages were read once by hand during this research, and their titles, durations and (for the 3 key Hebrew how-tos) cleaned descriptions are committed as a list in `youtube.ts`. The sync only reads robots.txt and would read the Atom feed only if YouTube ever allows it. Nothing is downloaded; the thumbnail is kept as an `[image: …]` URL. | **30** (Asaf can add more ids/descriptions to the list) | `src/lib/sources/youtube.ts`, key `priority-youtube`, `official` / `vendor_doc`, category `video` |

### Screenshots

All site adapters now keep the images of the article body in place, as their own line:

```
[image: <alt text or figure caption> — <absolute url>]
[image: <absolute url>]          (when the image has no useful alt text or caption)
```

(`src/lib/sources/images.ts`, `IMAGE_MARKER` parses it back.) Lazy-load attributes (`data-src`, `data-lazy-src`) are preferred over placeholder `src`, relative URLs are made absolute, and avatars, emoji, logos, icons, tracking pixels and `data:` URIs are dropped. Generic alt text ("לחץ להגדלה", "click to enlarge", file names) is ignored in favour of the figure caption. This applies to the existing sites too (Priority Guru, Pitronim, priority-software.com), not only the new ones. Images are never downloaded.

## Rejected or postponed

| Candidate | Why not |
|---|---|
| YouTube channel Atom feed (`/feeds/videos.xml?channel_id=…`) | Disallowed by YouTube's robots.txt for `*`; Terms of Service forbid non-search-engine automation. Replaced by the hand-collected list (see above). |
| YouTube transcripts / captions | `/timedtext_video` disallowed by robots.txt; the official route (Data API) needs an API key. |
| Other Priority YouTube playlists (customer success stories ×5, "Deep dive into our products" 39, "This is Priority", webcasts, Retail/Hospitality) | Marketing and case studies, not how-to. |
| priority-software.com `videos/` (60 pages) and `product-tours/` (13) | Product demos and marketing tours; no troubleshooting steps. |
| **rdpri.com** (R.D. Priority, partner) | 23 posts, but most are a YouTube embed plus one sentence (below the minimum text). robots.txt is Cloudflare's managed file (`ai-train=no`, blocks AI crawlers by name). Little text value. |
| **priorityerpconsultants.com** | Same Cloudflare AI-blocking robots.txt; sitemap returned 521 (origin down). English marketing for implementation services. |
| **erpil.co.il** (Interline) | Mostly module marketing pages and old version announcements (17.x). Its `/wizards/*.htm` pages look like copies of Priority's own help (CHM) wizards: copyrighted, excluded as in the earlier research. |
| **skdevelop.co.il** (Wix, has a "priority-blog") | robots.txt allows (and `ai-input=yes`), but the blog sitemap answered **429 Too Many Requests** at a 2 s pace: a block signal, so not pursued. Could be retried later with a long interval. |
| **Eshbel library PDFs** (`eshbelsaas.co.il/eshbel/primail/library/UserGuide_*.pdf`, `backoffice.eshbel.com/library/wizards/lang.N/NNN-userguide.pdf`) | Official Priority user guides (Cat. No. LB…) re-hosted by Eshbel. High value, but there is no index (files are only findable by guessing numbers), eshbelsaas.co.il robots.txt returned 502, and they are Priority's copyrighted manuals outside Priority's own CDN. Postponed: a short hand-picked list could be added like the release notes if Asaf confirms Eshbel publishes them for customers. |
| yaelgroup.com, edp.co.il, archi-tech.co.il, yissumithd.co.il, course-priority.co.il, optimate.co.il, mrcoral.co.il, getech.co.il, ke7.org | Partner / college / SEO sites whose Priority pages are sales, implementation or course marketing ("what is Priority", "how to choose an implementer"). yissumithd has a glossary page; not worth a source on its own. |
| bionit.co.il | The blog posts found by search are no longer in its sitemap (6 pages, all marketing). |
| noca.ai, engini.io, funner.co.il, filesmile.co.il | Integration / add-on vendors documenting their own products, not Priority itself. |
| yoavpriority.wixsite.com | Personal blog, a few posts from 2015 (keyboard shortcuts); too small and old. |
| Slideshare "Priority enterprise resource planning software" | A marketing deck; Slideshare's terms restrict scraping. |
| G2 / Capterra / TrustRadius / Software Advice | Reviews, not fixes (already rejected in the community research). |
| freetech.co.il bbPress forum (`topic-sitemap.xml`, `reply-sitemap.xml`) | Not checked in this pass; the forum adapter is generic enough (it also reads `bbp-reply-content`) to try later. |

### Short tips

Pages need 200 characters of article text (image markers do not count). A short tip is kept from 120 characters when the page has a heading (h1 or og:title) **and** the text reads as instructions: two or more list items / numbered steps, or a Priority menu path of three levels or more ("כספים > תחזוקת כספים > מטבעות"). Teasers, contact blurbs and image-only pages still fall under the minimum. Freetech's "איך לעדכן שערי מטבע קודמים?" (176 characters, one menu path) is now kept.

## How the new adapters work

- **Sites** (`freetech`, `progpitfalls`, `priority-forums-blog`): new `SiteConfig` entries in `websites.ts`, same hardened engine as the earlier sites: robots.txt obeyed, https on the site's own hosts only (sitemaps and redirects cannot send the crawler elsewhere), size caps and timeouts, 4 s between pages, ≤ 40 pages per run, re-fetch on lastmod change (or after 90-180 days for pages without one), never-seen pages first.
- **Sitemaps**: `<loc>`/`<lastmod>` may be wrapped in CDATA. A listed sitemap answering 404/410 is skipped and returned in the plan's `missingSitemaps` (visible in the Inngest `plan` step output) instead of failing the run; any other error still stops it.
- **Forum** (`forum.ts`): fetches through the hardened polite fetcher with `allowedHosts` = priority-forums.com only; reuses `planSite` with `FORUM_SITE` (the 7 topic sitemaps listed one by one, so the ~20 reply sitemaps never use the request budget), then its own page step that parses bbPress/disputo markup: posts by `<div id="post-N" class="… type-topic|type-reply …">`, the asker's replies by `topic-author`, text from `disputo-quote-wrapper` (or `bbp-reply-content`). Topics without an answer, and topics in "דרושים", are recorded in the cursor (so they are not re-fetched until their lastmod changes) but not stored. Only the first page of replies is read (bbPress shows 15 per page; long threads lose their tail).
- **YouTube** (`youtube.ts`): no crawling; one robots.txt request per run (allowedHosts `www.youtube.com`), then one upsert per listed video (unchanged ones are skipped by the content hash in `upsertKnowledge`).

Wiring: Inngest functions `site-sync-freetech`, `site-sync-progpitfalls`, `site-sync-priority-forums-blog` (Tuesday, hourly slots after the earlier sites), `priority-forums-sync` (Wednesday 04:00 UTC, event `sources/priority-forums.sync`), `priority-youtube-sync` (1st of the month, event `sources/priority-youtube.sync`). Locally: `pnpm seed:knowledge --only-web --sources=freetech,progpitfalls,priority-forums-blog,priority-forums,priority-youtube` (`--max-pages=N` raises the per-run cap).

## Size and load-time estimate (Voyage free tier, ~20 s per document)

| Source | Documents | Embedding time at 3 RPM | Runs at the default cap |
|---|---|---|---|
| Priority Forums Q&A | ~4,000-4,500 | **~23-25 hours** | ~160 weekly runs at 40 topics; locally `--max-pages=200` (≈15 min of fetching per run, 4 s apart) |
| progpitfalls | ~144 | ~50 min | 4 |
| freetech | ~25-28 | ~9 min | 1 |
| Priority Forums tutorials | ~6 | ~2 min | 1 |
| YouTube | 30 | ~10 min | 1 |
| **Total** | **~4,200-4,700** | **about a day of embedding**, dominated by the forum | |

## Open points

- If Priority Forums ever drops below 7 topic sitemaps, the missing one is skipped and shows up in `missingSitemaps`; when it grows past 7,000 topics, add `topic-sitemap8.xml` to `FORUM_SITE.sitemaps`.
- Documents are now stored first and embedded later (`knowledge-embed-pending`), so the forum's ~4,000 topics are keyword-searchable as soon as they are fetched; embedding still takes about a day on the free tier.
- The forum is 2008-2026 content: older answers may describe the Windows client or old versions. Items keep their dates (`published_at`), and versions mentioned in the text become `priority_versions`.
- Forum topics whose asker confirmed the fix could later be promoted in ranking, as with Telegram threads.
- YouTube descriptions exist only for 3 videos; the others are title + link. Asaf can paste descriptions/chapters into `YOUTUBE_VIDEOS` (chapters in "0:00 Title" lines are picked up automatically).
- `parseSitePage` now calls `withImageMarkers` before `htmlToText` (one line in `websites.ts`); if `htmlToText` changes, keep that order.

## Priority Ninja (priority.ninja): kept, small

Checked 2026-12-17 with the User-Agent `PrioritySupportAgent/0.1 (+personal support knowledge base)`: 6 requests, ≥ 4 s apart (robots.txt, sitemap.xml, Terms of Use, both cheat sheets, the API toolbox).

- **What it is**: "Priority Ninja — Tools, Cheat Sheets & API Utilities for Priority Developers", run by an independent Priority developer, not affiliated with Priority Software. English and Hebrew.
- **robots.txt**: `User-agent: *` / `Allow: /`, and it points at `sitemap.xml`.
- **Terms of Use** (updated 04/05/2026): written for the desktop agent and the site's services (internal-use licence; no resale or reverse engineering of the *Service*; the developer owns the IP). No clause about crawling, scraping or AI use; the Privacy and Disclaimer pages have none either. As with the other community sources, the text is kept only in the private knowledge base with a link back to the page, never republished.
- **Sitemap**: 16 URLs, no `lastmod`: home, cheat sheet, API toolbox, download, about, privacy, terms, disclaimer, each in English and under `/he/`.
- **Content**: the **developer cheat sheet** (EN + HE) is real reference material: `SQL.*` system values (`SQL.DATE8`, `SQL.ENV`, `SQL.TMPFILE`, `SQL.GROUP`...), variables (`:RETVAL`, `:SCRLINE`, `:PAR1-3`, `:FORM_INTERFACE`, `:SQL.NET`, print/send variables), string functions, file/execute commands (`COPYFILE`, `MOVEFILE`, `LINK`/`UNLINK`), form trigger names, procedure step types, cursor / file-size / file-date snippets, naming rules for custom tables and columns, and best practices ("never update tables directly; use a form interface or LINK"). Useful when a customer's custom code or an interface misbehaves. The **API toolbox** is an interactive tester for generic utility endpoints on `api.priority.ninja` (hashes, PDF merge, ping, QR codes, GUIDs) with no Priority knowledge; **download** is the desktop agent; the rest is about/legal.
- **Decision**: keep, as `websites.ts` site `priority-ninja`, trust tier `community`, doc_type `dev_doc`. Sitemap-driven with path excludes (home, `/he`, `ninja-api-toolbox`, `download`, `about`, `privacy`, `terms-of-use`, `disclaimer`, plus `login`/`account`/`pricing`/`api` in case they appear), so a reference page the author adds later is picked up without a config change. Content comes from `pn-container pn-docs` (header nav and footer left out). The Hebrew pages carry the site-wide generic og:title, which `titleSuffix` clears so the h1 ("דף עזר למפתחי Priority") becomes the title. 10 pages per run, 4 s apart, re-fetched every 60 days (no lastmod).
- **Size**: **2 documents** today (EN + HE cheat sheet), under a minute of embedding. Inngest `site-sync-priority-ninja` (Tuesday slot after the other sites); locally `pnpm seed:knowledge --only-web --sources=priority-ninja`.

## Telegram and other leads not taken

- Telegram public search found no Priority groups besides **@PrioritySoftware** (already covered in `2026-12-17-community-sources.md`).
- **Priority.dev / @pr1oritychat** is an unrelated product (not Priority ERP), so it is not used.
- A generic "ERP" group that is invite-only was **not joined**: public data only, no join requests.
