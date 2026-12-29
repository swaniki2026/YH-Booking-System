"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/auth";
import { advanceStage } from "@/lib/workflow";

export type ActionState = { error?: string; ok?: boolean; reference?: string };

async function actor() {
  const profile = await getProfile();
  if (!profile) throw new Error("Unauthorized");
  return profile;
}
async function store(supabase: Awaited<ReturnType<typeof createAdminClient>>, file: File, path: string) {
  const { error } = await supabase.storage.from("documents").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: true });
  if (error) throw new Error(error.message);
  return path;
}
function refresh(id: string) {
  revalidatePath("/home"); revalidatePath("/bookings"); revalidatePath("/queue"); revalidatePath(`/bookings/${id}`);
}
async function result(supabase: Awaited<ReturnType<typeof createAdminClient>>, id: string, target: number, action: string, actorId: string, notes: string | null, meta: Record<string, unknown> = {}) {
  const out = await advanceStage(supabase, id, target, action, actorId, notes, meta);
  refresh(id);
  return out.error ? { error: out.error } : { ok: true };
}

export async function approveManager(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const chassis = String(formData.get("chassis_last4") ?? "").trim();
  if (!/^\d{4}$/.test(chassis)) return { error: "Enter the last 4 chassis digits." };
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    manager_approved_at: new Date().toISOString(), manager_approved_by: profile.id, chassis_last4: chassis,
    status: "Accounts approval",
  }).eq("id", id);
  return result(supabase, id, 2, "Manager approved", profile.id, null, { chassis_last4: chassis });
}

export async function approveForInvoice(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    accounts_cleared_at: new Date().toISOString(), accounts_cleared_by: profile.id, status: "Invoice & Insurance",
  }).eq("id", id);
  return result(supabase, id, 4, "Approved for invoice", profile.id, null);
}

export async function invoiceOkRto(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({ invoice_ok_rto_at: new Date().toISOString(), invoice_ok_rto_by: profile.id }).eq("id", id);
  const { data } = await supabase.from("bookings").select("invoice_ok_pdi_at").eq("id", id).maybeSingle();
  if (!data?.invoice_ok_pdi_at) { refresh(id); return { ok: true }; }
  return result(supabase, id, 4, "Invoice OK for RTO and PDI", profile.id, null);
}

export async function invoiceOkPdi(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({ invoice_ok_pdi_at: new Date().toISOString(), invoice_ok_pdi_by: profile.id }).eq("id", id);
  const { data } = await supabase.from("bookings").select("invoice_ok_rto_at").eq("id", id).maybeSingle();
  if (!data?.invoice_ok_rto_at) { refresh(id); return { ok: true }; }
  return result(supabase, id, 4, "Invoice OK for RTO and PDI", profile.id, null);
}

export async function recordAccessoryIssue(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const technician = String(formData.get("technician_name") ?? "").trim();
  if (!technician) return { error: "Technician name is required." };
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    technician_name: technician, accessories_issued_at: new Date().toISOString(), accessories_issued_by: profile.id,
    pdi_ready_at: new Date().toISOString(), pdi_by: profile.id, status: "RTO passing",
  }).eq("id", id);
  return result(supabase, id, 6, "Accessories issued and PDI complete", profile.id, technician);
}

export async function recordRtoPassingV2(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const number = String(formData.get("passing_number") ?? "").trim();
  const date = String(formData.get("passing_date") ?? "");
  const file = formData.get("rto_done_doc") as File | null;
  if (!number) return { error: "Passing number is required." };
  if (!file || file.size === 0) return { error: "Upload the RTO-done document." };
  const supabase = await createAdminClient();
  const path = await store(supabase, file, `${id}/RTO done/${Date.now()}-${file.name}`);
  await supabase.from("bookings").update({
    rto_passing_number: number, rto_passing_date: date || null, rto_passing_doc_path: path,
    rto_done_doc_path: path, rto_recorded_at: new Date().toISOString(), rto_recorded_by: profile.id, status: "RTO tax payment",
  }).eq("id", id);
  return result(supabase, id, 5, "RTO passing completed", profile.id, null, { passing_number: number });
}

export async function recordTaxPaymentV2(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const doc = String(formData.get("tax_doc_number") ?? "").trim();
  const date = String(formData.get("tax_paid_on") ?? "");
  const file = formData.get("tax_evidence") as File | null;
  if (!doc) return { error: "Tax reference is required." };
  if (!file || file.size === 0) return { error: "Upload payment evidence." };
  const supabase = await createAdminClient();
  const path = await store(supabase, file, `${id}/Tax evidence/${Date.now()}-${file.name}`);
  await supabase.from("bookings").update({
    tax_doc_number: doc, tax_paid_on: date || null, tax_evidence_path: path,
    tax_recorded_at: new Date().toISOString(), tax_recorded_by: profile.id, status: "Tax receipt",
  }).eq("id", id);
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "RTO tax paid", entity_type: "booking", entity_id: id, metadata: { tax_doc_number: doc } });
  refresh(id);
  return { ok: true };
}

export async function uploadTaxReceiptV2(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const file = formData.get("tax_receipt") as File | null;
  if (!file || file.size === 0) return { error: "Upload the tax receipt." };
  const supabase = await createAdminClient();
  const path = await store(supabase, file, `${id}/Tax receipt/${Date.now()}-${file.name}`);
  await supabase.from("bookings").update({ tax_receipt_path: path, tax_receipt_at: new Date().toISOString(), tax_receipt_by: profile.id, status: "HSRP order" }).eq("id", id);
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "Tax receipt uploaded", entity_type: "booking", entity_id: id });
  refresh(id);
  return { ok: true };
}

export async function placeHsrpOrder(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const number = String(formData.get("hsrp_order_number") ?? "").trim();
  if (!number) return { error: "HSRP order number is required." };
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    hsrp_ordered_at: new Date().toISOString(), hsrp_ordered_by: profile.id, hsrp_order_number: number,
  }).eq("id", id);
  refresh(id);
  return { ok: true };
}

export async function markHsrpReceivedV2(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const comments = String(formData.get("hsrp_comments") ?? "") || null;
  const supabase = await createAdminClient();
  const patch: Record<string, unknown> = {
    hsrp_received: true, hsrp_received_at: new Date().toISOString(), hsrp_by: profile.id, hsrp_comments: comments,
  };
  for (const [key, field] of [["hsrp_front", "hsrp_front_path"], ["hsrp_back", "hsrp_back_path"]] as const) {
    const file = formData.get(key) as File | null;
    if (file && file.size > 0) patch[field] = await store(supabase, file, `${id}/HSRP/${key}-${Date.now()}-${file.name}`);
  }
  await supabase.from("bookings").update(patch).eq("id", id);
  const { data } = await supabase.from("bookings").select("hsrp_ordered_at").eq("id", id).maybeSingle();
  if (!data?.hsrp_ordered_at) { refresh(id); return { ok: true }; }
  return result(supabase, id, 7, "HSRP received", profile.id, comments);
}

export async function markDelivered(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const date = String(formData.get("delivered_on") ?? "");
  if (!date) return { error: "Delivery date is required." };
  const supabase = await createAdminClient();
  await supabase.from("bookings").update({
    delivered_at: new Date(`${date}T12:00:00+05:30`).toISOString(), delivered_by: profile.id, status: "Delivered",
  }).eq("id", id);
  return result(supabase, id, 8, "Vehicle delivered", profile.id, date);
}

export async function createQuote(_state: ActionState, formData: FormData): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const mobile = String(formData.get("mobile") ?? "").trim();
  const name = String(formData.get("customer_name") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim();
  if (!/^\d{10}$/.test(mobile) || !name) return { error: "Mobile and name are required." };
  const supabase = await createAdminClient();
  const { data } = await supabase.rpc("next_quote_number");
  const quoteNumber = String(data ?? `Q-${Date.now()}`);
  const { error } = await supabase.from("quotes").insert({
    quote_number: quoteNumber, mobile, customer_name: name, model: model || null,
    colour: String(formData.get("colour") ?? "") || null,
    total_paise: Math.round(Number(String(formData.get("amount") ?? "0").replace(/[₹,\s]/g, "")) * 100),
    status: "open", created_by: profile.id,
  });
  if (error) return { error: error.message };
  refresh(String(mobile));
  return { ok: true, reference: quoteNumber };
}

export async function reactivateQuote(id: string, _state: ActionState): Promise<ActionState> {
  void _state;
  const supabase = await createAdminClient();
  await supabase.from("quotes").update({ status: "reactivated", updated_at: new Date().toISOString() }).eq("id", id);
  return { ok: true };
}

export async function convertQuoteToSale(quote: { mobile: string; customer_name: string; model: string | null; colour: string | null; id: string }, _state: ActionState): Promise<ActionState> {
  void _state;
  const profile = await actor();
  const supabase = await createAdminClient();
  const { data: bookingNumber } = await supabase.rpc("next_booking_sequence", { p_year: new Date().getFullYear() });
  const number = `YH-BK-${String(new Date().getFullYear()).slice(-2)}${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(bookingNumber).padStart(4, "0")}`;
  const { data: inserted, error } = await supabase.from("bookings").insert({
    booking_number: number, customer_name: quote.customer_name, customer_mobile: quote.mobile,
    model: quote.model ?? "Activa 6G", colour: quote.colour ?? "Pearl White", branch: "Hadapsar RedWing",
    business_line: "RedWing", sales_executive_id: profile.id, state: "draft", stage: 1, status: "Booking created",
  }).select("id").single();
  if (error) return { error: error.message };
  await supabase.from("quotes").update({ status: "sold", converted_booking_id: inserted.id, updated_at: new Date().toISOString() }).eq("id", quote.id);
  refresh(inserted.id);
  return { ok: true, reference: number };
}
