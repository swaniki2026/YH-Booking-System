import type { SupabaseClient } from "@supabase/supabase-js";
import { STAGES } from "./types";

const DOC_CATEGORIES = ["Sales invoice", "Insurance", "Form 21", "Accessories invoice"];
const CREATE_DOCS = ["Booking form", "Aadhaar / identity proof", "PAN card", "Electricity bill", "Water bill"];

export type GateResult = { ok?: boolean; reason?: string };

export function checkGate(row: Record<string, unknown>, target: number): GateResult {
  const get = (key: string) => row[key];
  const docs = (get("completed_categories") as string[]) ?? [];
  if (target === 1) {
    const count = CREATE_DOCS.filter((c) => docs.includes(c)).length;
    if (count < 3) return { reason: "Create requires at least 3 of PAN, Aadhaar, electricity and water bill." };
    if (!get("consent_accepted")) return { reason: "Customer consent is required." };
    return { ok: true };
  }
  if (target === 2) return get("state") === "submitted" ? { ok: true } : { reason: "Submit the booking for receipts first." };
  if (target === 3) return Number(get("verified_receipts") ?? 0) > 0 ? { ok: true } : { reason: "At least one receipt must be verified." };
  if (target === 4) return get("accounts_cleared_at") ? { ok: true } : { reason: "Accounts must approve the booking for invoicing." };
  if (target === 5) return DOC_CATEGORIES.every((c) => docs.includes(c)) ? { ok: true } : { reason: "Invoice, insurance, Form 21 and accessories invoice must all be uploaded." };
  if (target === 6) return get("rto_passing_number") && get("rto_done_doc_path")
    ? { ok: true } : { reason: "RTO passing number and the RTO-done document are required." };
  if (target === 7) return get("accessories_issued_at") && get("technician_name")
    ? { ok: true } : { reason: "Store keeper must record the technician and mark accessories issued." };
  if (target === 8) return get("hsrp_ordered_at") && get("hsrp_received")
    ? { ok: true } : { reason: "HSRP order must be placed and the plate marked received." };
  return { reason: "Invalid activity." };
}

export async function advanceStage(
  supabase: SupabaseClient,
  bookingId: string,
  target: number,
  action: string,
  actorId: string,
  notes: string | null,
  metadata: Record<string, unknown> = {}
) {
  const { data: row } = await supabase.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (!row) return { error: "Booking not found." };

  const [docResult, consentResult, receiptResult] = await Promise.all([
    supabase.from("documents").select("category").eq("booking_id", bookingId).eq("is_current", true),
    supabase.from("consents").select("accepted").eq("booking_id", bookingId).maybeSingle(),
    supabase.from("receipts").select("status").eq("booking_id", bookingId),
  ]);
  const enriched = {
    ...row,
    completed_categories: (docResult.data ?? []).map((d) => d.category),
    consent_accepted: Boolean(consentResult.data?.accepted),
    verified_receipts: (receiptResult.data ?? []).filter((r) => r.status === "verified").length,
  };
  const gate = checkGate(enriched as Record<string, unknown>, target);
  if (!gate.ok) return { error: gate.reason ?? "Gate check failed." };
  if (target <= Number(row.stage)) return { error: "Cannot move to an earlier or the current stage." };

  const patch: Record<string, unknown> = { stage: target, stage_started_at: new Date().toISOString() };
  if (target === 5 && !row.rto_recorded_at) patch.rto_recorded_at = patch.stage_started_at;
  if (target === 8 && !row.delivered_at) patch.delivered_at = patch.stage_started_at;

  const { error } = await supabase.from("bookings").update(patch).eq("id", bookingId);
  if (error) return { error: error.message };

  await supabase.from("stage_events").insert({
    booking_id: bookingId, from_stage: row.stage, to_stage: target,
    action, actor_id: actorId, notes, metadata,
  });
  await supabase.from("audit_log").insert({
    actor_id: actorId, action, entity_type: "booking", entity_id: bookingId, metadata,
  });

  const owner = STAGES[target - 1]?.owner ?? "";
  const group = owner.startsWith("System") ? "Sales" : owner;
  await supabase.rpc("notify_group", {
    p_group: group,
    p_title: "New task assigned",
    p_body: `${row.booking_number} moved to ${STAGES[target - 1]?.label}`,
    p_booking: bookingId,
  });

  return { ok: true };
}
