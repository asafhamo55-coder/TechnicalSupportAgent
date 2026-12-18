-- 0003_keyword_terms: a keyword search that works for whole Hebrew/English tickets.
-- Additive: match_chunks_keyword (0002) is unchanged; the app falls back to it while this migration
-- is not applied (src/lib/knowledge/search.ts).
--
-- 1. kb_extra_terms(text): extra index forms of each word, mirrored in src/lib/knowledge/terms.ts
--    (extraTerms / joinHebrewAbbreviations): Hebrew words without their one-letter prefixes
--    (ו ב ל ה ש מ כ, up to three, at least three letters left), דו"ח written as דוח, and the English
--    singular of a plain "-s" plural. The query sends the same forms, so "בחשבוניות" meets "חשבוניות".
-- 2. knowledge_chunks.tsv_terms and knowledge_items.title_tsv: the words plus those forms.
-- 3. match_chunks_terms(terms, term_groups, term_weights, n): each term is a word or a phrase; terms in
--    the same group are one concept (a word, its forms and synonyms) and a chunk scores the concept once,
--    by its best member: weight x idf, where idf = ln(1 + (N - df + 0.5) / (df + 0.5)) over chunks.
--    A title match adds half. Rare, telling words (an error message, a form name) now outweigh words
--    every article contains, which ts_rank_cd over an OR of the whole ticket could not do.
--    The score is returned divided by the largest possible idf, so the app can drop weak matches with a
--    floor that does not depend on the size of the knowledge base (src/lib/knowledge/fuse.ts).
--
-- Changing kb_extra_terms later requires recomputing the stored columns (e.g. update ... set text = text).

create or replace function public.kb_extra_terms(t text)
returns text
language sql
immutable
parallel safe
as $$
  with raw as (
    -- Lower-case, without niqqud.
    select lower(regexp_replace(coalesce(t, ''), '[\u0591-\u05c7]', '', 'g')) as s
  ),
  src as (
    -- Hebrew abbreviations joined: דו"ח -> דוח (a quote before the last letter only, so the quote in
    -- ו"עיצוב" stays a quotation mark), צ'ק -> צק.
    select regexp_replace(
             regexp_replace(raw.s, '([א-ת])["״]([א-ת])(?![א-ת])', '\1\2', 'g'),
             '([א-ת])[''׳]([א-ת])', '\1\2', 'g') as s
    from raw
  ),
  abbreviations as (
    select regexp_replace(m[1], '["״''׳]', '', 'g') as v
    from raw, regexp_matches(raw.s, '([א-ת]+["״][א-ת](?![א-ת])|[א-ת]+[''׳][א-ת]+)', 'g') as m
  ),
  words as (
    select w from src, regexp_split_to_table(src.s, '[^a-z0-9א-ת]+') as w where w <> ''
  ),
  forms as (
    select substr(w, k + 1) as v
    from words, generate_series(1, 3) as k
    where w ~ '^[א-ת]+$' and length(w) - k >= 3 and substr(w, 1, k) ~ '^[ובלהשמכ]+$'
    union all
    select left(w, -1) from words where w ~ '^[a-z]{4,}s$' and w !~ '(ss|us|is)$'
  )
  select coalesce(string_agg(v, ' '), '')
  from (select v from abbreviations union all select v from forms) x;
$$;

alter table public.knowledge_chunks
  add column if not exists tsv_terms tsvector
  generated always as (to_tsvector('simple', text) || to_tsvector('simple', public.kb_extra_terms(text))) stored;
create index if not exists knowledge_chunks_tsv_terms_idx on public.knowledge_chunks using gin (tsv_terms);

alter table public.knowledge_items
  add column if not exists title_tsv tsvector
  generated always as (to_tsvector('simple', title) || to_tsvector('simple', public.kb_extra_terms(title))) stored;
create index if not exists knowledge_items_title_tsv_idx on public.knowledge_items using gin (title_tsv);

create or replace function public.match_chunks_terms(
  terms text[],
  term_groups int[] default null,
  term_weights real[] default null,
  n int default 40
)
returns table (
  chunk_id uuid, item_id uuid, trust_tier text, priority_versions text[], updated_at timestamptz, rank int,
  score float8
)
language sql
stable
set search_path = public, extensions
as $$
  with q as (
    select coalesce(t.grp, t.ord::int) as grp,
           coalesce(t.w, 1)::float8 as w,
           phraseto_tsquery('simple', t.term) as tsq
    from unnest(terms, term_groups, term_weights) with ordinality as t(term, grp, w, ord)
    where t.term is not null
  ),
  total as (select greatest(count(*), 1)::float8 as n from public.knowledge_chunks),
  weighted as (
    select q.grp, q.tsq, q.w * ln(1 + (total.n - d.df + 0.5) / (d.df + 0.5)) as s
    from q, total,
         lateral (select count(*)::float8 as df from public.knowledge_chunks c where c.tsv_terms @@ q.tsq) d
    where numnode(q.tsq) > 0
  ),
  matches as (
    select c.id, c.item_id, x.grp, x.s as in_text, 0::float8 as in_title
    from weighted x join public.knowledge_chunks c on c.tsv_terms @@ x.tsq
    union all
    select c.id, c.item_id, x.grp, 0, x.s
    from weighted x
    join public.knowledge_items i on i.title_tsv @@ x.tsq
    join public.knowledge_chunks c on c.item_id = i.id
  ),
  scored as (
    select id, item_id, sum(g) as score
    from (
      select id, item_id, grp, max(in_text) + 0.5 * max(in_title) as g
      from matches
      group by id, item_id, grp
    ) per_group
    group by id, item_id
    order by score desc, id
    limit n
  )
  select s.id, s.item_id, i.trust_tier, i.priority_versions, coalesce(i.updated_at, i.published_at),
         (row_number() over (order by s.score desc, s.id))::int,
         -- In units of the largest possible idf (a term found in no other chunk), so the app's relevance
         -- floor means the same on a small and a large knowledge base.
         s.score / ln(1 + (total.n + 0.5) / 0.5)
  from scored s
  join public.knowledge_items i on i.id = s.item_id
  cross join total
  order by s.score desc, s.id;
$$;

grant execute on function public.kb_extra_terms(text) to authenticated, service_role;
grant execute on function public.match_chunks_terms(text[], int[], real[], int) to authenticated, service_role;
