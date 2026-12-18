-- 0008: app_errors, a minimal error log (additive; nothing else changes).
--
-- One row per uncaught error: a short reference (shown to the user on the error screen), the scrubbed
-- message, the route pattern and where it happened. Deliberately NO stack, request body, headers,
-- query string or ticket text: see src/lib/errors/scrub.ts.
--
-- Written by the server (instrumentation.ts, service role with owner_id = OWNER_USER_ID) and by the
-- signed-in user's client-error report action (RLS, owner_id defaults to auth.uid()).

create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ref text not null check (char_length(ref) between 4 and 64),
  message text not null check (char_length(message) <= 300),
  route text check (char_length(route) <= 200),
  source text not null check (source in ('server', 'client')),
  created_at timestamptz not null default now()
);

create index if not exists app_errors_owner_created_idx on public.app_errors (owner_id, created_at desc);
create index if not exists app_errors_ref_idx on public.app_errors (ref);

-- Owner-only, same shape as every other table (0001).
alter table public.app_errors enable row level security;

drop policy if exists app_errors_owner on public.app_errors;
create policy app_errors_owner on public.app_errors for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Keep the log small: anything older than 90 days can be deleted by hand or a later job.
comment on table public.app_errors is 'Scrubbed error log (ref, message, route). No PII, no ticket text. Safe to prune after 90 days.';
