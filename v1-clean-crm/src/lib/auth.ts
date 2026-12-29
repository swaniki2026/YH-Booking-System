import { cache } from "react";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import { PRIVILEGED_ROLES, type Permission, type Profile } from "./types";
import { cached } from "./server-cache";

export { maskPhone, maskEmail } from "./masking";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user ?? null;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const sessionClient = await createClient();
  const { data: { session } } = await sessionClient.auth.getSession();
  const user = session?.user;
  if (!user) return null;
  const data = await cached(`profile:${user.id}`, 5000, async () => {
    const result = await createAdminClient().from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (result.error) {
      console.error("getProfile failed", result.error.message);
      return null;
    }
    return result.data;
  });
  return data as Profile | null;
});

export const getPermissions = cache(async (profile: Profile): Promise<Permission[]> => {
  const { data } = await createAdminClient()
    .from("group_permissions")
    .select("permission")
    .in("group_name", profile.groups);
  return (data ?? []).map((row) => row.permission as Permission);
});

export function hasPermission(permissions: Permission[], key: Permission) {
  return permissions.includes(key) || permissions.includes("admin.manage");
}

export function isPrivileged(profile: Profile) {
  return PRIVILEGED_ROLES.includes(profile.role as (typeof PRIVILEGED_ROLES)[number]);
}

export const maskingSettings = cache(async () => {
  const admin = createAdminClient();
  const [{ data: setting }, { data: groupOverrides }] = await Promise.all([
    admin.from("app_settings").select("contacts_masked").eq("id", 1).maybeSingle(),
    admin.from("contact_overrides").select("scope_name,scope_type,value").not("scope_type", "eq", "profile"),
  ]);
  return {
    enabled: setting?.contacts_masked ?? true,
    groupOverrides: groupOverrides ?? [],
  };
});

export async function canSeeContacts(profile: Profile) {
  if (isPrivileged(profile)) return true;
  const { enabled, groupOverrides } = await maskingSettings();
  if (!enabled) return true;
  if (profile.contact_override === "unmask") return true;
  if (profile.contact_override === "mask") return false;
  const group = groupOverrides.find((g) => profile.groups.includes(g.scope_name));
  if (group) return group.value === "unmask";
  return false;
}
