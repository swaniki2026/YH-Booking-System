-- Performance indexes for common filters and joins
create index if not exists bookings_stage_created_idx on bookings (stage, created_at desc);
create index if not exists bookings_state_idx on bookings (state);
create index if not exists bookings_customer_mobile_idx on bookings (customer_mobile);
create index if not exists documents_booking_category_idx on documents (booking_id, category, is_current);
create index if not exists receipts_booking_status_idx on receipts (booking_id, status);
create index if not exists notifications_user_created_idx on notifications (user_id, created_at desc);
create index if not exists stage_events_booking_idx on stage_events (booking_id, created_at);
create index if not exists quotes_mobile_idx on quotes (mobile);
create index if not exists audit_log_created_idx on audit_log (created_at desc);
