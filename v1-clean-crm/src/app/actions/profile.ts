"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile, isPrivileged } from "@/lib/auth";
import { BRANCHES, GROUPS } from "@/lib/types";

export type ProfileState = { error?: string; ok?: boolean };

function cleanList(values: FormDataEntryValue[], allowed: Set<string>): string[] {
  const result: string[] = [];
  for (const value of values) {
    const item = String(value ?? "").trim();
    if (item && allowed.has(item) && !result.includes(item)) result.push(item);
  }
  return result;
}

export async function updateProfile(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const current = await getProfile();
  if (!current) return { error: "Session expired. Please sign in again." };

  const name = String(formData.get("name") ?? "").trim();
  const mobile = String(formData.get("mobile") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  if (!name) return { error: "Name is required." };
  if (!/^\d{10}$/.test(mobile)) return { error: "Enter a valid 10-digit mobile number." };

  const admin = createAdminClient();
  const patch: Record<string, unknown> = {
    name,
    mobile,
    email: email || null,
    designation: String(formData.get("designation") ?? "").trim() || null,
    date_of_joining: String(formData.get("date_of_joining") ?? "").trim() || null,
  };

  const photo = formData.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (!photo.type.startsWith("image/")) return { error: "Please choose an image file for the photo." };
    const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${current.id}/avatar-${Date.now()}-${safeName}`;
    const { error } = await admin.storage
      .from("avatars")
      .upload(path, await photo.arrayBuffer(), { contentType: photo.type, upsert: true });
    if (error) return { error: `Photo upload failed: ${error.message}` };
    patch.photo_path = path;
  }

  let scopeChanged = false;
  if (isPrivileged(current) && formData.get("scope_present") === "1") {
    const [groupRows, branchRows] = await Promise.all([
      admin.from("group_permissions").select("group_name"),
      admin.from("branches").select("name"),
    ]);
    const allowedGroups = new Set<string>([
      ...GROUPS,
      ...(groupRows.data ?? []).map((row) => String(row.group_name)),
      ...(current.groups ?? []),
    ]);
    const allowedBranches = new Set<string>([
      ...BRANCHES,
      ...(branchRows.data ?? []).map((row) => String(row.name)),
      ...(current.branch_ids ?? []),
    ]);

    const groups = cleanList(formData.getAll("groups"), allowedGroups);
    const branchIds = cleanList(formData.getAll("branch_ids"), allowedBranches);
    patch.groups = groups;
    patch.branch_ids = branchIds;
    scopeChanged =
      JSON.stringify(groups) !== JSON.stringify(current.groups ?? []) ||
      JSON.stringify(branchIds) !== JSON.stringify(current.branch_ids ?? []);
  }

  const { error } = await admin.from("profiles").update(patch).eq("id", current.id);
  if (error) return { error: `Could not save profile: ${error.message}` };

  await admin.from("audit_log").insert({
    actor_id: current.id,
    action: scopeChanged ? "Profile updated (scope changed)" : "Profile updated",
    entity_type: "profile",
    entity_id: current.id,
    metadata: { photo: Boolean(patch.photo_path), scopeChanged },
  });

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true };
}
