-- Add full chassis_number column to bookings and mandatory Chassis pencil print document rule
alter table public.bookings add column if not exists chassis_number text;

insert into document_rules (category, size_limit_kb, allowed_formats, compress, mandatory)
values ('Chassis pencil print', 200, 'PDF, JPG, PNG', true, true)
on conflict (category) do nothing;
