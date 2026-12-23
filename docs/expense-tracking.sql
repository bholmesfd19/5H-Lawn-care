-- 5H Lawn Care: expense tracking
-- Run once in Supabase SQL Editor before using the Expenses page.

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default (auth.jwt() ->> 'sub'),
  expense_date date not null default current_date,
  category text not null,
  description text not null,
  vendor text,
  amount numeric(10,2) not null check (amount > 0),
  payment_method text not null default 'Cash',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.expenses enable row level security;

drop policy if exists "Owners can view their expenses" on public.expenses;
create policy "Owners can view their expenses" on public.expenses
for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can insert their expenses" on public.expenses;
create policy "Owners can insert their expenses" on public.expenses
for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can update their expenses" on public.expenses;
create policy "Owners can update their expenses" on public.expenses
for update to authenticated using (owner_id = (auth.jwt() ->> 'sub'))
with check (owner_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Owners can delete their expenses" on public.expenses;
create policy "Owners can delete their expenses" on public.expenses
for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));

grant select, insert, update, delete on public.expenses to authenticated;
