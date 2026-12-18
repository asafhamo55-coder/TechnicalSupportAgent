-- 0006_pending_embeddings: "store now, embed later".
-- upsertKnowledge stores chunks with embedding NULL (keyword-searchable at once); the backfill
-- (src/lib/knowledge/backfill.ts) finds them oldest first and adds vectors. This partial index keeps that
-- scan and the "pending" count cheap however large the embedded part grows. Additive only.
-- match_chunks_vector (0002) already skips NULL embeddings; nothing else changes.
create index if not exists knowledge_chunks_pending_idx
  on public.knowledge_chunks (created_at, id)
  where embedding is null;
