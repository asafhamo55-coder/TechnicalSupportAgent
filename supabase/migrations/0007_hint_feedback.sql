-- 0007_hint_feedback: "This hint is wrong" reports from the live (rules) panel on the new-ticket screen.
-- Each row keeps the ticket text AFTER scrubbing (names, emails, phones, customer and call numbers
-- replaced by placeholders), a snapshot of what the panel showed, and what the technician said was wrong.
-- `scripts/export-hint-feedback.ts` turns rows into eval tickets for review. Additive only.

create table if not exists public.hint_feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  ticket_text text not null check (char_length(ticket_text) <= 20000),
  -- { area, secondary, confidence, confident, reproduce[], checks[], questions[], related[] }
  panel jsonb not null default '{}'::jsonb,
  -- subset of: wrong_area, unrelated_steps, wrong_questions, unrelated_knowledge, other
  reasons text[] not null default '{}'
    check (reasons <@ array['wrong_area', 'unrelated_steps', 'wrong_questions', 'unrelated_knowledge', 'other']::text[]),
  correct_area text,
  note text check (note is null or char_length(note) <= 2000)
);

create index if not exists hint_feedback_owner_created_idx on public.hint_feedback (owner_id, created_at desc);

alter table public.hint_feedback enable row level security;

create policy hint_feedback_owner on public.hint_feedback
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
