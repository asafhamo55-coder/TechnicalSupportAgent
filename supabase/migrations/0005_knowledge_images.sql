-- 0005_knowledge_images: screenshots taken from Priority's SOP PDFs, tied to the knowledge item
-- (section) they illustrate, in reading order, so a step can show "the screen should look like this".
--
-- Files: private Storage bucket `knowledge-images`, content-addressed paths `sop/<aa>/<sha256>.png`
-- (src/lib/sources/sop-images.ts). Only the service role writes (ingestion); the signed-in owner can
-- read a file only when one of their knowledge_images rows points at it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('knowledge-images', 'knowledge-images', false, 10485760, array['image/png'])
on conflict (id) do nothing;

create table public.knowledge_images (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  item_id uuid not null references public.knowledge_items (id) on delete cascade,
  storage_path text not null,
  -- PDF page the picture is on (1-based) and its position among the item's pictures (0-based).
  page int,
  ord int not null,
  -- The "Figure N: ..." line, or the instruction just above the picture.
  caption text,
  width int,
  height int,
  unique (item_id, ord)
);
create index knowledge_images_storage_path_idx on public.knowledge_images (storage_path);

alter table public.knowledge_images enable row level security;
create policy knowledge_images_owner on public.knowledge_images for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Reads only; no insert/update/delete policy, so only the service role can change the bucket.
create policy knowledge_images_read on storage.objects for select to authenticated
  using (
    bucket_id = 'knowledge-images'
    and exists (
      select 1 from public.knowledge_images ki
      where ki.storage_path = storage.objects.name
        and ki.owner_id = (select auth.uid())
    )
  );
