-- 0002_search: the two halves of hybrid search. The app fuses them with RRF (src/lib/knowledge/fuse.ts).
-- Both return 1-based ranks. SECURITY INVOKER (default): RLS applies to signed-in callers;
-- the service role (background jobs) sees all rows.

-- Nearest chunks by cosine distance. The inner ORDER BY ... LIMIT lets the HNSW index serve it.
create or replace function public.match_chunks_vector(q extensions.vector(1024), n int)
returns table (chunk_id uuid, item_id uuid, trust_tier text, priority_versions text[], rank int)
language sql
stable
set search_path = public, extensions
as $$
  with nearest as (
    select c.id, c.item_id, c.embedding <=> q as dist
    from public.knowledge_chunks c
    where c.embedding is not null
    order by c.embedding <=> q
    limit n
  )
  select nn.id, nn.item_id, i.trust_tier, i.priority_versions,
         (row_number() over (order by nn.dist, nn.id))::int
  from nearest nn
  join public.knowledge_items i on i.id = nn.item_id
  order by nn.dist, nn.id;
$$;

-- Full-text match on the 'simple' config, so error codes like 80040e14 or ORA-28000 match exactly.
-- websearch_to_tsquery ANDs the terms; they are rewritten to OR so a long ticket text still
-- matches an article that contains only the error code. ts_rank_cd then favours chunks that
-- match more terms, closer together. Quoted phrases ("a b" -> a <-> b) keep their meaning;
-- a -negated term becomes "OR NOT x", so negation is effectively ignored (acceptable here).
create or replace function public.match_chunks_keyword(q text, n int)
returns table (chunk_id uuid, item_id uuid, trust_tier text, priority_versions text[], rank int)
language sql
stable
set search_path = public, extensions
as $$
  with qry as (
    select replace(websearch_to_tsquery('simple', q)::text, ' & ', ' | ')::tsquery as tsq
  ),
  hits as (
    select c.id, c.item_id, ts_rank_cd(c.tsv, qry.tsq) as score
    from public.knowledge_chunks c, qry
    where c.tsv @@ qry.tsq
    order by score desc, c.id
    limit n
  )
  select h.id, h.item_id, i.trust_tier, i.priority_versions,
         (row_number() over (order by h.score desc, h.id))::int
  from hits h
  join public.knowledge_items i on i.id = h.item_id
  order by h.score desc, h.id;
$$;

grant execute on function public.match_chunks_vector(extensions.vector, int) to authenticated, service_role;
grant execute on function public.match_chunks_keyword(text, int) to authenticated, service_role;
