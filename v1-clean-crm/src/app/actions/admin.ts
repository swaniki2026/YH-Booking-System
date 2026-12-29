"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/auth";
import { invalidateMasterCache } from "@/lib/master-data";

export async function assertAdmin() {
  const profile = await getProfile();
  if (!profile || !["Owner", "Admin", "CEO"].includes(profile.role)) {
    throw new Error("Unauthorized: only Owner, Admin or CEO may change admin data");
  }
  return profile;
}

export async function recordAudit(
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
) {
  const profile = await assertAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase.from("audit_log").insert({
    actor_id: profile.id,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
  if (error) throw error;
}

export async function saveCompanyProfile(formData: FormData) {
  await assertAdmin();
  const fields = [
    "company_name", "gst_number", "pan", "tan", "address", "city", "state", "pincode",
    "phone", "email", "website", "rto_office", "rto_code", "rto_address",
    "bank_name", "bank_account", "bank_ifsc", "bank_branch", "upi_id", "quotation_terms",
  ];
  const patch: Record<string, unknown> = {};
  for (const key of fields) patch[key] = String(formData.get(key) ?? "") || null;
  const supabase = createAdminClient();
  const logo = formData.get("logo") as File | null;
  if (logo && logo.size > 0) {
    const path = `company/logo-${Date.now()}-${logo.name}`;
    const { error } = await supabase.storage.from("company").upload(path, await logo.arrayBuffer(), { contentType: logo.type, upsert: true });
    if (error) throw error;
    patch.logo_path = path;
  }
  const { error } = await supabase.from("app_settings").update(patch).eq("id", 1);
  if (error) throw error;
  await recordAudit("Company profile saved", "app_settings", "1");
  invalidateMasterCache();
  revalidatePath("/admin/settings");
}

export async function saveDocumentRules(formData: FormData) {
  await assertAdmin();
  const categories = formData.getAll("category").map(String);
  const supabase = createAdminClient();
  for (const category of categories) {
    const limit = Number(formData.get(`limit_${category}`) ?? 200);
    if (limit !== 200 && limit !== 250) continue;
    await supabase.from("document_rules").update({ size_limit_kb: limit }).eq("category", category);
  }
  await recordAudit("Document rules saved", "document_rules", null, { categories });
  invalidateMasterCache();
  revalidatePath("/admin/documents");
}
