-- Phase 2 — workflow execution, gates and department actions

alter table bookings
  add column if not exists submitted_at timestamptz,
  add column if not exists accounts_cleared_at timestamptz,
  add column if not exists accounts_cleared_by uuid references profiles(id),
  add column if not exists edp_completed_at timestamptz,
  add column if not exists edp_completed_by uuid references profiles(id),
  add column if not exists fully_paid_at timestamptz,
  add column if not exists fully_paid_by uuid references profiles(id),
  add column if not exists rto_passing_number text,
  add column if not exists rto_passing_date date,
  add column if not exists rto_passing_doc_path text,
  add column if not exists rto_recorded_at timestamptz,
  add column if not exists rto_recorded_by uuid references profiles(id),
  add column if not exists tax_doc_number text,
  add column if not exists tax_paid_on date,
  add column if not exists tax_amount_paise int,
  add column if not exists tax_evidence_path text,
  add column if not exists tax_recorded_at timestamptz,
  add column if not exists tax_recorded_by uuid references profiles(id),
  add column if not exists tax_receipt_path text,
  add column if not exists tax_receipt_at timestamptz,
  add column if not exists tax_receipt_by uuid references profiles(id),
  add column if not exists stage_started_at timestamptz not null default now(),
  add column if not exists returned_reason text;

create table if not exists stage_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings(id) on delete cascade,
  from_stage int,
  to_stage int not null,
  action text not null,
  actor_id uuid references profiles(id),
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table stage_events enable row level security;
create policy "authenticated read stage events" on stage_events for select to authenticated using (true);

-- Notification helper (in-app only), usable from SECURITY DEFINER functions
create or replace function notify_user(p_user uuid, p_title text, p_body text, p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id,title,body,related_booking_id) values (p_user,p_title,p_body,p_booking);
end;
$$;

create or replace function notify_group(p_group text, p_title text, p_body text, p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id,title,body,related_booking_id)
  select id, p_title, p_body, p_booking from profiles where p_group = any(groups) and active;
end;
$$;

-- Private document storage
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('documents','documents',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "authenticated read documents" on storage.objects for select to authenticated using (bucket_id = 'documents');
create policy "authenticated upload documents" on storage.objects for insert to authenticated with check (bucket_id = 'documents');
create policy "authenticated replace documents" on storage.objects for update to authenticated using (bucket_id = 'documents');

