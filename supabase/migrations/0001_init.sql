-- 0001_init: core schema for Priority Support Agent.
-- Single user, but RLS is on for every table: owner_id = auth.uid().
-- Background jobs use the service role (bypasses RLS) and set owner_id from env OWNER_USER_ID.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Cases
-- ---------------------------------------------------------------------------
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  title text,
  body text not null,
  label text,
  priority_version text,
  deployment text check (deployment in ('cloud', 'onprem', 'unknown')),
  interface text check (interface in ('web', 'windows', 'unknown')),
  category text,
  status text not null default 'open' check (status in ('open', 'diagnosing', 'resolved', 'unresolved')),
  locale text not null,
  closed_at timestamptz
);
create index cases_owner_created_idx on public.cases (owner_id, created_at desc);

create table public.case_attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  case_id uuid not null references public.cases (id) on delete cascade,
  storage_path text not null,
  mime text
);
create index case_attachments_case_idx on public.case_attachments (case_id);

create table public.case_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  case_id uuid not null references public.cases (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  locale text
);
create index case_messages_case_idx on public.case_messages (case_id, created_at);

create table public.diagnoses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  case_id uuid not null references public.cases (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  result jsonb,
  error text,
  model text,
  retrieved_ids uuid[] not null default '{}'
);
create index diagnoses_case_idx on public.diagnoses (case_id, created_at desc);

create table public.step_feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  case_id uuid not null references public.cases (id) on delete cascade,
  diagnosis_id uuid not null references public.diagnoses (id) on delete cascade,
  cause_index int not null,
  step_index int not null,
  outcome text not null check (outcome in ('tried', 'worked', 'failed'))
);
create index step_feedback_case_idx on public.step_feedback (case_id);
create index step_feedback_diagnosis_idx on public.step_feedback (diagnosis_id);

-- ---------------------------------------------------------------------------
-- Sources
-- ---------------------------------------------------------------------------
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  key text not null unique,
  name text not null,
  trust_tier text check (trust_tier in ('verified', 'official', 'vendor', 'community')),
  enabled bool not null default true,
  cursor jsonb
);

create table public.source_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  source_key text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  added int not null default 0,
  updated int not null default 0,
  error text
);
create index source_runs_source_idx on public.source_runs (source_key, started_at desc);

-- ---------------------------------------------------------------------------
-- Knowledge
-- ---------------------------------------------------------------------------
create table public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  source_key text not null,
  external_id text not null,
  source_url text,
  title text not null,
  language text not null check (language in ('he', 'en')),
  doc_type text not null check (doc_type in (
    'faq', 'sop', 'release_note', 'dev_doc', 'community',
    'verified_fix', 'user_saved', 'vendor_doc', 'playbook'
  )),
  trust_tier text not null check (trust_tier in ('verified', 'official', 'vendor', 'community')),
  priority_versions text[] not null default '{}',
  interface text,
  category text,
  published_at timestamptz,
  updated_at timestamptz,
  content_hash text,
  body text not null,
  case_id uuid references public.cases (id) on delete set null,
  unique (source_key, external_id)
);
create index knowledge_items_case_idx on public.knowledge_items (case_id) where case_id is not null;

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  item_id uuid not null references public.knowledge_items (id) on delete cascade,
  ord int not null,
  text text not null,
  embedding extensions.vector(1024),
  tsv tsvector generated always as (to_tsvector('simple', text)) stored
);
create index knowledge_chunks_item_idx on public.knowledge_chunks (item_id, ord);
create index knowledge_chunks_embedding_idx on public.knowledge_chunks
  using hnsw (embedding extensions.vector_cosine_ops);
create index knowledge_chunks_tsv_idx on public.knowledge_chunks using gin (tsv);

-- ---------------------------------------------------------------------------
-- Row level security: the owner sees and writes only their own rows.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'cases', 'case_attachments', 'case_messages', 'diagnoses', 'step_feedback',
    'sources', 'source_runs', 'knowledge_items', 'knowledge_chunks'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using (owner_id = (select auth.uid())) '
      'with check (owner_id = (select auth.uid()))',
      t || '_owner', t
    );
  end loop;
end
$$;
