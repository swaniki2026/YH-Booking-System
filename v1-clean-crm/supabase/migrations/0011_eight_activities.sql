-- Replace 11 workflow stages with 8 client activity views

alter table bookings drop constraint if exists bookings_stage_check;

update bookings set stage = case
  when stage in (1,2) then 1
  when stage = 3 then 2
  when stage = 4 then 3
  when stage in (7,8) then 4
  when stage = 6 then 5
  when stage = 5 then 6
  when stage = 9 then 7
  else 8
end;

alter table bookings add constraint bookings_stage_check check (stage between 1 and 8);

create table if not exists phase_comments (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings(id) on delete cascade,
  activity int not null,
  author uuid references profiles(id),
  text text not null,
  created_at timestamptz not null default now()
);
alter table phase_comments enable row level security;
create policy "authenticated read phase comments" on phase_comments for select to authenticated using (true);

alter table documents
  add column if not exists approved boolean not null default false,
  add column if not exists approved_by uuid references profiles(id),
  add column if not exists approved_at timestamptz;

delete from workflow_stages;
insert into workflow_stages (n,label,short_label,owner_group,sla_hours,return_allowed) values
 (1,'Create','CREATE','Sales',24,true),
 (2,'Receipts','RECEIPTS','Accounts',24,true),
 (3,'Documents','DOCUMENTS','Invoice Dept',48,true),
 (4,'Accounts','ACCOUNTS','Accounts',24,true),
 (5,'RTO','RTO','RTO',48,true),
 (6,'PDI','PDI','Store Keeper',24,false),
 (7,'HSRP','HSRP','RTO',48,false),
 (8,'Delivery','DELIVERY','Sales',0,false)
on conflict (n) do nothing;
