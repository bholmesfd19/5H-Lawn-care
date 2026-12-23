-- 5H Lawn Care: estimates and quote line items
-- Run once in Supabase SQL Editor before using Estimates & Quotes.

create table if not exists public.estimates (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default (auth.jwt() ->> 'sub'),
  estimate_number integer not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  property_id uuid references public.properties(id) on delete set null,
  estimate_date date not null default current_date,
  valid_until date,
  status text not null default 'draft' check (status in ('draft','sent','approved','declined','converted')),
  notes text,
  total numeric(10,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, estimate_number)
);

create table if not exists public.estimate_items (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default (auth.jwt() ->> 'sub'),
  estimate_id uuid not null references public.estimates(id) on delete cascade,
  description text not null,
  quantity numeric(10,2) not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  line_total numeric(10,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

alter table public.estimates enable row level security;
alter table public.estimate_items enable row level security;

drop policy if exists "Owners can view their estimates" on public.estimates;
create policy "Owners can view their estimates" on public.estimates for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can insert their estimates" on public.estimates;
create policy "Owners can insert their estimates" on public.estimates for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update their estimates" on public.estimates;
create policy "Owners can update their estimates" on public.estimates for update to authenticated using (owner_id = (auth.jwt() ->> 'sub')) with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete their estimates" on public.estimates;
create policy "Owners can delete their estimates" on public.estimates for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can view their estimate items" on public.estimate_items;
create policy "Owners can view their estimate items" on public.estimate_items for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can insert their estimate items" on public.estimate_items;
create policy "Owners can insert their estimate items" on public.estimate_items for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update their estimate items" on public.estimate_items;
create policy "Owners can update their estimate items" on public.estimate_items for update to authenticated using (owner_id = (auth.jwt() ->> 'sub')) with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete their estimate items" on public.estimate_items;
create policy "Owners can delete their estimate items" on public.estimate_items for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

grant select, insert, update, delete on public.estimates, public.estimate_items to authenticated;
