"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile, isPrivileged } from "@/lib/auth";
import { validateParivahanFilename } from "@/lib/parivahan-naming";
import { advanceStage } from "@/lib/workflow";

export type CockpitState = { error?: string; ok?: boolean };

async function actor() {
  const profile = await getProfile();
  if (!profile) throw new Error("Unauthorized");
  return profile;
}

export async function addPhaseComment(_state: CockpitState, formData: FormData): Promise<CockpitState> {
  void _state;
  const profile = await actor();
  const bookingId = String(formData.get("booking_id") ?? "");
  const activity = Number(formData.get("activity") ?? 0);
  const text = String(formData.get("text") ?? "").trim();
  const rowKey = String(formData.get("row_key") ?? "") || null;
  if (!text) return { error: "Enter a comment." };
  const supabase = createAdminClient();
  const since = new Date(Date.now() - 8000).toISOString();
  let recent = await supabase.from("phase_comments").select("id")
    .eq("booking_id", bookingId).eq("activity", activity).eq("author", profile.id)
    .eq("text", text).eq("row_key", rowKey).gte("created_at", since);
  if (recent.error?.message.includes("row_key")) {
    recent = await supabase.from("phase_comments").select("id")
      .eq("booking_id", bookingId).eq("activity", activity).eq("author", profile.id)
      .eq("text", text).gte("created_at", since);
  }
  if (recent.data?.length) return { ok: true };
  let result = await supabase.from("phase_comments").insert({ booking_id: bookingId, activity, author: profile.id, text, row_key: rowKey });
  if (result.error && result.error.message.includes("row_key")) {
    result = await supabase.from("phase_comments").insert({ booking_id: bookingId, activity, author: profile.id, text });
  }
  if (result.error) return { error: result.error.message };
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export async function editPhaseComment(formData: FormData): Promise<void> {
  const profile = await actor();
  const id = Number(formData.get("id") ?? 0);
  const text = String(formData.get("text") ?? "").trim();
  if (!text) return;
  const supabase = createAdminClient();
  const { data: row } = await supabase.from("phase_comments").select("booking_id").eq("id", id).maybeSingle();
  await supabase.from("phase_comments").update({ text }).eq("id", id);
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "Comment edited", entity_type: "comment", entity_id: String(id), metadata: { booking_id: row?.booking_id } });
  if (row?.booking_id) revalidatePath(`/bookings/${String(row.booking_id)}`);
}

export async function approveDocument(_state: CockpitState, formData: FormData): Promise<CockpitState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("document_id") ?? "");
  const bookingId = String(formData.get("booking_id") ?? "");
  if (!id) return { error: "Select a document to approve." };
  if (!bookingId) return { error: "Booking is missing." };
  const supabase = createAdminClient();
  const { data: doc } = await supabase.from("documents").select("booking_id,category").eq("id", id).maybeSingle();
  if (!doc) return { error: "Document not found." };
  if (String(doc.booking_id) !== bookingId) return { error: "Document does not belong to this booking." };
  const { error } = await supabase.from("documents").update({ approved: true, approved_by: profile.id, approved_at: new Date().toISOString() }).eq("id", id).eq("booking_id", bookingId);
  if (error) return { error: error.message };
  await supabase.from("audit_log").insert({ actor_id: profile.id, action: "Document approved", entity_type: "document", entity_id: id, metadata: { booking_id: bookingId, category: doc.category } });
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export async function uploadCockpitDocument(formData: FormData): Promise<CockpitState> {
  const profile = await actor();
  const bookingId = String(formData.get("booking_id") ?? "");
  const category = String(formData.get("category") ?? "").trim();
  const remarks = String(formData.get("remarks") ?? "").trim() || null;
  const file = formData.get("file");
  if (!bookingId) return { error: "Booking is missing." };
  if (!category) return { error: "Choose a document category." };
  if (!file || typeof file === "string" || file.size === 0) return { error: "Choose a file first." };
  const nameCheck = validateParivahanFilename(file.name, category);
  if (!nameCheck.ok) return { error: nameCheck.error };

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from("documents").select("version")
    .eq("booking_id", bookingId).eq("category", category)
    .order("version", { ascending: false }).limit(1);
  const version = Number(existing?.[0]?.version ?? 0) + 1;
  const path = `${bookingId}/${encodeURIComponent(category)}/${version}-${Date.now()}-${file.name}`;
  const mimeType = file.type || "application/octet-stream";

  try {
    const { error: uploadError } = await supabase.storage.from("documents").upload(path, await file.arrayBuffer(), { contentType: mimeType, upsert: true });
    if (uploadError) return { error: `Upload failed: ${uploadError.message}` };
  } catch {
    return { error: "Could not read the selected file." };
  }

  const { data: rule } = await supabase.from("document_rules").select("size_limit_kb").eq("category", category).maybeSingle();
  const limitKb = Number(rule?.size_limit_kb ?? 200);
  const oversized = file.size > limitKb * 1024;
  const note = oversized
    ? `${remarks ? remarks + " · " : ""}Oversized (${Math.round(file.size / 1024)} KB > ${limitKb} KB) — approval required`
    : remarks;

  const { data: previous } = await supabase.from("documents").select("id")
    .eq("booking_id", bookingId).eq("category", category).eq("is_current", true);
  const { error: demoteError } = await supabase.from("documents").update({ is_current: false })
    .eq("booking_id", bookingId).eq("category", category);
  if (demoteError) {
    await supabase.storage.from("documents").remove([path]);
    return { error: demoteError.message };
  }

  const { data: inserted, error: insertError } = await supabase.from("documents").insert({
    booking_id: bookingId, category, storage_path: path, version,
    mime_type: mimeType, size_bytes: file.size,
    compressed: !file.name.toLowerCase().endsWith(".pdf"),
    is_current: true, approved: false, remarks: note, uploaded_by: profile.id,
  }).select("id").single();
  if (insertError || !inserted) {
    if (previous?.length) await supabase.from("documents").update({ is_current: true }).in("id", previous.map((p) => String(p.id)));
    await supabase.storage.from("documents").remove([path]);
    return { error: insertError?.message ?? "Could not record the document." };
  }

  await supabase.from("audit_log").insert({
    actor_id: profile.id, action: "Document uploaded", entity_type: "document",
    entity_id: String(inserted.id),
    metadata: { booking_id: bookingId, category, version, size_bytes: file.size, oversized },
  });
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export async function updateDocumentMeta(formData: FormData): Promise<CockpitState> {
  const profile = await actor();
  const documentId = String(formData.get("document_id") ?? "");
  const bookingId = String(formData.get("booking_id") ?? "");
  const category = String(formData.get("category") ?? "").trim();
  const remarks = String(formData.get("remarks") ?? "").trim() || null;
  if (!documentId) return { error: "Document is missing." };
  if (!bookingId) return { error: "Booking is missing." };
  if (!category) return { error: "Choose a category." };
  const supabase = createAdminClient();
  const { data: before } = await supabase.from("documents").select("category,remarks")
    .eq("id", documentId).eq("booking_id", bookingId).maybeSingle();
  if (!before) return { error: "Document not found for this booking." };
  const { error } = await supabase.from("documents").update({ category, remarks })
    .eq("id", documentId).eq("booking_id", bookingId);
  if (error) return { error: error.message };
  await supabase.from("audit_log").insert({
    actor_id: profile.id, action: "Document metadata updated", entity_type: "document",
    entity_id: documentId,
    metadata: { booking_id: bookingId, from_category: before.category, to_category: category, remarks },
  });
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export async function removeCockpitDocument(formData: FormData): Promise<CockpitState> {
  const profile = await actor();
  const documentId = String(formData.get("document_id") ?? "");
  const bookingId = String(formData.get("booking_id") ?? "");
  if (!documentId) return { error: "Document is missing." };
  if (!bookingId) return { error: "Booking is missing." };
  const supabase = createAdminClient();
  const { data: doc } = await supabase.from("documents").select("category")
    .eq("id", documentId).eq("booking_id", bookingId).maybeSingle();
  if (!doc) return { error: "Document not found for this booking." };
  const { error } = await supabase.from("documents").update({ is_current: false })
    .eq("id", documentId).eq("booking_id", bookingId);
  if (error) return { error: error.message };
  await supabase.from("audit_log").insert({
    actor_id: profile.id, action: "Document removed", entity_type: "document",
    entity_id: documentId, metadata: { booking_id: bookingId, category: doc.category },
  });
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export async function completeActivity(_state: CockpitState, formData: FormData): Promise<CockpitState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const activity = Number(formData.get("activity") ?? 0);
  if (!id || activity < 1 || activity > 8) return { error: "Invalid activity." };
  const supabase = createAdminClient();
  const stamp = new Date().toISOString();
  const patch: Record<string, unknown> = {};
  const text = (key: string) => String(formData.get(key) ?? "").trim();

  if (activity === 1) {
    const fullChassis = text("chassis_number").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const last4Input = text("chassis_last4").replace(/\D/g, "");
    const derivedLast4 = fullChassis.length >= 4 ? fullChassis.slice(-4) : last4Input;
    if (!/^[A-Z0-9]{10,20}$/.test(fullChassis) && !/^\d{4}$/.test(derivedLast4)) {
      return { error: "Enter the full Chassis Number (VIN) or last 4 digits." };
    }
    patch.state = "submitted";
    patch.manager_approved_at = stamp;
    patch.manager_approved_by = profile.id;
    if (fullChassis.length >= 10) patch.chassis_number = fullChassis;
    patch.chassis_last4 = derivedLast4;
    patch.status = "Receipts";
  } else if (activity === 2) {
    const ref = text("reference"), amount = text("amount");
    if (!ref || !amount) return { error: "Receipt reference and amount are required." };
    const paise = Math.round(Number(amount.replace(/[₹,\s]/g, "")) * 100);
    if (!Number.isFinite(paise)) return { error: "Invalid amount." };
    const { data: booking } = await supabase.from("bookings").select("total_due_paise,verified_paise").eq("id", id).maybeSingle();
    const verified = Number(booking?.verified_paise ?? 0) + paise;
    await supabase.from("receipts").insert({
      booking_id: id, reference: ref, received_on: text("received_on") || new Date().toISOString().slice(0, 10),
      amount_paise: paise, payment_mode: text("payment_mode") || "Other",
      mode_reference: text("mode_reference") || null, status: "verified", entered_by: profile.id,
    });
    patch.verified_paise = verified;
    patch.outstanding_paise = Math.max(0, Number(booking?.total_due_paise ?? 0) - verified);
    patch.status = "Accounts";
  } else if (activity === 3) {
    patch.accounts_cleared_at = stamp;
    patch.accounts_cleared_by = profile.id;
    patch.status = "Invoice";
  } else if (activity === 4) {
    patch.status = "RTO";
  } else if (activity === 5) {
    const number = text("passing_number");
    if (!number) return { error: "Passing number is required." };
    const file = formData.get("file") as File | null;
    let path = "";
    if (file && file.size > 0) {
      path = `${id}/work/rto-${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from("documents").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: true });
      if (error) return { error: error.message };
      await supabase.from("documents").update({ is_current: false }).eq("booking_id", id).eq("category", "RTO done document");
      await supabase.from("documents").insert({
        booking_id: id, category: "RTO done document", storage_path: path, version: 1,
        mime_type: file.type, size_bytes: file.size, compressed: true, is_current: true, approved: true,
        approved_at: stamp, uploaded_by: profile.id,
      });
    }
    patch.rto_passing_number = number;
    patch.rto_passing_date = text("passing_date") || null;
    patch.rto_passing_doc_path = path || null;
    patch.rto_done_doc_path = path || null;
    patch.rto_recorded_at = stamp;
    patch.rto_recorded_by = profile.id;
    patch.status = "PDI";
  } else if (activity === 6) {
    const technician = text("technician");
    if (!technician) return { error: "Technician name is required." };
    patch.technician_name = technician;
    patch.accessories_issued_at = stamp;
    patch.accessories_issued_by = profile.id;
    patch.pdi_ready_at = stamp;
    patch.status = "HSRP";
  } else if (activity === 7) {
    const order = text("hsrp_order_number");
    if (!order) return { error: "HSRP order number is required." };
    patch.hsrp_ordered_at = stamp;
    patch.hsrp_ordered_by = profile.id;
    patch.hsrp_order_number = order;
    patch.hsrp_received = true;
    patch.hsrp_received_at = stamp;
    patch.hsrp_by = profile.id;
    patch.status = "Delivery";
  } else if (activity === 8) {
    const date = text("delivered_on");
    if (!date) return { error: "Delivery date is required." };
    patch.delivered_at = new Date(`${date}T12:00:00+05:30`).toISOString();
    patch.delivered_by = profile.id;
    patch.status = "Delivered";
  }

  if (Object.keys(patch).length) {
    const { error } = await supabase.from("bookings").update(patch).eq("id", id);
    if (error) return { error: error.message };
  }
  const action = activity === 8 ? "Vehicle delivered" : `Completed ${activity}`;
  if (activity < 8) {
    const result = await advanceStage(supabase, id, activity + 1, action, profile.id, null);
    if (result.error) return { error: result.error };
  }
  await supabase.from("audit_log").insert({ actor_id: profile.id, action, entity_type: "booking", entity_id: id, metadata: { activity } });
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/queue");
  return { ok: true };
}

export async function advanceActivity(_state: CockpitState, formData: FormData): Promise<CockpitState> {
  void _state;
  const profile = await actor();
  const id = String(formData.get("booking_id") ?? "");
  const target = Number(formData.get("target") ?? 0);
  const action = String(formData.get("action") ?? "Activity completed");
  const supabase = createAdminClient();
  const result = await advanceStage(supabase, id, target, action, profile.id, null);
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/queue");
  return result.error ? { error: result.error } : { ok: true };
}

const EDITABLE_BOOKING_FIELDS = [
  "customer_name", "customer_mobile", "customer_email", "address", "city", "pincode",
  "booking_date", "branch", "business_line",
  "model", "colour", "chassis_number", "rto_passing_number", "hsrp_order_number",
  "finance_mode", "financier",
] as const;

export async function updateBookingDetails(formData: FormData): Promise<CockpitState> {
  const profile = await actor();
  if (!isPrivileged(profile)) {
    return { error: "Only Admin / Owner / CEO can edit booking details." };
  }
  const id = String(formData.get("booking_id") ?? "");
  if (!id) return { error: "Booking ID is missing." };

  const patch: Record<string, string | null> = {};
  for (const field of EDITABLE_BOOKING_FIELDS) {
    if (!formData.has(field)) continue;
    const raw = String(formData.get(field) ?? "").trim();
    if (field === "customer_mobile" && raw && !/^\d{10}$/.test(raw)) {
      return { error: "Mobile number must be 10 digits." };
    }
    if (field === "chassis_number") {
      const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
      patch.chassis_number = clean || null;
      if (clean.length >= 4) patch.chassis_last4 = clean.slice(-4);
      continue;
    }
    patch[field] = raw || null;
  }

  if (Object.keys(patch).length === 0) return { error: "No fields to update." };

  const supabase = createAdminClient();
  const { error } = await supabase.from("bookings").update(patch).eq("id", id);
  if (error) return { error: error.message };

  await supabase.from("audit_log").insert({
    actor_id: profile.id,
    action: "Booking details edited by admin",
    entity_type: "booking",
    entity_id: id,
    metadata: { updated_fields: Object.keys(patch) },
  });

  revalidatePath(`/bookings/${id}`);
  revalidatePath("/bookings");
  revalidatePath("/home");
  revalidatePath("/queue");
  return { ok: true };
}
