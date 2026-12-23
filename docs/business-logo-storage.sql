-- 5H Lawn Care business logo storage
-- Run this once in Supabase Dashboard > SQL Editor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-assets', 'business-assets', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Business owners can view their logo files" on storage.objects;
create policy "Business owners can view their logo files"
on storage.objects for select to authenticated
using (bucket_id = 'business-assets' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));

drop policy if exists "Business owners can upload their logo files" on storage.objects;
create policy "Business owners can upload their logo files"
on storage.objects for insert to authenticated
with check (bucket_id = 'business-assets' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));

drop policy if exists "Business owners can update their logo files" on storage.objects;
create policy "Business owners can update their logo files"
on storage.objects for update to authenticated
using (bucket_id = 'business-assets' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'))
with check (bucket_id = 'business-assets' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));

drop policy if exists "Business owners can delete their logo files" on storage.objects;
create policy "Business owners can delete their logo files"
on storage.objects for delete to authenticated
using (bucket_id = 'business-assets' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
