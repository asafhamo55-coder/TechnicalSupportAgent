-- 0010_claude_opened: when a case was last opened in claude.ai ("Open in Claude"). Additive only.
-- The case page compares it with the connector heartbeat (0009, kind 'connector'): opened a while ago, no
-- diagnosis, and Claude never called the connector since means the connector is not added or not switched on.
-- A plain column on public.cases, so the existing owner-only RLS on cases covers it. Null = never opened
-- (and for every case created before this migration). Written by the signed-in owner's server action.
alter table public.cases add column if not exists opened_in_claude_at timestamptz;
