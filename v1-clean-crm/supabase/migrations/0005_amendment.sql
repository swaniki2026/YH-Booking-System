-- Phase 3 amendment — align with client's documented process

-- Quotes / leads (created inside this tool only)
create table if not exists quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique,
  mobile text not null,
  customer_name text not null,
  model text,
  colour text,
  components jsonb not null default '{}'::jsonb,
  total_paise int not null default 0,
  status text not null default 'open' check (status in ('open','reactivated','converted','sold','expired')),
  created_by uuid references profiles(id),
  converted_booking_id uuid references bookings(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table quotes enable row level security;
create policy "authenticated read quotes" on quotes for select to authenticated using (true);

-- Expanded customer / booking fields
alter table bookings
  add column if not exists customer_surname text,
  add column if not exists father_name text,
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists pincode text,
  add column if not exists age int,
  add column if not exists finance_mode text not null default 'cash' check (finance_mode in ('cash','finance')),
  add column if not exists hp_charge_paise int not null default 0,
  add column if not exists optional_accessories jsonb not null default '[]'::jsonb,
  add column if not exists rsa_paise int not null default 0,
  add column if not exists extended_warranty_paise int not null default 0,
  add column if not exists delivery_committed_date date,
  add column if not exists chassis_last4 text,
  add column if not exists manager_approved_at timestamptz,
  add column if not exists manager_approved_by uuid references profiles(id),
  add column if not exists invoice_ok_rto_at timestamptz,
  add column if not exists invoice_ok_rto_by uuid references profiles(id),
  add column if not exists invoice_ok_pdi_at timestamptz,
  add column if not exists invoice_ok_pdi_by uuid references profiles(id),
  add column if not exists technician_name text,
  add column if not exists accessories_issued_at timestamptz,
  add column if not exists accessories_issued_by uuid references profiles(id),
  add column if not exists rto_done_doc_path text,
  add column if not exists hsrp_ordered_at timestamptz,
  add column if not exists hsrp_ordered_by uuid references profiles(id),
  add column if not exists hsrp_order_number text,
  add column if not exists delivered_at timestamptz,
  add column if not exists delivered_by uuid references profiles(id);

-- Per-document compression rules with 200/250 KB switch
create table if not exists document_rules (
  category text primary key,
  size_limit_kb int not null default 200 check (size_limit_kb in (200,250)),
  allowed_formats text not null default 'PDF, JPG, PNG',
  compress boolean not null default true,
  mandatory boolean not null default false
);
alter table document_rules enable row level security;
create policy "authenticated read document rules" on document_rules for select to authenticated using (true);
insert into document_rules (category,size_limit_kb,allowed_formats,compress,mandatory) values
 ('Aadhaar / identity proof',200,'PDF, JPG, PNG',true,true),
 ('Address proof',200,'PDF, JPG, PNG',true,true),
 ('Other registration documents',250,'PDF, JPG, PNG',true,false),
 ('Receipt scan',200,'PDF, JPG, PNG',true,false),
 ('Sales invoice',250,'PDF',true,true),
 ('Insurance',250,'PDF',true,true),
 ('Form 21',250,'PDF',true,true),
 ('Accessories invoice',250,'PDF',true,true),
 ('Passing Over',250,'PDF',true,true),
 ('RTO done document',250,'PDF',true,true),
 ('Tax payment evidence',250,'PDF, JPG, PNG',true,true),
 ('Tax receipt',250,'PDF, JPG, PNG',true,true),
 ('HSRP front photo',200,'JPG, PNG',true,false),
 ('HSRP back photo',200,'JPG, PNG',true,false)
on conflict (category) do nothing;

-- Customer consent to identity-document storage (client to obtain sign-off from end customer)
create table if not exists consents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  clause_version text not null default 'v1',
  accepted boolean not null default false,
  accepted_at timestamptz,
  accepted_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
alter table consents enable row level security;
create policy "authenticated read consents" on consents for select to authenticated using (true);

create or replace function next_quote_number()
returns text language plpgsql security definer set search_path = public as $$
declare
  v int;
begin
  update booking_counters set next_value = next_value + 1 where year = 9000 returning next_value into v;
  if v is null then
    insert into booking_counters (year,next_value) values (9000,1) on conflict (year) do update set next_value = booking_counters.next_value + 1 returning next_value into v;
  end if;
  return 'QT-' || to_char(now(),'YYMM') || '-' || lpad(v::text,4,'0');
end;
$$;

-- New role groups
insert into group_permissions (group_name,permission) values
 ('Sales Manager / GM','booking.view'),('Sales Manager / GM','manager.approve'),
 ('Invoice Dept','booking.view'),('Invoice Dept','data_entry.upload'),('Invoice Dept','invoice.ok'),
 ('Billing','booking.view'),('Billing','tax_receipt.upload'),
 ('Store Keeper','booking.view'),('Store Keeper','pdi.confirm'),
 ('RTO','booking.view'),('RTO','rto.record'),('RTO','hsrp.receive')
on conflict do nothing;

-- Client's 11-stage process
delete from workflow_stages;
insert into workflow_stages (n,label,short_label,owner_group,sla_hours,return_allowed) values
 (1,'Booking','Booking','Sales',24,true),
 (2,'Manager approval','Manager','Sales Manager / GM',24,true),
 (3,'Accounts approval','Accounts','Accounts',24,true),
 (4,'Invoice & Insurance','Invoice','Invoice Dept',48,true),
 (5,'PDI & Accessory issue','PDI','Store Keeper',24,false),
 (6,'RTO passing','RTO','RTO',48,true),
 (7,'RTO tax payment','Tax','Accounts',24,true),
 (8,'Tax receipt','Tax receipt','Billing',24,true),
 (9,'HSRP order & receipt','HSRP','RTO',48,false),
 (10,'Ready for Delivery','Ready','System',0,false),
 (11,'Delivered','Delivered','Sales',0,false)
on conflict (n) do nothing;
