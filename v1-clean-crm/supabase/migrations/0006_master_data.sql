-- Phase 3 amendment — proposed master catalogue and model-level prefill
-- Client to review/replace values with final approved catalogue.

-- Allow the client's 11-stage process (baseline schema only allowed 1-9)
alter table bookings drop constraint if exists bookings_stage_check;
alter table bookings add constraint bookings_stage_check check (stage between 1 and 11);

create table if not exists optional_accessory_master (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  default_price_paise int not null default 0,
  active boolean not null default true
);
alter table optional_accessory_master enable row level security;
create policy "authenticated read accessory master" on optional_accessory_master for select to authenticated using (true);

create table if not exists model_component_defaults (
  model text primary key,
  ex_showroom_paise int not null default 0,
  insurance_paise int not null default 0,
  std_accessories_paise int not null default 0,
  rsa_paise int not null default 0,
  extended_warranty_paise int not null default 0,
  helmets_paise int not null default 0
);
alter table model_component_defaults enable row level security;
create policy "authenticated read model defaults" on model_component_defaults for select to authenticated using (true);

insert into vehicle_models (name,model_group) values
 ('Activa 6G','Scooter'),('Activa 5G','Scooter'),('Dio','Scooter'),('Grazia','Scooter'),
 ('Honda Shine','Commuter'),('CB Unicorn 160','Commuter'),('Hornet 2.0','Naked'),('CB350','Cruiser')
on conflict (name) do update set active=true;

insert into colours (name) values
 ('Pearl White'),('Metallic Grey'),('Gloss Red'),('Matte Black'),('Radiant Red'),('Nutan Brown'),('Silver'),('Blue')
on conflict (name) do update set active=true;

insert into financiers (name) values
 ('HDFC Bank'),('Bajaj Finance'),('IDFC First Bank'),('ICICI Bank'),('Axis Bank'),('Kotak Mahindra'),('Mahindra Finance'),('TVS Credit')
on conflict (name) do update set active=true;

insert into accessories (name) values
 ('Helmet'),('Seat cover'),('Foot rest'),('Crash guard'),('Mud flap'),('Handle grip'),('Bike cover'),('Mobile holder'),('Alarm system')
on conflict (name) do update set active=true;

insert into optional_accessory_master (name,default_price_paise) values
 ('Helmet',89900),('Seat cover',49900),('Foot rest',59900),('Crash guard',129900),
 ('Mud flap',29900),('Handle grip',19900),('Bike cover',69900),('Mobile holder',34900),('Alarm system',149900)
on conflict (name) do update set default_price_paise=excluded.default_price_paise, active=true;

insert into model_component_defaults (model,ex_showroom_paise,insurance_paise,std_accessories_paise,rsa_paise,extended_warranty_paise,helmets_paise) values
 ('Activa 6G',7600000,350000,1200000,19900,29900,89900),
 ('Activa 5G',7000000,330000,1100000,19900,29900,89900),
 ('Dio',6800000,320000,1050000,19900,29900,89900),
 ('Grazia',8400000,380000,1300000,19900,29900,89900),
 ('Honda Shine',8500000,390000,1250000,19900,29900,89900),
 ('CB Unicorn 160',9000000,410000,1300000,19900,29900,89900),
 ('Hornet 2.0',13000000,520000,1500000,19900,29900,89900),
 ('CB350',19000000,680000,1800000,19900,29900,89900)
on conflict (model) do update set
 ex_showroom_paise=excluded.ex_showroom_paise, insurance_paise=excluded.insurance_paise,
 std_accessories_paise=excluded.std_accessories_paise, rsa_paise=excluded.rsa_paise,
 extended_warranty_paise=excluded.extended_warranty_paise, helmets_paise=excluded.helmets_paise;
