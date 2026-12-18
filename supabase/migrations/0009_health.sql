-- 0009_health: heartbeats for the Account page's "Setup & health" section. Additive only.
-- One row per (owner, kind), overwritten on each beat:
--   kind 'connector' — the claude.ai connector called a tool (detail = tool name only; never arguments or ticket text).
--                      Written at most once a minute per server instance.
--   kind 'keepalive' — the daily /api/keepalive cron succeeded (detail is null).
-- Written by the server with the service-role key (owner_id = OWNER_USER_ID); read by the signed-in owner (RLS).
create table if not exists public.health_heartbeats (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('connector', 'keepalive')),
  last_at timestamptz not null default now(),
  detail text check (detail is null or char_length(detail) <= 64),
  primary key (owner_id, kind)
);

alter table public.health_heartbeats enable row level security;

drop policy if exists health_heartbeats_owner on public.health_heartbeats;
create policy health_heartbeats_owner on public.health_heartbeats
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
