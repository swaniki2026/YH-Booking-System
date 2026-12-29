import { createAdminClient } from "@/lib/supabase/admin";
import { cached, invalidateCache } from "@/lib/server-cache";

const TTL = 5 * 60 * 1000;

export function getBranches() {
  return cached("master:branches", TTL, async () => {
    const supabase = createAdminClient();
    const { data } = await supabase.from("branches").select("name").eq("active", true).order("name");
    return (data ?? []).map((b) => String(b.name));
  });
}

export function getVehicleModels() {
  return cached("master:models", TTL, async () => {
    const supabase = createAdminClient();
    const { data } = await supabase.from("vehicle_models").select("name").eq("active", true).order("name");
    return (data ?? []).map((m) => String(m.name));
  });
}

export function getColours() {
  return cached("master:colours", TTL, async () => {
    const supabase = createAdminClient();
    const { data } = await supabase.from("colours").select("name").eq("active", true).order("name");
    return (data ?? []).map((c) => String(c.name));
  });
}

export function getFinanciers() {
  return cached("master:financiers", TTL, async () => {
    const supabase = createAdminClient();
    const { data } = await supabase.from("financiers").select("name").eq("active", true).order("name");
    return (data ?? []).map((f) => String(f.name));
  });
}

export function getDocumentRules() {
  return cached("master:document_rules", TTL, async () => {
    const supabase = createAdminClient();
    const { data } = await supabase.from("document_rules").select("category,size_limit_kb,allowed_formats,compress,mandatory").order("category");
    return data ?? [];
  });
}

export function getProfileNames() {
  return cached("master:profile_names", TTL, async () => {
    const supabase = createAdminClient();
    const { data } = await supabase.from("profiles").select("id,name").eq("active", true);
    return new Map((data ?? []).map((p) => [String(p.id), String(p.name)]));
  });
}

export function invalidateMasterCache() {
  invalidateCache("master:");
}
