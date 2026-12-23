-- 5H Lawn Care: saved daily route stop order
-- Run once in Supabase SQL Editor before using Route Planning.

create table if not exists public.route_stops (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default (auth.jwt() ->> 'sub'),
  route_date date not null,
  job_id uuid not null references public.jobs(id) on delete cascade,
  stop_order integer not null check (stop_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, route_date, job_id)
);

create index if not exists route_stops_owner_date_idx
  on public.route_stops(owner_id, route_date, stop_order);

alter table public.route_stops enable row level security;

drop policy if exists "Owners can view their route stops" on public.route_stops;
create policy "Owners can view their route stops" on public.route_stops
  for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can insert their route stops" on public.route_stops;
create policy "Owners can insert their route stops" on public.route_stops
  for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can update their route stops" on public.route_stops;
create policy "Owners can update their route stops" on public.route_stops
  for update to authenticated using (owner_id = (auth.jwt() ->> 'sub'))
  with check (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can delete their route stops" on public.route_stops;
create policy "Owners can delete their route stops" on public.route_stops
  for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

grant select, insert, update, delete on public.route_stops to authenticated;
