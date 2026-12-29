-- Profile, company profile and demo enrichment

alter table profiles
  add column if not exists email text,
  add column if not exists photo_path text,
  add column if not exists designation text,
  add column if not exists date_of_joining date;

alter table app_settings
  add column if not exists logo_path text,
  add column if not exists pan text,
  add column if not exists tan text,
  add column if not exists city text,
  add column if not exists state text,
  add column if not exists pincode text,
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists website text,
  add column if not exists gst_number text,
  add column if not exists rto_office text,
  add column if not exists rto_code text,
  add column if not exists rto_address text,
  add column if not exists bank_name text,
  add column if not exists bank_account text,
  add column if not exists bank_ifsc text,
  add column if not exists bank_branch text,
  add column if not exists upi_id text,
  add column if not exists finance_details jsonb not null default '[]'::jsonb,
  add column if not exists locations jsonb not null default '[]'::jsonb,
  add column if not exists quotation_terms text;

update app_settings set
  company_name = 'Yash Honda',
  gst_number = '27AABCY1234M1Z5',
  gstin = '27AABCY1234M1Z5',
  pan = 'AABCY1234M',
  tan = 'PNEY01234A',
  address = 'Plot 12, Main Road, Hadapsar',
  city = 'Pune',
  state = 'Maharashtra',
  pincode = '411028',
  phone = '020 2688 1200',
  email = 'admin@yashhonda.example',
  website = 'https://yashhonda.example',
  rto_office = 'RTO Pune',
  rto_code = 'MH12',
  rto_address = 'RTO Office, Pune, Maharashtra',
  bank_name = 'HDFC Bank',
  bank_account = '50100234567890',
  bank_ifsc = 'HDFC0000123',
  bank_branch = 'Hadapsar, Pune',
  upi_id = 'yashhonda@hdfcbank',
  finance_details = '[{"name":"HDFC Bank","type":"Bank","contact":"9800000001"},{"name":"Bajaj Finance","type":"NBFC","contact":"9800000002"}]'::jsonb,
  locations = '[{"name":"Hadapsar RedWing","type":"Sales"},{"name":"Service RedWing","type":"Service"},{"name":"Service BigWing","type":"Service"},{"name":"Izeil office","type":"Office"},{"name":"BigWing Sales","type":"Sales"},{"name":"Phursungi","type":"Sales"},{"name":"Wadki ESD Godown","type":"Godown"}]'::jsonb,
  quotation_terms = 'Prices are indicative and subject to change. Delivery subject to RTO registration and finance approval.'
where id = 1;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('avatars','avatars',false,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('company','company',false,5242880,array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do nothing;

drop policy if exists "authenticated read avatars" on storage.objects;
create policy "authenticated read avatars" on storage.objects for select to authenticated using (bucket_id in ('avatars','company'));
drop policy if exists "authenticated upload avatars" on storage.objects;
create policy "authenticated upload avatars" on storage.objects for insert to authenticated with check (bucket_id in ('avatars','company'));
drop policy if exists "authenticated replace avatars" on storage.objects;
create policy "authenticated replace avatars" on storage.objects for update to authenticated using (bucket_id in ('avatars','company'));
