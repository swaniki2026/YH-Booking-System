-- Yash Honda Booking & Delivery — Phase 1 foundation schema

create extension if not exists "pgcrypto";

-- Company / app settings
create table if not exists app_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default 'Yash Honda',
  gstin text,
  address text,
  brand_colour text not null default '#CC0000',
  booking_number_format text not null default 'YH-BK-YYMM-NNNN',
  contacts_masked boolean not null default true,
  currency text not null default 'INR',
  time_zone text not null default 'Asia/Kolkata'
);
insert into app_settings (id) values (1) on conflict (id) do nothing;

-- Profiles (one row per auth user)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  mobile text not null unique,
  name text not null,
  role text not null default 'Sales Executive',
  groups text[] not null default '{}',
  branch_ids text[] not null default '{}',
  active boolean not null default true,
  must_change_password boolean not null default true,
  contact_override text not null default 'inherit' check (contact_override in ('inherit','mask','unmask')),
  created_at timestamptz not null default now()
);

create table if not exists group_permissions (
  group_name text not null,
  permission text not null,
  primary key (group_name, permission)
);

create table if not exists contact_overrides (
  scope_type text not null check (scope_type in ('group','profile')),
  scope_name text not null,
  value text not null check (value in ('mask','unmask')),
  primary key (scope_type, scope_name)
);

-- Numbering
create table if not exists booking_counters (
  year int primary key,
  next_value int not null default 0
);

create or replace function next_booking_sequence(p_year int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v int;
begin
  insert into booking_counters (year, next_value) values (p_year, 0)
  on conflict (year) do nothing;
  update booking_counters set next_value = next_value + 1 where year = p_year
  returning next_value into v;
  return v;
end;
$$;

-- Master data
create table if not exists branches (
  name text primary key,
  active boolean not null default true,
  supports_redwing boolean not null default true,
  supports_bigwing boolean not null default true
);

create table if not exists financiers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true
);

create table if not exists vehicle_models (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  model_group text,
  active boolean not null default true
);

create table if not exists colours (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true
);

create table if not exists accessories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true
);

-- Bookings
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  booking_number text not null unique,
  booking_date date not null default current_date,
  created_at timestamptz not null default now(),
  customer_name text not null,
  customer_mobile text not null,
  customer_email text,
  model text not null,
  colour text not null,
  branch text not null references branches(name),
  business_line text not null check (business_line in ('RedWing','BigWing')),
  sales_executive_id uuid references profiles(id),
  financier text,
  stage int not null default 1 check (stage between 1 and 9),
  status text not null default 'Awaiting Accounts',
  state text not null default 'draft' check (state in ('draft','submitted','cancelled')),
  totals jsonb not null default '{}'::jsonb,
  total_due_paise int not null default 0,
  verified_paise int not null default 0,
  outstanding_paise int not null default 0,
  submitted_at timestamptz
);

create table if not exists price_components (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  component_key text not null,
  label text not null,
  included boolean not null default true,
  amount_paise int not null default 0,
  unique (booking_id, component_key)
);

create table if not exists receipts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  reference text not null,
  received_on date not null,
  amount_paise int not null default 0,
  payment_mode text not null default 'Other' check (payment_mode in ('Cash','UPI','Bank transfer','Other')),
  mode_reference text,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  entered_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  category text not null,
  storage_path text not null,
  version int not null default 1,
  mime_type text not null,
  size_bytes int not null default 0,
  checksum text,
  compressed boolean not null default true,
  is_current boolean not null default true,
  remarks text,
  uploaded_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- Notifications + audit
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text not null,
  read boolean not null default false,
  related_booking_id uuid references bookings(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Workflow seed metadata (execution comes in Phase 2)
create table if not exists workflow_stages (
  n int primary key,
  label text not null,
  short_label text not null,
  owner_group text not null,
  required_checks jsonb not null default '[]'::jsonb,
  sla_hours int not null default 24,
  return_allowed boolean not null default false
);

create table if not exists sla_levels (
  id int primary key,
  label text not null,
  trigger_value int not null,
  trigger_unit text not null check (trigger_unit in ('percent','hours_after_breach')),
  notify_role text not null,
  message text not null
);

-- RLS: authenticated read; application writes through server actions using service role where required
alter table app_settings enable row level security;
alter table profiles enable row level security;
alter table branches enable row level security;
alter table financiers enable row level security;
alter table vehicle_models enable row level security;
alter table colours enable row level security;
alter table accessories enable row level security;
alter table bookings enable row level security;
alter table price_components enable row level security;
alter table receipts enable row level security;
alter table documents enable row level security;
alter table notifications enable row level security;
alter table audit_log enable row level security;
alter table workflow_stages enable row level security;
alter table sla_levels enable row level security;
alter table contact_overrides enable row level security;
alter table group_permissions enable row level security;

create policy "authenticated read settings" on app_settings for select to authenticated using (true);
create policy "authenticated read own profile" on profiles for select to authenticated using (id = auth.uid() or exists (select 1 from profiles p where p.id = auth.uid() and 'Admin' = any(p.groups)));
create policy "authenticated read masters" on branches for select to authenticated using (true);
create policy "authenticated read financiers" on financiers for select to authenticated using (true);
create policy "authenticated read models" on vehicle_models for select to authenticated using (true);
create policy "authenticated read colours" on colours for select to authenticated using (true);
create policy "authenticated read accessories" on accessories for select to authenticated using (true);
create policy "authenticated read bookings" on bookings for select to authenticated using (true);
create policy "authenticated read components" on price_components for select to authenticated using (true);
create policy "authenticated read receipts" on receipts for select to authenticated using (true);
create policy "authenticated read document metadata" on documents for select to authenticated using (true);
create policy "own notifications" on notifications for select to authenticated using (user_id = auth.uid());
create policy "authenticated read audit" on audit_log for select to authenticated using (true);
create policy "authenticated read workflow" on workflow_stages for select to authenticated using (true);
create policy "authenticated read sla" on sla_levels for select to authenticated using (true);

insert into workflow_stages (n,label,short_label,owner_group,sla_hours,return_allowed) values
 (1,'Booking','Booking','Sales / Back Office / Management',24,true),
 (2,'Accounts clearance','Accounts','Accounts',24,true),
 (3,'Data Entry','Data Entry','Data Entry',48,false),
 (4,'Fully paid','Paid','Accounts',24,false),
 (5,'RTO passing','RTO','Back Office',48,true),
 (6,'RTO tax payment','Tax','Accounts',24,true),
 (7,'Tax receipt','Tax receipt','Back Office',24,true),
 (8,'PDI & HSRP','PDI/HSRP','PDI / Back Office',48,false),
 (9,'Ready for Delivery','Ready','System',0,false)
on conflict (n) do nothing;

insert into sla_levels (id,label,trigger_value,trigger_unit,notify_role,message) values
 (1,'Reminder',75,'percent','Assigned owner','Stage nearing SLA'),
 (2,'Breach',100,'percent','Manager','Stage overdue'),
 (3,'Escalation',125,'percent','CEO / Admin','SLA escalated')
on conflict (id) do nothing;
