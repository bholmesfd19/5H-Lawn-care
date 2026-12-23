-- 5H Lawn Care: job completion records and photo storage
-- Run once in Supabase SQL Editor before using Job Records.

create table if not exists public.job_completion_records (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default (auth.jwt() ->> 'sub'),
  job_id uuid not null references public.jobs(id) on delete cascade,
  work_notes text,
  extra_services text,
  issues text,
  before_photo_url text,
  after_photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, job_id)
);

alter table public.job_completion_records enable row level security;

drop policy if exists "Owners can view job completion records" on public.job_completion_records;
create policy "Owners can view job completion records" on public.job_completion_records for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can insert job completion records" on public.job_completion_records;
create policy "Owners can insert job completion records" on public.job_completion_records for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update job completion records" on public.job_completion_records;
create policy "Owners can update job completion records" on public.job_completion_records for update to authenticated using (owner_id = (auth.jwt() ->> 'sub')) with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete job completion records" on public.job_completion_records;
create policy "Owners can delete job completion records" on public.job_completion_records for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

grant select, insert, update, delete on public.job_completion_records to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('job-completion-photos', 'job-completion-photos', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Owners can view job completion photos" on storage.objects;
create policy "Owners can view job completion photos" on storage.objects for select to authenticated using (bucket_id = 'job-completion-photos' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can upload job completion photos" on storage.objects;
create policy "Owners can upload job completion photos" on storage.objects for insert to authenticated with check (bucket_id = 'job-completion-photos' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update job completion photos" on storage.objects;
create policy "Owners can update job completion photos" on storage.objects for update to authenticated using (bucket_id = 'job-completion-photos' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')) with check (bucket_id = 'job-completion-photos' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete job completion photos" on storage.objects;
create policy "Owners can delete job completion photos" on storage.objects for delete to authenticated using (bucket_id = 'job-completion-photos' and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
