-- Phase 3 — PDI confirmation, HSRP receipt, Ready for Delivery

alter table bookings
  add column if not exists pdi_accessories_confirmed boolean not null default false,
  add column if not exists pdi_ready_at timestamptz,
  add column if not exists pdi_by uuid references profiles(id),
  add column if not exists pdi_remarks text,
  add column if not exists hsrp_received boolean not null default false,
  add column if not exists hsrp_received_at timestamptz,
  add column if not exists hsrp_by uuid references profiles(id),
  add column if not exists hsrp_front_path text,
  add column if not exists hsrp_back_path text,
  add column if not exists hsrp_comments text,
  add column if not exists ready_at timestamptz;
