-- Swap Stage 3 (Accounts) and Stage 4 (Invoice) in workflow_stages and existing bookings

update bookings
set stage = case
  when stage = 3 then 4
  when stage = 4 then 3
  else stage
end
where stage in (3, 4);

update phase_comments
set activity = case
  when activity = 3 then 4
  when activity = 4 then 3
  else activity
end
where activity in (3, 4);

update workflow_stages
set label = 'Accounts',
    short_label = 'ACCOUNTS',
    owner_group = 'Accounts',
    sla_hours = 24
where n = 3;

update workflow_stages
set label = 'Invoice',
    short_label = 'INVOICE',
    owner_group = 'Invoice Dept',
    sla_hours = 48
where n = 4;
