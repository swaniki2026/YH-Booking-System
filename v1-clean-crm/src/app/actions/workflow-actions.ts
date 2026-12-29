"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/auth";
import { validateParivahanFilename } from "@/lib/parivahan-naming";
import { advanceStage } from "@/lib/workflow";

export type ActionState = { error?: string; ok?: boolean };

async function actor() {
  const profile = await getProfile();
  if (!profile) throw new Error("Unauthorized");
  return profile;
}

async function store(supabase: Awaited<ReturnType<typeof createAdminClient>>, file: File, path: string) {
  const bytes = await file.arrayBuffer();
  const { error } = await supabase.storage.from("documents").upload(path, bytes, { contentType: file.type, upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

function refresh(id: string) {
  revalidatePath("/home");
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/queue");
}

export async function submitBooking(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({ state: "submitted", submitted_at: new Date().toISOString() }).eq("id", id);
  const result = await advanceStage(supabase, id, 2, "Submitted to Accounts", profile.id, null);
  refresh(id);
  return result.error ? { error: result.error } : { ok: true };
}

export async function addReceipt(_state: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const reference = String(formData.get("reference") ?? "").trim();
  const receivedOn = String(formData.get("received_on") ?? "");
  const amount = String(formData.get("amount") ?? "");
  const mode = String(formData.get("payment_mode") ?? "Other");
  const modeReference = String(formData.get("mode_reference") ?? "") || null;
  if (!reference || !receivedOn || !amount) return { error: "Reference, date and amount are required." };
  const paise = Math.round(Number(amount.replace(/[₹,\s]/g, "")) * 100);
  if (!Number.isFinite(paise)) return { error: "Invalid amount." };
  const supabase = await createAdminClient();
  await supabase.from("receipts").insert({
    booking_id: id, reference, received_on: receivedOn, amount_paise: paise,
    payment_mode: mode, mode_reference: modeReference, entered_by: profile.id,
  });
  refresh(id);
  return { ok: true };
}

export async function verifyReceipt(_state: ActionState, formData: FormData): Promise<ActionState> {
  await actor();
  const id = String(formData.get("booking_id") ?? "");
  const receiptId = String(formData.get("receipt_id") ?? "");
  const supabase = await createAdminClient();
  const { data: receipt } = await supabase.from("receipts").select("amount_paise,booking_id").eq("id", receiptId).maybeSingle();
  if (!receipt) return { error: "Receipt not found." };
  await supabase.from("receipts").update({ status: "verified" }).eq("id", receiptId);
  const { data: all } = await supabase.from("receipts").select("amount_paise,status").eq("booking_id", id);
  const verified = (all ?? []).filter((r) => r.status === "verified").reduce((s, r) => s + Number(r.amount_paise), 0);
  await supabase.from("bookings").update({ verified_paise: verified, outstanding_paise: Math.max(0, Number(receipt.amount_paise) - 0) }).eq("id", id);
  const { data: booking } = await supabase.from("bookings").select("total_due_paise").eq("id", id).maybeSingle();
  if (booking) await supabase.from("bookings").update({ outstanding_paise: Math.max(0, Number(booking.total_due_paise) - verified) }).eq("id", id);
  refresh(id);
  return { ok: true };
}

export async function rejectReceipt(_state: ActionState, formData: FormData): Promise<ActionState> {
  await actor();
  const id = String(formData.get("booking_id") ?? "");
  const receiptId = String(formData.get("receipt_id") ?? "");
  const supabase = await createAdminClient();
  await supabase.from("receipts").update({ status: "rejected" }).eq("id", receiptId);
  refresh(id);
  return { ok: true };
}

export async function clearForInvoicing(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    accounts_cleared_at: new Date().toISOString(), accounts_cleared_by: profile.id, status: "Data Entry",
  }).eq("id", id);
  const result = await advanceStage(supabase, id, 4, "Cleared for invoicing", profile.id, null);
  refresh(id);
  return result.error ? { error: result.error } : { ok: true };
}

export async function returnForCorrection(_state: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { error: "A reason is required." };
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({ status: "Returned", returned_reason: reason }).eq("id", id);
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "Returned for correction", entity_type: "booking", entity_id: id, metadata: { reason } });
  await supabase.rpc("notify_group", { p_group: "Sales", p_title: "Booking returned", p_body: reason, p_booking: id });
  refresh(id);
  return { ok: true };
}

export async function confirmFullyPaid(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    fully_paid_at: new Date().toISOString(), fully_paid_by: profile.id, status: "Fully paid",
  }).eq("id", id);
  const result = await advanceStage(supabase, id, 5, "Fully paid confirmed", profile.id, null);
  refresh(id);
  return result.error ? { error: result.error } : { ok: true };
}

export async function uploadDocument(_state: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const category = String(formData.get("category") ?? "");
  const file = formData.get("file") as File | null;
  const remarks = String(formData.get("remarks") ?? "") || null;
  if (!file || file.size === 0) return { error: "Choose a file first." };
  const nameCheck = validateParivahanFilename(file.name, category);
  if (!nameCheck.ok) return { error: nameCheck.error };
  const supabase = await createAdminClient();
  const { data: existing } = await supabase.from("documents").select("version").eq("booking_id", id).eq("category", category).order("version", { ascending: false }).limit(1);
  const version = (existing?.[0]?.version ?? 0) + 1;
  const path = `${id}/${encodeURIComponent(category)}/${version}-${Date.now()}-${file.name}`;
  await store(supabase, file, path);
  const { data: rule } = await supabase.from("document_rules").select("size_limit_kb").eq("category", category).maybeSingle();
  const limitKb = Number(rule?.size_limit_kb ?? 250);
  const oversized = file.size > limitKb * 1024;
  const note = oversized ? `${remarks ? remarks + " · " : ""}Oversized file (${Math.round(file.size / 1024)} KB > ${limitKb} KB) — legibility floor reached; approval required` : remarks;
  await supabase.from("documents").update({ is_current: false }).eq("booking_id", id).eq("category", category);
  await supabase.from("documents").insert({
    booking_id: id, category, storage_path: path, version, mime_type: file.type,
    size_bytes: file.size, compressed: !file.name.toLowerCase().endsWith(".pdf"),
    is_current: true, remarks: note, uploaded_by: profile.id,
  });
  refresh(id);
  return { ok: true };
}

export async function markDataEntryComplete(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  const { data: docs } = await supabase.from("documents").select("category").eq("booking_id", id).eq("is_current", true);
  const required = ["Sales invoice", "Insurance", "Form 21", "Accessories invoice"];
  const have = (docs ?? []).map((d) => d.category);
  if (!required.every((r) => have.includes(r))) return { error: "All four documents must be uploaded." };
  await supabase.from("bookings").update({ edp_completed_at: new Date().toISOString(), edp_completed_by: profile.id }).eq("id", id);
  const result = await advanceStage(supabase, id, 3, "Data Entry completed", profile.id, null);
  refresh(id);
  return result.error ? { error: result.error } : { ok: true };
}

export async function confirmPdi(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const confirmed = formData.get("accessories_confirmed") === "on";
  const remarks = String(formData.get("pdi_remarks") ?? "") || null;
  if (!confirmed) return { error: "Confirm that accessories were issued as per invoice." };
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    pdi_accessories_confirmed: true, pdi_ready_at: new Date().toISOString(),
    pdi_by: profile.id, pdi_remarks: remarks,
  }).eq("id", id);
  const { data: row } = await supabase.from("bookings").select("hsrp_received").eq("id", id).maybeSingle();
  if (row?.hsrp_received) {
    const result = await advanceStage(supabase, id, 6, "PDI ready", profile.id, remarks);
    refresh(id);
    return result.error ? { error: result.error } : { ok: true };
  }
  refresh(id);
  return { ok: true };
}

export async function markHsrpReceived(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const comments = String(formData.get("hsrp_comments") ?? "") || null;
  const supabase = await createAdminClient();
  const patch: Record<string, unknown> = {
    hsrp_received: true, hsrp_received_at: new Date().toISOString(), hsrp_by: profile.id,
    hsrp_comments: comments,
  };
  for (const [key, field] of [["hsrp_front", "hsrp_front_path"], ["hsrp_back", "hsrp_back_path"]] as const) {
    const file = formData.get(key) as File | null;
    if (file && file.size > 0) {
      const path = `${id}/HSRP/${key}-${Date.now()}-${file.name}`;
      await store(supabase, file, path);
      patch[field] = path;
    }
  }
  await supabase.from("bookings").update(patch).eq("id", id);
  const { data: row } = await supabase.from("bookings").select("pdi_ready_at").eq("id", id).maybeSingle();
  if (row?.pdi_ready_at) {
    const result = await advanceStage(supabase, id, 7, "HSRP received", profile.id, comments);
    refresh(id);
    return result.error ? { error: result.error } : { ok: true };
  }
  refresh(id);
  return { ok: true };
}

export async function recordRtoPassing(_state: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const passingNumber = String(formData.get("passing_number") ?? "").trim();
  const passingDate = String(formData.get("passing_date") ?? "");
  const file = formData.get("passing_doc") as File | null;
  if (!passingNumber) return { error: "Passing number is required." };
  if (!file || file.size === 0) return { error: "Upload the Passing Over PDF." };
  const supabase = await createAdminClient();
  const path = `${id}/Passing Over/${Date.now()}-${file.name}`;
  await store(supabase, file, path);
  await supabase.from("bookings").update({
    rto_passing_number: passingNumber, rto_passing_date: passingDate || null,
    rto_passing_doc_path: path, rto_done_doc_path: path,
    rto_recorded_at: new Date().toISOString(), rto_recorded_by: profile.id,
  }).eq("id", id);
  const result = await advanceStage(supabase, id, 5, "RTO passing recorded", profile.id, null, { passing_number: passingNumber });
  refresh(id);
  return result.error ? { error: result.error } : { ok: true };
}

export async function recordTaxPayment(_state: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const docNumber = String(formData.get("tax_doc_number") ?? "").trim();
  const paidOn = String(formData.get("tax_paid_on") ?? "");
  const amount = String(formData.get("tax_amount") ?? "");
  const file = formData.get("tax_evidence") as File | null;
  if (!docNumber) return { error: "Tax reference is required." };
  if (!file || file.size === 0) return { error: "Upload payment evidence." };
  const supabase = await createAdminClient();
  const path = `${id}/Tax evidence/${Date.now()}-${file.name}`;
  await store(supabase, file, path);
  const paise = amount ? Math.round(Number(amount.replace(/[₹,\s]/g, "")) * 100) : null;
  await supabase.from("bookings").update({
    tax_doc_number: docNumber, tax_paid_on: paidOn || null,
    tax_amount_paise: paise && Number.isFinite(paise) ? paise : null,
    tax_evidence_path: path, tax_recorded_at: new Date().toISOString(), tax_recorded_by: profile.id,
  }).eq("id", id);
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "Tax payment recorded", entity_type: "booking", entity_id: id, metadata: { tax_doc_number: docNumber } });
  refresh(id);
  return { ok: true };
}

export async function uploadTaxReceipt(_state: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const file = formData.get("tax_receipt") as File | null;
  if (!file || file.size === 0) return { error: "Upload the tax receipt." };
  const supabase = await createAdminClient();
  const path = `${id}/Tax receipt/${Date.now()}-${file.name}`;
  await store(supabase, file, path);
  await supabase.from("bookings").update({
    tax_receipt_path: path, tax_receipt_at: new Date().toISOString(), tax_receipt_by: profile.id,
  }).eq("id", id);
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "Tax receipt uploaded", entity_type: "booking", entity_id: id });
  refresh(id);
  return { ok: true };
}
