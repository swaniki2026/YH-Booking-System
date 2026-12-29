-- Add Booking form document rule for Stage 1
insert into document_rules (category, size_limit_kb, allowed_formats, compress, mandatory)
values ('Booking form', 200, 'PDF, JPG, PNG', true, true)
on conflict (category) do nothing;
