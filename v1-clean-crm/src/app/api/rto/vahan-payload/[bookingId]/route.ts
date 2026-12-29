import { NextRequest, NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { validateParivahanFilename } from "@/lib/parivahan-naming";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAGES } from "@/lib/types";

const MANDATORY_RTO_DOCS = [
  "Form 21",
  "Sales invoice",
  "Insurance",
  "Aadhaar / identity proof",
  "PAN card",
  "Chassis pencil print",
] as const;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ bookingId: string }> }
) {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { bookingId } = await context.params;
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const [{ data: booking, error: bookingError }, { data: docs, error: docsError }] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id,booking_number,booking_date,branch,business_line,stage,status,customer_name,customer_surname,father_name,customer_mobile,customer_email,address,city,pincode,age,model,colour,chassis_number,chassis_last4,finance_mode,financier,rto_passing_number,tax_doc_number,hsrp_order_number"
      )
      .eq("id", bookingId)
      .maybeSingle(),
    supabase
      .from("documents")
      .select("id,category,storage_path,mime_type,size_bytes,approved,remarks,version")
      .eq("booking_id", bookingId)
      .eq("is_current", true)
      .order("category", { ascending: true }),
  ]);

  if (bookingError) {
    return NextResponse.json({ error: bookingError.message }, { status: 500 });
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  if (docsError) {
    return NextResponse.json({ error: docsError.message }, { status: 500 });
  }

  const bookingNumber = String(booking.booking_number);

  const documents = await Promise.all(
    (docs ?? []).map(async (d) => {
      const { data: signed } = await supabase.storage
        .from("documents")
        .createSignedUrl(String(d.storage_path), 900);
      const sizeBytes = Number(d.size_bytes ?? 0);
      const rawName = String(d.storage_path).split("/").pop() || `${d.category}.pdf`;
      // Strip storage prefix "<version>-<timestamp>-" if present for display/nomenclature check
      const cleanName = rawName.replace(/^\d+-\d+-/, "");
      const category = String(d.category);
      const nameCheck = validateParivahanFilename(cleanName, category, bookingNumber);
      return {
        id: String(d.id),
        category,
        fileName: cleanName,
        mimeType: String(d.mime_type || "application/octet-stream"),
        sizeBytes,
        sizeKb: Math.round(sizeBytes / 1024),
        vahanOk: sizeBytes <= 300 * 1024,
        nomenclatureOk: nameCheck.ok,
        nomenclatureError: nameCheck.ok ? null : nameCheck.error,
        approved: Boolean(d.approved),
        remarks: d.remarks ? String(d.remarks) : null,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  const byCat = new Map(documents.map((d) => [d.category, d]));
  const missingCategories = MANDATORY_RTO_DOCS.filter((c) => !byCat.has(c));
  const unapprovedCategories = MANDATORY_RTO_DOCS.filter((c) => {
    const doc = byCat.get(c);
    return doc && !doc.approved;
  });
  const oversizedCategories = documents.filter((d) => !d.vahanOk).map((d) => d.category);
  const invalidNameCategories = documents
    .filter((d) => !d.nomenclatureOk)
    .map((d) => ({ category: d.category, error: d.nomenclatureError ?? "Invalid filename" }));

  const readyForVahan =
    missingCategories.length === 0 &&
    unapprovedCategories.length === 0 &&
    oversizedCategories.length === 0 &&
    invalidNameCategories.length === 0;

  return NextResponse.json({
    ok: true,
    booking: {
      id: String(booking.id),
      booking_number: bookingNumber,
      booking_date: String(booking.booking_date ?? ""),
      branch: String(booking.branch ?? ""),
      business_line: String(booking.business_line ?? ""),
      stage: Number(booking.stage ?? 1),
      stage_label: STAGES[Number(booking.stage ?? 1) - 1]?.label ?? String(booking.status ?? ""),
      status: String(booking.status ?? ""),
      customer_name: String(booking.customer_name ?? ""),
      customer_surname: String(booking.customer_surname ?? ""),
      father_name: String(booking.father_name ?? ""),
      customer_mobile: String(booking.customer_mobile ?? ""),
      customer_email: String(booking.customer_email ?? ""),
      address: String(booking.address ?? ""),
      city: String(booking.city ?? ""),
      pincode: String(booking.pincode ?? ""),
      age: booking.age ? String(booking.age) : "",
      pan: "",
      model: String(booking.model ?? ""),
      colour: String(booking.colour ?? ""),
      chassis_number: String(booking.chassis_number ?? ""),
      chassis_last4: String(booking.chassis_last4 ?? ""),
      finance_mode: String(booking.finance_mode ?? "cash"),
      financier: String(booking.financier ?? ""),
      rto_passing_number: String(booking.rto_passing_number ?? ""),
      tax_doc_number: String(booking.tax_doc_number ?? ""),
      hsrp_order_number: String(booking.hsrp_order_number ?? ""),
    },
    documents,
    preflight: {
      mandatoryCategories: [...MANDATORY_RTO_DOCS],
      presentCount: MANDATORY_RTO_DOCS.length - missingCategories.length,
      mandatoryCount: MANDATORY_RTO_DOCS.length,
      missingCategories,
      unapprovedCategories,
      oversizedCategories,
      invalidNameCategories,
      readyForVahan,
    },
  });
}
