-- Row-specific comments on the booking cockpit
alter table phase_comments add column if not exists row_key text;
