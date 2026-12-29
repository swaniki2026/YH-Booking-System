-- Yash Honda Booking System V2 — Clean Supabase Schema & Storage
-- Run this in Supabase SQL Editor if v2_bookings / v2_model_master do not exist yet.

create table if not exists public.v2_bookings (
  id bigint generated always as identity primary key,
  booking_no text not null unique,
  customer_name text not null,
  phone text not null,
  branch text not null default 'Wakad Main',
  model text not null,
  chassis_no text not null,
  accounts_ok boolean not null default false,
  tax_paid boolean not null default false,
  rto_number text,
  rto_date text,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_v2_bookings_phone on public.v2_bookings (phone);
create index if not exists idx_v2_bookings_branch_created on public.v2_bookings (branch, created_at desc);
create index if not exists idx_v2_bookings_accounts_ok on public.v2_bookings (accounts_ok) where accounts_ok = false;

create table if not exists public.v2_model_master (
  code text primary key,
  name text not null,
  active boolean not null default true,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.v2_branches (
  code text primary key,
  name text not null,
  active boolean not null default true,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.v2_bookings enable row level security;
alter table public.v2_model_master enable row level security;
alter table public.v2_branches enable row level security;

drop policy if exists "v2_bookings_authenticated_all" on public.v2_bookings;
create policy "v2_bookings_authenticated_all" on public.v2_bookings
  for all to authenticated using (true) with check (true);

drop policy if exists "v2_model_master_authenticated_all" on public.v2_model_master;
create policy "v2_model_master_authenticated_all" on public.v2_model_master
  for all to authenticated using (true) with check (true);

drop policy if exists "v2_branches_authenticated_all" on public.v2_branches;
create policy "v2_branches_authenticated_all" on public.v2_branches
  for all to authenticated using (true) with check (true);

insert into storage.buckets (id, name, public, file_size_limit)
values ('v2-documents', 'v2-documents', false, 307200)
on conflict (id) do nothing;
