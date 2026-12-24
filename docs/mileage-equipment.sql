create table if not exists public.equipment (
 id uuid primary key default gen_random_uuid(),
 owner_id text not null default (auth.jwt() ->> 'sub'),
 name text not null,
 category text not null default 'Other',
 make_model text,
 current_hours numeric(10,1),
 current_mileage numeric(10,1),
 serial_number text,
 purchase_date date,
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.equipment add column if not exists current_mileage numeric(10,1);
alter table public.equipment add column if not exists year integer;
create table if not exists public.maintenance_records (
 id uuid primary key default gen_random_uuid(),
 owner_id text not null default (auth.jwt() ->> 'sub'),
 equipment_id uuid not null references public.equipment(id) on delete cascade,
 service_date date not null default current_date,
 service_type text not null default 'Other',
 description text not null,
 hours_at_service numeric(10,1),
 cost numeric(10,2),
 next_due_date date,
 next_due_hours numeric(10,1),
 vendor text,
 notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.mileage_logs (
 id uuid primary key default gen_random_uuid(),
 owner_id text not null default (auth.jwt() ->> 'sub'),
 vehicle_name text not null,
 trip_date date not null default current_date,
 start_odometer numeric(10,1) not null,
 end_odometer numeric(10,1) not null,
 miles numeric(10,1) not null check (miles >= 0),
 purpose text not null,
 from_location text,
 to_location text,
 notes text,
 created_at timestamptz not null default now(),
 constraint mileage_odometer_order check (end_odometer >= start_odometer)
);
alter table public.equipment enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.mileage_logs enable row level security;
drop policy if exists "Owners can view their equipment" on public.equipment;
create policy "Owners can view their equipment" on public.equipment for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can insert their equipment" on public.equipment;
create policy "Owners can insert their equipment" on public.equipment for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update their equipment" on public.equipment;
create policy "Owners can update their equipment" on public.equipment for update to authenticated using (owner_id = (auth.jwt() ->> 'sub')) with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete their equipment" on public.equipment;
create policy "Owners can delete their equipment" on public.equipment for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can view their maintenance" on public.maintenance_records;
create policy "Owners can view their maintenance" on public.maintenance_records for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can insert their maintenance" on public.maintenance_records;
create policy "Owners can insert their maintenance" on public.maintenance_records for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update their maintenance" on public.maintenance_records;
create policy "Owners can update their maintenance" on public.maintenance_records for update to authenticated using (owner_id = (auth.jwt() ->> 'sub')) with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete their maintenance" on public.maintenance_records;
create policy "Owners can delete their maintenance" on public.maintenance_records for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can view their mileage" on public.mileage_logs;
create policy "Owners can view their mileage" on public.mileage_logs for select to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can insert their mileage" on public.mileage_logs;
create policy "Owners can insert their mileage" on public.mileage_logs for insert to authenticated with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can update their mileage" on public.mileage_logs;
create policy "Owners can update their mileage" on public.mileage_logs for update to authenticated using (owner_id = (auth.jwt() ->> 'sub')) with check (owner_id = (auth.jwt() ->> 'sub'));
drop policy if exists "Owners can delete their mileage" on public.mileage_logs;
create policy "Owners can delete their mileage" on public.mileage_logs for delete to authenticated using (owner_id = (auth.jwt() ->> 'sub'));
grant select,insert,update,delete on public.equipment,public.maintenance_records,public.mileage_logs to authenticated;
