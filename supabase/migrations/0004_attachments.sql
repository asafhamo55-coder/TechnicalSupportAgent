-- 0004_attachments: screenshots attached to a case.
-- Files live in a PRIVATE Storage bucket; nothing is ever public. Object names are
--   <owner uid>/<case id>/<attachment id>.<ext>
-- so storage RLS can pin every object to its owner (first folder) and to one of the owner's cases
-- (second folder). The app shows images through short-lived signed URLs; the Claude connector reads
-- them with the service role. Additive only.

-- ---------------------------------------------------------------------------
-- case_attachments: extra metadata (table and its owner RLS policy exist since 0001)
-- ---------------------------------------------------------------------------
alter table public.case_attachments
  add column if not exists filename text,
  add column if not exists size_bytes integer check (size_bytes is null or size_bytes >= 0),
  add column if not exists width integer check (width is null or width > 0),
  add column if not exists height integer check (height is null or height > 0);

create unique index if not exists case_attachments_storage_path_idx on public.case_attachments (storage_path);

-- RLS was enabled with the owner policy in 0001; repeat the enable defensively (idempotent).
alter table public.case_attachments enable row level security;

-- ---------------------------------------------------------------------------
-- Storage bucket: private, images only, 5 MB per file
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'case-attachments',
  'case-attachments',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Storage RLS: the signed-in owner reads and writes only <their uid>/<their case>/...
-- (storage.objects already has RLS enabled by Supabase.) No anon policy exists, so the
-- anon role can never list or read these objects.
-- ---------------------------------------------------------------------------
create policy case_attachments_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'case-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy case_attachments_objects_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'case-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.cases c
      where c.id::text = (storage.foldername(name))[2]
        and c.owner_id = (select auth.uid())
    )
  );

create policy case_attachments_objects_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'case-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'case-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy case_attachments_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'case-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
