"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateCache } from "@/lib/server-cache";
import { invalidateMasterCache } from "@/lib/master-data";
import { GROUPS } from "@/lib/types";
import { assertAdmin, recordAudit } from "./admin";

function text(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim();
}

function checked(value: FormDataEntryValue | null): boolean {
  return value === "on" || value === "true" || value === "1";
}

function number(value: FormDataEntryValue | null, fallback: number): number {
  const parsed = Number(text(value).replace(/[₹,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function refresh(...paths: string[]) {
  invalidateMasterCache();
  for (const path of paths) revalidatePath(path);
}

type StoredSetting = { value: unknown };

async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("audit_log")
    .select("metadata")
    .eq("entity_type", "app_setting")
    .eq("entity_id", key)
    .order("created_at", { ascending: false })
    .limit(1);
  const stored = data?.[0]?.metadata as StoredSetting | null;
  return (stored?.value ?? fallback) as T;
}

async function writeSetting(key: string, value: unknown, label: string) {
  const profile = await assertAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase.from("audit_log").insert({
    actor_id: profile.id,
    action: label,
    entity_type: "app_setting",
    entity_id: key,
    metadata: { value },
  });
  if (error) throw error;
}

const FLAG_TARGETS: Record<string, { id: string; numeric: boolean; fields: string[]; path: string }> = {
  profiles: { id: "id", numeric: false, fields: ["active"], path: "/admin/users" },
  branches: { id: "name", numeric: false, fields: ["active", "supports_redwing", "supports_bigwing"], path: "/admin/branches" },
  vehicle_models: { id: "name", numeric: false, fields: ["active"], path: "/admin/masters" },
  colours: { id: "name", numeric: false, fields: ["active"], path: "/admin/masters" },
  accessories: { id: "name", numeric: false, fields: ["active"], path: "/admin/masters" },
  financiers: { id: "name", numeric: false, fields: ["active"], path: "/admin/masters" },
  optional_accessory_master: { id: "name", numeric: false, fields: ["active"], path: "/admin/masters" },
  workflow_stages: { id: "n", numeric: true, fields: ["return_allowed"], path: "/admin/workflow" },
  app_settings: { id: "id", numeric: true, fields: ["contacts_masked"], path: "/admin/privacy" },
};

const MASTER_TABLES = ["vehicle_models", "colours", "accessories", "financiers", "optional_accessory_master"];

export async function setAdminFlag(formData: FormData) {
  await assertAdmin();
  const table = text(formData.get("table"));
  const field = text(formData.get("field"));
  const rawId = text(formData.get("id"));
  const target = FLAG_TARGETS[table];
  if (!target || !target.fields.includes(field) || !rawId) throw new Error("Invalid toggle target");
  const id = target.numeric ? Number(rawId) : rawId;
  if (target.numeric && !Number.isFinite(id as number)) throw new Error("Invalid toggle target");
  const value = checked(formData.get("value"));
  const supabase = createAdminClient();
  const { error } = await supabase.from(table).update({ [field]: value }).eq(target.id, id);
  if (error) throw error;
  await recordAudit("Setting toggled", table, rawId, { field, value });
  refresh(target.path);
  if (table === "workflow_stages") refresh("/admin/sla");
  if (table === "app_settings") invalidateCache("profile:");
}

export async function createUser(formData: FormData) {
  await assertAdmin();
  const mobile = text(formData.get("mobile"));
  const name = text(formData.get("name"));
  const role = text(formData.get("role")) || "Sales Executive";
  const groups = formData.getAll("groups").map(String);
  const branchIds = formData.getAll("branch_ids").map(String);
  if (!/^\d{10}$/.test(mobile)) throw new Error("Enter a valid 10-digit mobile number");
  if (!name) throw new Error("Name is required");

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from("profiles").select("id").eq("mobile", mobile).maybeSingle();
  if (existing) throw new Error("A user with this mobile number already exists");

  const { data: created, error: authError } = await supabase.auth.admin.createUser({
    email: `${mobile}@yashhonda.local`,
    password: mobile,
    email_confirm: true,
    user_metadata: { mobile, name },
  });
  if (authError) throw new Error(authError.message);
  if (!created.user) throw new Error("Could not create the login");

  const { error } = await supabase.from("profiles").insert({
    id: created.user.id,
    mobile,
    name,
    role,
    groups,
    branch_ids: branchIds,
    active: checked(formData.get("active")),
    must_change_password: true,
    contact_override: text(formData.get("contact_override")) || "inherit",
  });
  if (error) throw error;
  await recordAudit("User created", "profile", created.user.id, { name, mobile, role, groups, branch_ids: branchIds });
  refresh("/admin/users");
}

export async function updateUser(formData: FormData) {
  await assertAdmin();
  const id = text(formData.get("id"));
  const name = text(formData.get("name"));
  if (!id || !name) throw new Error("User id and name are required");
  const groups = formData.getAll("groups").map(String);
  const branchIds = formData.getAll("branch_ids").map(String);
  const supabase = createAdminClient();
  const { error } = await supabase.from("profiles").update({
    name,
    role: text(formData.get("role")) || "Sales Executive",
    groups,
    branch_ids: branchIds,
    active: checked(formData.get("active")),
    contact_override: text(formData.get("contact_override")) || "inherit",
  }).eq("id", id);
  if (error) throw error;
  await recordAudit("User updated", "profile", id, { name, groups, branch_ids: branchIds });
  refresh("/admin/users");
}

export async function resetUserPassword(formData: FormData) {
  await assertAdmin();
  const id = text(formData.get("id"));
  if (!id) throw new Error("Missing user id");
  const supabase = createAdminClient();
  const { data: user } = await supabase.from("profiles").select("mobile").eq("id", id).maybeSingle();
  if (!user) throw new Error("User not found");
  const { error: authError } = await supabase.auth.admin.updateUserById(id, { password: String(user.mobile) });
  if (authError) throw new Error(authError.message);
  const { error } = await supabase.from("profiles").update({ must_change_password: true }).eq("id", id);
  if (error) throw error;
  await recordAudit("Password reset to mobile", "profile", id, { mobile: user.mobile });
  refresh("/admin/users");
}

export async function saveGroupPermissions(formData: FormData) {
  await assertAdmin();
  const group = text(formData.get("group"));
  if (!group) throw new Error("Missing group");
  const permissions = [...new Set(formData.getAll("permission").map(String))];
  const supabase = createAdminClient();
  const { error: deleteError } = await supabase.from("group_permissions").delete().eq("group_name", group);
  if (deleteError) throw deleteError;
  if (permissions.length > 0) {
    const { error } = await supabase.from("group_permissions").insert(
      permissions.map((permission) => ({ group_name: group, permission }))
    );
    if (error) throw error;
  }
  await recordAudit("Permissions saved", "group_permissions", group, { permissions });
  refresh("/admin/roles");
}

export async function addBranch(formData: FormData) {
  await assertAdmin();
  const name = text(formData.get("name"));
  if (!name) throw new Error("Location name is required");
  const supabase = createAdminClient();
  const { error } = await supabase.from("branches").insert({
    name,
    supports_redwing: checked(formData.get("supports_redwing")),
    supports_bigwing: checked(formData.get("supports_bigwing")),
    active: checked(formData.get("active")),
  });
  if (error) throw error;
  await recordAudit("Branch added", "branches", name);
  refresh("/admin/branches");
}

export async function addMasterItem(formData: FormData) {
  await assertAdmin();
  const table = text(formData.get("table"));
  const name = text(formData.get("name"));
  if (!MASTER_TABLES.includes(table)) throw new Error("Invalid master list");
  if (!name) throw new Error("Name is required");
  const row: Record<string, unknown> = { name, active: checked(formData.get("active")) };
  if (table === "vehicle_models") row.model_group = text(formData.get("model_group")) || null;
  if (table === "optional_accessory_master") row.default_price_paise = Math.max(0, Math.round(number(formData.get("price"), 0) * 100));
  const supabase = createAdminClient();
  const { error } = await supabase.from(table).insert(row);
  if (error) throw error;
  await recordAudit("Master entry added", table, name, row);
  refresh("/admin/masters");
}

export async function updateMasterItem(formData: FormData) {
  await assertAdmin();
  const table = text(formData.get("table"));
  const id = text(formData.get("id"));
  const name = text(formData.get("name"));
  if (!MASTER_TABLES.includes(table) || !id || !name) throw new Error("Invalid master entry");
  const patch: Record<string, unknown> = { name };
  if (table === "vehicle_models") patch.model_group = text(formData.get("model_group")) || null;
  if (table === "optional_accessory_master") patch.default_price_paise = Math.max(0, Math.round(number(formData.get("price"), 0) * 100));
  const supabase = createAdminClient();
  const { error } = await supabase.from(table).update(patch).eq("id", id);
  if (error) throw error;
  await recordAudit("Master entry updated", table, id, patch);
  refresh("/admin/masters");
}

export async function saveWorkflowStages(formData: FormData) {
  await assertAdmin();
  const supabase = createAdminClient();
  const { data: stages } = await supabase.from("workflow_stages").select("n").order("n");
  for (const stage of stages ?? []) {
    const { error } = await supabase.from("workflow_stages").update({
      owner_group: text(formData.get(`owner_${stage.n}`)) || "Unassigned",
      sla_hours: Math.max(0, Math.round(number(formData.get(`sla_${stage.n}`), 24))),
      return_allowed: checked(formData.get(`return_${stage.n}`)),
    }).eq("n", stage.n);
    if (error) throw error;
  }
  await recordAudit("Workflow stages saved", "workflow_stages", null, { stages: (stages ?? []).length });
  refresh("/admin/workflow", "/admin/sla");
}

export async function saveSlaThresholds(formData: FormData) {
  await assertAdmin();
  const supabase = createAdminClient();
  for (const [id, field] of [["1", "threshold_1"], ["2", "threshold_2"], ["3", "threshold_3"]] as const) {
    const { error } = await supabase.from("sla_levels").update({
      trigger_value: Math.max(0, Math.round(number(formData.get(field), 100))),
    }).eq("id", Number(id));
    if (error) throw error;
  }
  await recordAudit("SLA thresholds saved", "sla_levels", null);
  refresh("/admin/workflow", "/admin/sla");
}

type WorkflowVersion = { version: number; published_at: string; published_by: string };

export async function getWorkflowVersion(): Promise<WorkflowVersion> {
  return readSetting<WorkflowVersion>("workflow_version", {
    version: 1,
    published_at: "20 Nov 2026",
    published_by: "Baseline",
  });
}

export async function publishWorkflow() {
  const profile = await assertAdmin();
  const current = await getWorkflowVersion();
  const next: WorkflowVersion = {
    version: current.version + 1,
    published_at: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }),
    published_by: profile.name,
  };
  await writeSetting("workflow_version", next, "Workflow version published");
  await recordAudit("Workflow version published", "workflow", `v${next.version}`, next);
  refresh("/admin/workflow", "/admin/sla");
}

type SlaPolicy = {
  clockStart: string;
  clockPauses: string;
  officeHours: string;
  behaviours: Record<string, boolean>;
};

const DEFAULT_SLA_POLICY: SlaPolicy = {
  clockStart: "Task is assigned",
  clockPauses: "Outside office hours",
  officeHours: "09:30 – 18:30",
  behaviours: {
    mark_overdue: true,
    allow_reassign: true,
    block_next_stage: false,
    notify_on_assignment: true,
    include_exceptions: true,
    auto_close: false,
  },
};

export async function getSlaPolicy(): Promise<SlaPolicy> {
  const stored = await readSetting<Partial<SlaPolicy>>("sla_policy", DEFAULT_SLA_POLICY);
  return {
    clockStart: stored.clockStart ?? DEFAULT_SLA_POLICY.clockStart,
    clockPauses: stored.clockPauses ?? DEFAULT_SLA_POLICY.clockPauses,
    officeHours: stored.officeHours ?? DEFAULT_SLA_POLICY.officeHours,
    behaviours: { ...DEFAULT_SLA_POLICY.behaviours, ...(stored.behaviours ?? {}) },
  };
}

export async function addSlaLevel(formData: FormData) {
  await assertAdmin();
  const supabase = createAdminClient();
  const { data: levels } = await supabase.from("sla_levels").select("id").order("id", { ascending: false }).limit(1);
  const nextId = (levels?.[0]?.id ?? 0) + 1;
  const row = {
    id: nextId,
    label: text(formData.get("label")) || `Level ${nextId}`,
    trigger_value: Math.max(0, Math.round(number(formData.get("trigger_value"), 100))),
    trigger_unit: text(formData.get("trigger_unit")) === "hours_after_breach" ? "hours_after_breach" : "percent",
    notify_role: text(formData.get("notify_role")) || "Manager",
    message: text(formData.get("message")) || "SLA level reached",
  };
  const { error } = await supabase.from("sla_levels").insert(row);
  if (error) throw error;
  await recordAudit("SLA level added", "sla_levels", String(nextId), row);
  refresh("/admin/sla", "/admin/workflow");
}

export async function removeSlaLevel(formData: FormData) {
  await assertAdmin();
  const id = Number(text(formData.get("remove_level")));
  if (!Number.isFinite(id)) throw new Error("Invalid SLA level");
  const supabase = createAdminClient();
  const { error } = await supabase.from("sla_levels").delete().eq("id", id);
  if (error) throw error;
  await recordAudit("SLA level removed", "sla_levels", String(id));
  refresh("/admin/sla", "/admin/workflow");
}

export async function saveSlaPolicy(formData: FormData) {
  await assertAdmin();
  const current = await getSlaPolicy();
  const behaviours: Record<string, boolean> = {};
  for (const key of Object.keys(DEFAULT_SLA_POLICY.behaviours)) {
    behaviours[key] = checked(formData.get(`behaviour_${key}`));
  }
  const policy: SlaPolicy = {
    clockStart: text(formData.get("clock_start")) || current.clockStart,
    clockPauses: text(formData.get("clock_pauses")) || current.clockPauses,
    officeHours: text(formData.get("office_hours")) || current.officeHours,
    behaviours,
  };
  await writeSetting("sla_policy", policy, "SLA policy saved");

  const supabase = createAdminClient();
  const { data: levels } = await supabase.from("sla_levels").select("id");
  for (const level of levels ?? []) {
    const message = text(formData.get(`message_${level.id}`));
    const notify = text(formData.get(`notify_${level.id}`));
    const patch: Record<string, unknown> = {
      trigger_value: Math.max(0, Math.round(number(formData.get(`trigger_${level.id}`), 100))),
    };
    if (message) patch.message = message;
    if (notify) patch.notify_role = notify;
    const { error } = await supabase.from("sla_levels").update(patch).eq("id", level.id);
    if (error) throw error;
  }
  const { data: stages } = await supabase.from("workflow_stages").select("n");
  for (const stage of stages ?? []) {
    const { error } = await supabase.from("workflow_stages").update({
      sla_hours: Math.max(0, Math.round(number(formData.get(`stage_sla_${stage.n}`), 24))),
      return_allowed: checked(formData.get(`stage_return_${stage.n}`)),
    }).eq("n", stage.n);
    if (error) throw error;
  }
  await recordAudit("SLA policy saved", "sla_levels", null, { policy });
  refresh("/admin/sla", "/admin/workflow");
}

type NotificationEvent = { event: string; enabled: boolean; recipient: string };
type NotificationSettings = { events: NotificationEvent[]; quietStart: string; quietEnd: string; recipients: string };

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  events: [],
  quietStart: "21:00",
  quietEnd: "08:00",
  recipients: "Management",
};

export async function getNotificationSettings(): Promise<NotificationSettings> {
  return readSetting<NotificationSettings>("notification_settings", DEFAULT_NOTIFICATION_SETTINGS);
}

export async function saveNotificationSettings(formData: FormData) {
  await assertAdmin();
  const events: NotificationEvent[] = [];
  for (const key of new Set(formData.getAll("event_name").map(String))) {
    events.push({
      event: key,
      enabled: checked(formData.get(`event_enabled_${key}`)),
      recipient: text(formData.get(`recipient_${key}`)) || "Assigned user",
    });
  }
  const settings: NotificationSettings = {
    events,
    quietStart: text(formData.get("quiet_start")) || "21:00",
    quietEnd: text(formData.get("quiet_end")) || "08:00",
    recipients: text(formData.get("recipients")),
  };
  await writeSetting("notification_settings", settings, "Notification settings saved");
  await recordAudit("Notification rules changed", "notification_rules", "events", settings);
  invalidateCache("notifications:");
  refresh("/admin/notifications");
}

export async function sendTestNotification() {
  const profile = await assertAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase.from("notifications").insert({
    user_id: profile.id,
    title: "Test notification",
    body: "Your in-app notification channel is working. This is a demo alert from Admin → Notifications.",
  });
  if (error) throw error;
  await recordAudit("Test notification sent", "notification", profile.id);
  invalidateCache("notifications:");
  refresh("/admin/notifications", "/");
}

export async function savePrivacyOverrides(formData: FormData) {
  await assertAdmin();
  const supabase = createAdminClient();
  const saved: Record<string, string> = {};
  for (const group of GROUPS) {
    const value = text(formData.get(`override_${group}`));
    if (value === "mask" || value === "unmask") {
      const { error } = await supabase.from("contact_overrides").upsert({
        scope_type: "group",
        scope_name: group,
        value,
      });
      if (error) throw error;
      saved[group] = value;
    } else {
      const { error } = await supabase.from("contact_overrides").delete()
        .eq("scope_type", "group").eq("scope_name", group);
      if (error) throw error;
      saved[group] = "inherit";
    }
  }
  await recordAudit("Contact privacy overrides saved", "contact_overrides", null, saved);
  invalidateCache("profile:");
  refresh("/admin/privacy");
}
