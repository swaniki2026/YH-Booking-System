-- 0013 — Production RLS hardening (defense in depth)
--
-- Why the app still uses a service-role admin client in server actions:
--   src/lib/supabase/admin.ts creates a client with SUPABASE_SERVICE_ROLE_KEY.
--   The service role has BYPASSRLS, so every write performed today by
--   src/app/actions/*.ts continues to work regardless of the policies below.
--   Those policies therefore do NOT change current app behaviour. They exist so
--   that if/when an action is switched to the cookie-based user client
--   (src/lib/supabase/server.ts), the database still enforces tenancy,
--   role checks and append-only semantics. This is the future migration path.
--
-- IMPORTANT NOTES FOR THE OPERATOR
--   * Run this as the database owner / postgres role. The SECURITY DEFINER
--     helpers below must be owned by a role that bypasses RLS on public.profiles;
--     otherwise they would recurse through the profiles SELECT policy.
--   * Do NOT enable FORCE ROW LEVEL SECURITY on public.profiles while these
--     helpers are used; that would reintroduce the recursion bug fixed in 0013.
--   * Nothing here revokes privileges from service_role. RLS policies and the
--     column-level revokes below apply only to anon / authenticated.
--   * All CREATE POLICY statements are preceded by DROP POLICY IF EXISTS so
--     this migration is safe to re-run.

-- ---------------------------------------------------------------------------
-- 1. Safe role helpers
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER + explicit search_path means these functions read
-- public.profiles as the function owner and therefore bypass profiles RLS.
-- The profiles policies call these helpers (never a subquery on profiles),
-- which is what prevents the infinite recursion seen in production earlier.
-- plpgsql is used deliberately: SQL-language functions can be inlined, while
-- SECURITY DEFINER plpgsql functions always execute with definer privileges.

create or replace function public.is_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Mirror the application's own admin check (assertAdmin in actions/admin.ts)
  -- while remaining compatible with the legacy 'Admin' group check from 0008.
  return exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.active
      and (p.role in ('Owner', 'Admin', 'CEO') or 'Admin' = any(p.groups))
  );
end;
$$;

create or replace function public.is_staff()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Every CRM login is an internal user. Require an active profile with at
  -- least one assigned group (or a privileged role) before granting access to
  -- operational data through a user-scoped client.
  return exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.active
      and (
        coalesce(array_length(p.groups, 1), 0) > 0
        or p.role in ('Owner', 'Admin', 'CEO')
      )
  );
end;
$$;

-- Do not let anon call the helpers; authenticated and service_role still can.
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.is_staff() to authenticated, service_role;

comment on function public.is_admin() is
  'Security-definer admin check (Owner/Admin/CEO role or Admin group). Used by RLS policies; does not recurse into profiles policies.';
comment on function public.is_staff() is
  'Security-definer active-CRM-user check based on profiles.groups. Used by RLS policies; does not recurse into profiles policies.';

-- ---------------------------------------------------------------------------
-- 2. Ensure RLS is enabled on every table we touch
-- ---------------------------------------------------------------------------
-- booking_counters was never covered by the earlier migrations; it is enabled
-- here and intentionally left with NO policies (see section 7).

alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.group_permissions enable row level security;
alter table public.contact_overrides enable row level security;
alter table public.booking_counters enable row level security;
alter table public.bookings enable row level security;
alter table public.quotes enable row level security;
alter table public.price_components enable row level security;
alter table public.receipts enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;
alter table public.workflow_stages enable row level security;
alter table public.sla_levels enable row level security;
alter table public.stage_events enable row level security;
alter table public.phase_comments enable row level security;
alter table public.consents enable row level security;
alter table public.branches enable row level security;
alter table public.financiers enable row level security;
alter table public.vehicle_models enable row level security;
alter table public.colours enable row level security;
alter table public.accessories enable row level security;
alter table public.optional_accessory_master enable row level security;
alter table public.model_component_defaults enable row level security;
alter table public.document_rules enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Remove legacy SELECT-only / broad policies from migrations 0001-0011
-- ---------------------------------------------------------------------------
drop policy if exists "authenticated read settings" on public.app_settings;
drop policy if exists "authenticated read own profile" on public.profiles;
drop policy if exists "authenticated read masters" on public.branches;
drop policy if exists "authenticated read financiers" on public.financiers;
drop policy if exists "authenticated read models" on public.vehicle_models;
drop policy if exists "authenticated read colours" on public.colours;
drop policy if exists "authenticated read accessories" on public.accessories;
drop policy if exists "authenticated read bookings" on public.bookings;
drop policy if exists "authenticated read components" on public.price_components;
drop policy if exists "authenticated read receipts" on public.receipts;
drop policy if exists "authenticated read document metadata" on public.documents;
drop policy if exists "own notifications" on public.notifications;
drop policy if exists "authenticated read audit" on public.audit_log;
drop policy if exists "authenticated read workflow" on public.workflow_stages;
drop policy if exists "authenticated read sla" on public.sla_levels;
drop policy if exists "authenticated read stage events" on public.stage_events;
drop policy if exists "authenticated read quotes" on public.quotes;
drop policy if exists "authenticated read document rules" on public.document_rules;
drop policy if exists "authenticated read consents" on public.consents;
drop policy if exists "authenticated read accessory master" on public.optional_accessory_master;
drop policy if exists "authenticated read model defaults" on public.model_component_defaults;
drop policy if exists "authenticated read phase comments" on public.phase_comments;

-- ---------------------------------------------------------------------------
-- 4. profiles — self-service read/update, admins read and update everything
-- ---------------------------------------------------------------------------
drop policy if exists "rls13_profiles_select" on public.profiles;
create policy "rls13_profiles_select" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "rls13_profiles_update" on public.profiles;
create policy "rls13_profiles_update" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- No INSERT / DELETE policy for authenticated: CRM users are provisioned by an
-- admin through the service-role server actions (createUser in admin-extra.ts).

-- Column-level backstop for the self-update policy. RLS cannot express "all
-- columns except these", so revoke the escalation-sensitive columns from the
-- authenticated role. The service role keeps full column privileges, so all
-- current admin actions (which use createAdminClient) are unaffected.
-- Note: with a future user-scoped client, admins would need a SECURITY DEFINER
-- RPC (or the service role) to change these specific columns.
revoke update (groups, role, active, contact_override, mobile) on public.profiles from authenticated;

-- ---------------------------------------------------------------------------
-- 5. Master / configuration tables — read by all staff, written by admins only
-- ---------------------------------------------------------------------------
-- app_settings
drop policy if exists "rls13_app_settings_select" on public.app_settings;
create policy "rls13_app_settings_select" on public.app_settings
  for select to authenticated using (true);
drop policy if exists "rls13_app_settings_insert" on public.app_settings;
create policy "rls13_app_settings_insert" on public.app_settings
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_app_settings_update" on public.app_settings;
create policy "rls13_app_settings_update" on public.app_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_app_settings_delete" on public.app_settings;
create policy "rls13_app_settings_delete" on public.app_settings
  for delete to authenticated using (public.is_admin());

-- branches
drop policy if exists "rls13_branches_select" on public.branches;
create policy "rls13_branches_select" on public.branches
  for select to authenticated using (true);
drop policy if exists "rls13_branches_insert" on public.branches;
create policy "rls13_branches_insert" on public.branches
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_branches_update" on public.branches;
create policy "rls13_branches_update" on public.branches
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_branches_delete" on public.branches;
create policy "rls13_branches_delete" on public.branches
  for delete to authenticated using (public.is_admin());

-- workflow_stages
drop policy if exists "rls13_workflow_stages_select" on public.workflow_stages;
create policy "rls13_workflow_stages_select" on public.workflow_stages
  for select to authenticated using (true);
drop policy if exists "rls13_workflow_stages_insert" on public.workflow_stages;
create policy "rls13_workflow_stages_insert" on public.workflow_stages
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_workflow_stages_update" on public.workflow_stages;
create policy "rls13_workflow_stages_update" on public.workflow_stages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_workflow_stages_delete" on public.workflow_stages;
create policy "rls13_workflow_stages_delete" on public.workflow_stages
  for delete to authenticated using (public.is_admin());

-- sla_levels
drop policy if exists "rls13_sla_levels_select" on public.sla_levels;
create policy "rls13_sla_levels_select" on public.sla_levels
  for select to authenticated using (true);
drop policy if exists "rls13_sla_levels_insert" on public.sla_levels;
create policy "rls13_sla_levels_insert" on public.sla_levels
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_sla_levels_update" on public.sla_levels;
create policy "rls13_sla_levels_update" on public.sla_levels
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_sla_levels_delete" on public.sla_levels;
create policy "rls13_sla_levels_delete" on public.sla_levels
  for delete to authenticated using (public.is_admin());

-- group_permissions
drop policy if exists "rls13_group_permissions_select" on public.group_permissions;
create policy "rls13_group_permissions_select" on public.group_permissions
  for select to authenticated using (true);
drop policy if exists "rls13_group_permissions_insert" on public.group_permissions;
create policy "rls13_group_permissions_insert" on public.group_permissions
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_group_permissions_update" on public.group_permissions;
create policy "rls13_group_permissions_update" on public.group_permissions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_group_permissions_delete" on public.group_permissions;
create policy "rls13_group_permissions_delete" on public.group_permissions
  for delete to authenticated using (public.is_admin());

-- document_rules
drop policy if exists "rls13_document_rules_select" on public.document_rules;
create policy "rls13_document_rules_select" on public.document_rules
  for select to authenticated using (true);
drop policy if exists "rls13_document_rules_insert" on public.document_rules;
create policy "rls13_document_rules_insert" on public.document_rules
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_document_rules_update" on public.document_rules;
create policy "rls13_document_rules_update" on public.document_rules
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_document_rules_delete" on public.document_rules;
create policy "rls13_document_rules_delete" on public.document_rules
  for delete to authenticated using (public.is_admin());

-- financiers
drop policy if exists "rls13_financiers_select" on public.financiers;
create policy "rls13_financiers_select" on public.financiers
  for select to authenticated using (true);
drop policy if exists "rls13_financiers_insert" on public.financiers;
create policy "rls13_financiers_insert" on public.financiers
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_financiers_update" on public.financiers;
create policy "rls13_financiers_update" on public.financiers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_financiers_delete" on public.financiers;
create policy "rls13_financiers_delete" on public.financiers
  for delete to authenticated using (public.is_admin());

-- vehicle_models
drop policy if exists "rls13_vehicle_models_select" on public.vehicle_models;
create policy "rls13_vehicle_models_select" on public.vehicle_models
  for select to authenticated using (true);
drop policy if exists "rls13_vehicle_models_insert" on public.vehicle_models;
create policy "rls13_vehicle_models_insert" on public.vehicle_models
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_vehicle_models_update" on public.vehicle_models;
create policy "rls13_vehicle_models_update" on public.vehicle_models
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_vehicle_models_delete" on public.vehicle_models;
create policy "rls13_vehicle_models_delete" on public.vehicle_models
  for delete to authenticated using (public.is_admin());

-- colours
drop policy if exists "rls13_colours_select" on public.colours;
create policy "rls13_colours_select" on public.colours
  for select to authenticated using (true);
drop policy if exists "rls13_colours_insert" on public.colours;
create policy "rls13_colours_insert" on public.colours
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_colours_update" on public.colours;
create policy "rls13_colours_update" on public.colours
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_colours_delete" on public.colours;
create policy "rls13_colours_delete" on public.colours
  for delete to authenticated using (public.is_admin());

-- accessories
drop policy if exists "rls13_accessories_select" on public.accessories;
create policy "rls13_accessories_select" on public.accessories
  for select to authenticated using (true);
drop policy if exists "rls13_accessories_insert" on public.accessories;
create policy "rls13_accessories_insert" on public.accessories
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_accessories_update" on public.accessories;
create policy "rls13_accessories_update" on public.accessories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_accessories_delete" on public.accessories;
create policy "rls13_accessories_delete" on public.accessories
  for delete to authenticated using (public.is_admin());

-- optional_accessory_master
drop policy if exists "rls13_optional_accessory_master_select" on public.optional_accessory_master;
create policy "rls13_optional_accessory_master_select" on public.optional_accessory_master
  for select to authenticated using (true);
drop policy if exists "rls13_optional_accessory_master_insert" on public.optional_accessory_master;
create policy "rls13_optional_accessory_master_insert" on public.optional_accessory_master
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_optional_accessory_master_update" on public.optional_accessory_master;
create policy "rls13_optional_accessory_master_update" on public.optional_accessory_master
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_optional_accessory_master_delete" on public.optional_accessory_master;
create policy "rls13_optional_accessory_master_delete" on public.optional_accessory_master
  for delete to authenticated using (public.is_admin());

-- model_component_defaults (master data used by booking-number/price prefill)
drop policy if exists "rls13_model_component_defaults_select" on public.model_component_defaults;
create policy "rls13_model_component_defaults_select" on public.model_component_defaults
  for select to authenticated using (true);
drop policy if exists "rls13_model_component_defaults_insert" on public.model_component_defaults;
create policy "rls13_model_component_defaults_insert" on public.model_component_defaults
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_model_component_defaults_update" on public.model_component_defaults;
create policy "rls13_model_component_defaults_update" on public.model_component_defaults
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_model_component_defaults_delete" on public.model_component_defaults;
create policy "rls13_model_component_defaults_delete" on public.model_component_defaults
  for delete to authenticated using (public.is_admin());

-- contact_overrides (masking configuration — admin-only writes)
drop policy if exists "rls13_contact_overrides_select" on public.contact_overrides;
create policy "rls13_contact_overrides_select" on public.contact_overrides
  for select to authenticated using (true);
drop policy if exists "rls13_contact_overrides_insert" on public.contact_overrides;
create policy "rls13_contact_overrides_insert" on public.contact_overrides
  for insert to authenticated with check (public.is_admin());
drop policy if exists "rls13_contact_overrides_update" on public.contact_overrides;
create policy "rls13_contact_overrides_update" on public.contact_overrides
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_contact_overrides_delete" on public.contact_overrides;
create policy "rls13_contact_overrides_delete" on public.contact_overrides
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 6. Operational tables — staff read/write, with author/owner constraints
-- ---------------------------------------------------------------------------

-- bookings
drop policy if exists "rls13_bookings_select" on public.bookings;
create policy "rls13_bookings_select" on public.bookings
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_bookings_insert" on public.bookings;
create policy "rls13_bookings_insert" on public.bookings
  for insert to authenticated with check (public.is_staff());
drop policy if exists "rls13_bookings_update" on public.bookings;
create policy "rls13_bookings_update" on public.bookings
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "rls13_bookings_delete" on public.bookings;
create policy "rls13_bookings_delete" on public.bookings
  for delete to authenticated using (public.is_admin());

-- price_components
drop policy if exists "rls13_priceComponents_select" on public.price_components;
create policy "rls13_priceComponents_select" on public.price_components
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_priceComponents_insert" on public.price_components;
create policy "rls13_priceComponents_insert" on public.price_components
  for insert to authenticated with check (public.is_staff());
drop policy if exists "rls13_priceComponents_update" on public.price_components;
create policy "rls13_priceComponents_update" on public.price_components
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "rls13_priceComponents_delete" on public.price_components;
create policy "rls13_priceComponents_delete" on public.price_components
  for delete to authenticated using (public.is_admin());

-- receipts — entered_by must be the caller (or null for legacy/back-office rows)
drop policy if exists "rls13_receipts_select" on public.receipts;
create policy "rls13_receipts_select" on public.receipts
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_receipts_insert" on public.receipts;
create policy "rls13_receipts_insert" on public.receipts
  for insert to authenticated
  with check (
    public.is_staff()
    and (entered_by is null or entered_by = auth.uid() or public.is_admin())
  );
drop policy if exists "rls13_receipts_update" on public.receipts;
create policy "rls13_receipts_update" on public.receipts
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "rls13_receipts_delete" on public.receipts;
create policy "rls13_receipts_delete" on public.receipts
  for delete to authenticated using (public.is_admin());

-- documents — uploaded_by must be the caller (or null for legacy rows)
drop policy if exists "rls13_documents_select" on public.documents;
create policy "rls13_documents_select" on public.documents
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_documents_insert" on public.documents;
create policy "rls13_documents_insert" on public.documents
  for insert to authenticated
  with check (
    public.is_staff()
    and (uploaded_by is null or uploaded_by = auth.uid() or public.is_admin())
  );
drop policy if exists "rls13_documents_update" on public.documents;
create policy "rls13_documents_update" on public.documents
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "rls13_documents_delete" on public.documents;
create policy "rls13_documents_delete" on public.documents
  for delete to authenticated using (public.is_admin());

-- phase_comments — authors own their comments; admins may edit any
drop policy if exists "rls13_phase_comments_select" on public.phase_comments;
create policy "rls13_phase_comments_select" on public.phase_comments
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_phase_comments_insert" on public.phase_comments;
create policy "rls13_phase_comments_insert" on public.phase_comments
  for insert to authenticated
  with check (
    public.is_staff()
    and (author is null or author = auth.uid() or public.is_admin())
  );
drop policy if exists "rls13_phase_comments_update" on public.phase_comments;
create policy "rls13_phase_comments_update" on public.phase_comments
  for update to authenticated
  using (author = auth.uid() or public.is_admin())
  with check (author = auth.uid() or public.is_admin());
drop policy if exists "rls13_phase_comments_delete" on public.phase_comments;
create policy "rls13_phase_comments_delete" on public.phase_comments
  for delete to authenticated using (public.is_admin());

-- stage_events — append-only trail; writes carry the actor id
drop policy if exists "rls13_stage_events_select" on public.stage_events;
create policy "rls13_stage_events_select" on public.stage_events
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_stage_events_insert" on public.stage_events;
create policy "rls13_stage_events_insert" on public.stage_events
  for insert to authenticated
  with check (
    public.is_staff()
    and (actor_id is null or actor_id = auth.uid() or public.is_admin())
  );
drop policy if exists "rls13_stage_events_update" on public.stage_events;
create policy "rls13_stage_events_update" on public.stage_events
  for update to authenticated
  using (actor_id = auth.uid() or public.is_admin())
  with check (actor_id = auth.uid() or public.is_admin());
drop policy if exists "rls13_stage_events_delete" on public.stage_events;
create policy "rls13_stage_events_delete" on public.stage_events
  for delete to authenticated using (public.is_admin());

-- quotes
drop policy if exists "rls13_quotes_select" on public.quotes;
create policy "rls13_quotes_select" on public.quotes
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_quotes_insert" on public.quotes;
create policy "rls13_quotes_insert" on public.quotes
  for insert to authenticated
  with check (
    public.is_staff()
    and (created_by is null or created_by = auth.uid() or public.is_admin())
  );
drop policy if exists "rls13_quotes_update" on public.quotes;
create policy "rls13_quotes_update" on public.quotes
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "rls13_quotes_delete" on public.quotes;
create policy "rls13_quotes_delete" on public.quotes
  for delete to authenticated using (public.is_admin());

-- consents — sensitive: only admins may modify an existing record
drop policy if exists "rls13_consents_select" on public.consents;
create policy "rls13_consents_select" on public.consents
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_consents_insert" on public.consents;
create policy "rls13_consents_insert" on public.consents
  for insert to authenticated
  with check (
    public.is_staff()
    and (accepted_by is null or accepted_by = auth.uid() or public.is_admin())
  );
drop policy if exists "rls13_consents_update" on public.consents;
create policy "rls13_consents_update" on public.consents
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_consents_delete" on public.consents;
create policy "rls13_consents_delete" on public.consents
  for delete to authenticated using (public.is_admin());

-- notifications — strictly self-service (admins may also broadcast/read)
drop policy if exists "rls13_notifications_select" on public.notifications;
create policy "rls13_notifications_select" on public.notifications
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "rls13_notifications_insert" on public.notifications;
create policy "rls13_notifications_insert" on public.notifications
  for insert to authenticated
  with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "rls13_notifications_update" on public.notifications;
create policy "rls13_notifications_update" on public.notifications
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "rls13_notifications_delete" on public.notifications;
create policy "rls13_notifications_delete" on public.notifications
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- audit_log — append-only for staff; only admins may update/delete.
-- notify_group()/notify_user() style SECURITY DEFINER helpers and the service
-- role are unaffected by these policies.
drop policy if exists "rls13_audit_log_select" on public.audit_log;
create policy "rls13_audit_log_select" on public.audit_log
  for select to authenticated using (public.is_staff());
drop policy if exists "rls13_audit_log_insert" on public.audit_log;
create policy "rls13_audit_log_insert" on public.audit_log
  for insert to authenticated
  with check (actor_id is null or actor_id = auth.uid() or public.is_admin());
drop policy if exists "rls13_audit_log_update" on public.audit_log;
create policy "rls13_audit_log_update" on public.audit_log
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "rls13_audit_log_delete" on public.audit_log;
create policy "rls13_audit_log_delete" on public.audit_log
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 7. booking_counters — NO client access at all
-- ---------------------------------------------------------------------------
-- RLS is enabled above and no policies are created here on purpose. The only
-- supported access is through the SECURITY DEFINER RPCs next_booking_sequence()
-- and next_quote_number() (see 0001 and 0005), used by src/lib/booking-number.ts.
-- Revoke the table privileges granted by 0003 as an extra backstop; service_role
-- and the RPC owners are untouched.
revoke all on public.booking_counters from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Storage — private buckets only, authenticated access, no public policies
-- ---------------------------------------------------------------------------
update storage.buckets
set public = false
where id in ('documents', 'avatars', 'company') and public is distinct from false;

-- Drop legacy storage policies from 0002 and 0009 (names differ from ours).
drop policy if exists "authenticated read documents" on storage.objects;
drop policy if exists "authenticated upload documents" on storage.objects;
drop policy if exists "authenticated replace documents" on storage.objects;
drop policy if exists "authenticated read avatars" on storage.objects;
drop policy if exists "authenticated upload avatars" on storage.objects;
drop policy if exists "authenticated replace avatars" on storage.objects;

-- Remove any anon / PUBLIC policy on storage.objects so no object in any bucket
-- can be reached without an authenticated session (including signed public URLs
-- created outside the application).
do $$
declare pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and ('public' = any(roles) or 'anon' = any(roles))
  loop
    execute format('drop policy if exists %I on storage.objects', pol.policyname);
  end loop;
end $$;

drop policy if exists "rls13_storage_select" on storage.objects;
create policy "rls13_storage_select" on storage.objects
  for select to authenticated
  using (bucket_id in ('documents', 'avatars', 'company') or public.is_admin());

drop policy if exists "rls13_storage_insert" on storage.objects;
create policy "rls13_storage_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('documents', 'avatars', 'company') or public.is_admin());

-- WITH CHECK on UPDATE as well prevents moving an object into an unrestricted
-- bucket as part of an update.
drop policy if exists "rls13_storage_update" on storage.objects;
create policy "rls13_storage_update" on storage.objects
  for update to authenticated
  using (bucket_id in ('documents', 'avatars', 'company') or public.is_admin())
  with check (bucket_id in ('documents', 'avatars', 'company') or public.is_admin());

drop policy if exists "rls13_storage_delete" on storage.objects;
create policy "rls13_storage_delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('documents', 'avatars', 'company') or public.is_admin());

-- ---------------------------------------------------------------------------
-- End of 0013
-- ---------------------------------------------------------------------------
