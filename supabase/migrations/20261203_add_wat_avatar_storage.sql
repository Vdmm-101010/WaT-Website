-- WaT public avatar bucket.
-- User profile images are readable by URL; writes remain restricted to each user's folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wat-avatars',
  'wat-avatars',
  true,
  2097152,
  array['image/png','image/jpeg','image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "WaT avatar owner can read own object" on storage.objects;
drop policy if exists "WaT avatar owner can upload" on storage.objects;
drop policy if exists "WaT avatar owner can update" on storage.objects;
drop policy if exists "WaT avatar owner can delete" on storage.objects;

create policy "WaT avatar owner can read own object"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'wat-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "WaT avatar owner can upload"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'wat-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "WaT avatar owner can update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'wat-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'wat-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "WaT avatar owner can delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'wat-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
