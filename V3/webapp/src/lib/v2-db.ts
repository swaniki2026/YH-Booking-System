import { createAdminClient } from "@/lib/supabase/admin";
import { INITIAL_BRANCHES, INITIAL_CUSTOMERS, MODEL_MASTER, getClientFolderName, syncDocsForBookingType } from "@/lib/model-master";
import type { BookingRecord, BranchEntry, ModelMasterEntry } from "@/lib/types";

export const V2_BUCKET = "v2-documents";

export interface DbBookingRow {
  id: number;
  booking_no: string;
  rto_number: string | null;
  rto_date: string | null;
  payload: BookingRecord;
}

export interface DbBookingSummaryRow {
  id: number;
  booking_no: string;
  customer_name: string | null;
  phone: string | null;
  branch: string | null;
  model: string | null;
  chassis_no: string | null;
  accounts_ok: boolean | null;
  tax_paid: boolean | null;
}

export async function listV2BookingSummaries(query = ""): Promise<{
  source: "supabase" | "fallback";
  rows: DbBookingSummaryRow[];
}> {
  const q = query.trim();
  const admin = createAdminClient();
  if (!admin) {
    const lower = q.toLowerCase();
    const filtered = lower
      ? INITIAL_CUSTOMERS.filter(
          (c) =>
            `${c.name} ${c.middleName} ${c.lastName}`.toLowerCase().includes(lower) ||
            c.phone.includes(lower) ||
            c.bookingNo.toLowerCase().includes(lower)
        )
      : INITIAL_CUSTOMERS;
    return {
      source: "fallback",
      rows: filtered.map((c) => ({
        id: c.id,
        booking_no: c.bookingNo,
        customer_name: `${c.name} ${c.middleName} ${c.lastName}`.trim(),
        phone: c.phone,
        branch: c.branch,
        model: c.model,
        chassis_no: c.chassisNo,
        accounts_ok: c.approvals.accountsOk,
        tax_paid: c.approvals.taxPaid,
      })),
    };
  }

  try {
    let req = admin
      .from("v2_bookings")
      .select("id, booking_no, customer_name, phone, branch, model, chassis_no, accounts_ok, tax_paid")
      .order("id", { ascending: false });

    if (q) {
      const safe = q.replace(/[%_,]/g, "");
      if (safe) {
        req = req.or(`customer_name.ilike.%${safe}%,phone.ilike.%${safe}%,booking_no.ilike.%${safe}%`);
      }
    }

    const { data, error } = await req;
    if (error || !data) {
      return { source: "fallback", rows: [] };
    }
    return { source: "supabase", rows: data as DbBookingSummaryRow[] };
  } catch {
    return { source: "fallback", rows: [] };
  }
}

function normalizeBookingDocs(b: BookingRecord): BookingRecord {
  const bType = b.bookingType ?? "Normal";
  return {
    ...b,
    docs: syncDocsForBookingType(bType, Array.isArray(b.docs) ? b.docs : [], b.chassisNo || "PENDING"),
  };
}

export async function getV2BookingByIdOrNo(idOrNo: string): Promise<{
  source: "supabase" | "fallback";
  booking: BookingRecord | null;
}> {
  const admin = createAdminClient();
  if (!admin) {
    const found =
      INITIAL_CUSTOMERS.find(
        (x) => String(x.id) === idOrNo || x.bookingNo.toLowerCase() === idOrNo.toLowerCase()
      ) ?? null;
    return { source: "fallback", booking: found };
  }

  try {
    const isNumeric = /^\d+$/.test(idOrNo.trim());
    let query = admin
      .from("v2_bookings")
      .select("id, booking_no, rto_number, rto_date, payload");

    if (isNumeric) {
      query = query.eq("id", Number(idOrNo.trim()));
    } else {
      query = query.ilike("booking_no", idOrNo.trim());
    }

    const { data, error } = await query.maybeSingle();
    if (error || !data) {
      return { source: "supabase", booking: null };
    }
    return {
      source: "supabase",
      booking: normalizeBookingDocs({ ...(data.payload as BookingRecord), id: data.id }),
    };
  } catch {
    return { source: "fallback", booking: null };
  }
}

export async function listV2Bookings(): Promise<{ source: "supabase" | "fallback"; bookings: BookingRecord[] }> {
  const admin = createAdminClient();
  if (!admin) return { source: "fallback", bookings: INITIAL_CUSTOMERS };

  try {
    const { data, error } = await admin
      .from("v2_bookings")
      .select("id, booking_no, rto_number, rto_date, payload")
      .order("id", { ascending: true });

    if (error) {
      return { source: "fallback", bookings: INITIAL_CUSTOMERS };
    }

    if (!data || data.length === 0) {
      // Seed initial V2 demo bookings into Supabase on first run
      const rows = INITIAL_CUSTOMERS.map((c) => ({
        booking_no: c.bookingNo,
        customer_name: `${c.name} ${c.middleName} ${c.lastName}`.trim(),
        phone: c.phone,
        branch: c.branch,
        model: c.model,
        chassis_no: c.chassisNo,
        accounts_ok: c.approvals.accountsOk,
        tax_paid: c.approvals.taxPaid,
        payload: c,
      }));
      await admin.from("v2_bookings").upsert(rows, { onConflict: "booking_no" });
      return { source: "supabase", bookings: INITIAL_CUSTOMERS };
    }

    const bookings = (data as DbBookingRow[]).map((r) =>
      normalizeBookingDocs({
        ...r.payload,
        id: r.id,
      })
    );
    return { source: "supabase", bookings };
  } catch {
    return { source: "fallback", bookings: INITIAL_CUSTOMERS };
  }
}

export async function updateV2BookingApprovals(
  bookingNo: string,
  approvals: BookingRecord["approvals"]
): Promise<{ source: "supabase" | "fallback"; ok: boolean }> {
  const admin = createAdminClient();
  if (!admin) return { source: "fallback", ok: false };

  try {
    const { data, error: fetchErr } = await admin
      .from("v2_bookings")
      .select("id, payload")
      .eq("booking_no", bookingNo)
      .maybeSingle();

    if (fetchErr || !data) return { source: "supabase", ok: false };

    const mergedPayload = {
      ...(data.payload as BookingRecord),
      approvals,
    };

    const { error: updErr } = await admin
      .from("v2_bookings")
      .update({
        accounts_ok: Boolean(approvals.accountsOk),
        tax_paid: Boolean(approvals.taxPaid),
        payload: mergedPayload,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);

    return { source: "supabase", ok: !updErr };
  } catch {
    return { source: "fallback", ok: false };
  }
}

function stripHeavyDataUrls(record: BookingRecord): BookingRecord {
  return {
    ...record,
    docs: (record.docs || []).map(({ dataUrl: _omit, ...rest }) => rest),
    receipts: (record.receipts || []).map(({ dataUrl: _omit, ...rest }) => rest),
  };
}

export async function upsertV2Booking(record: BookingRecord): Promise<{ source: "supabase" | "fallback"; booking: BookingRecord }> {
  const admin = createAdminClient();
  if (!admin) return { source: "fallback", booking: record };

  try {
    // Move any inline base64 document data into object storage (Supabase Storage today, Cloudflare R2 next)
    // so Postgres rows stay ~6 KB instead of 3.5+ MB.
    const docsWithDataUrl = (record.docs || []).filter((d) => Boolean(d.dataUrl && d.dataUrl.includes(",")));
    const rcptsWithDataUrl = (record.receipts || [])
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => Boolean(r.dataUrl && r.dataUrl.includes(",")));

    if (docsWithDataUrl.length > 0 || rcptsWithDataUrl.length > 0) {
      await Promise.allSettled([
        ...docsWithDataUrl.map(async (d) => {
          const uploaded = await uploadV2DocumentDataUrl(record, d.filename, d.dataUrl!, { skipSignedUrl: true });
          if (uploaded?.storagePath) d.storagePath = uploaded.storagePath;
        }),
        ...rcptsWithDataUrl.map(async ({ r, i }) => {
          const isPdf = (r.dataUrl || "").startsWith("data:application/pdf");
          const fname = `RECEIPT_${(r.receiptNo || `R${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, "")}.${isPdf ? "pdf" : "jpg"}`;
          const uploaded = await uploadV2DocumentDataUrl(record, fname, r.dataUrl!, { skipSignedUrl: true });
          if (uploaded?.storagePath) r.storagePath = uploaded.storagePath;
        }),
      ]);
    }

    const slimRecord = stripHeavyDataUrls(record);
    const row = {
      booking_no: slimRecord.bookingNo,
      customer_name: `${slimRecord.name} ${slimRecord.middleName} ${slimRecord.lastName}`.trim(),
      phone: slimRecord.phone,
      branch: slimRecord.branch,
      model: slimRecord.model,
      chassis_no: slimRecord.chassisNo,
      accounts_ok: slimRecord.approvals.accountsOk,
      tax_paid: slimRecord.approvals.taxPaid,
      payload: slimRecord,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await admin
      .from("v2_bookings")
      .upsert(row, { onConflict: "booking_no" })
      .select("id, payload")
      .single();

    if (error || !data) return { source: "fallback", booking: record };
    return { source: "supabase", booking: { ...(data.payload as BookingRecord), id: data.id } };
  } catch {
    return { source: "fallback", booking: record };
  }
}

export async function listV2Models(): Promise<{ source: "supabase" | "fallback"; models: Record<string, ModelMasterEntry> }> {
  const admin = createAdminClient();
  if (!admin) return { source: "fallback", models: MODEL_MASTER };

  try {
    const { data, error } = await admin.from("v2_model_master").select("code, payload");
    if (error) return { source: "fallback", models: MODEL_MASTER };

    if (!data || data.length === 0) {
      const rows = Object.values(MODEL_MASTER).map((m) => ({
        code: m.code,
        name: m.name,
        active: m.active,
        payload: m,
      }));
      await admin.from("v2_model_master").upsert(rows, { onConflict: "code" });
      return { source: "supabase", models: MODEL_MASTER };
    }

    const map: Record<string, ModelMasterEntry> = {};
    for (const r of data) {
      map[String(r.code)] = r.payload as ModelMasterEntry;
    }
    return { source: "supabase", models: map };
  } catch {
    return { source: "fallback", models: MODEL_MASTER };
  }
}

export async function upsertV2Model(entry: ModelMasterEntry): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    const { error } = await admin.from("v2_model_master").upsert(
      {
        code: entry.code,
        name: entry.name,
        active: entry.active,
        payload: entry,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "code" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteV2Model(code: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    const { error } = await admin.from("v2_model_master").delete().eq("code", code);
    return !error;
  } catch {
    return false;
  }
}

export async function listV2Branches(): Promise<{ source: "supabase" | "fallback"; branches: Record<string, BranchEntry> }> {
  const admin = createAdminClient();
  if (!admin) return { source: "fallback", branches: INITIAL_BRANCHES };

  try {
    const { data, error } = await admin.from("v2_branches").select("code, payload");
    if (error) return { source: "fallback", branches: INITIAL_BRANCHES };

    if (!data || data.length === 0) {
      const rows = Object.values(INITIAL_BRANCHES).map((b) => ({
        code: b.code,
        name: b.name,
        active: b.active,
        payload: b,
      }));
      await admin.from("v2_branches").upsert(rows, { onConflict: "code" });
      return { source: "supabase", branches: INITIAL_BRANCHES };
    }

    const map: Record<string, BranchEntry> = {};
    for (const r of data) {
      map[String(r.code)] = r.payload as BranchEntry;
    }
    return { source: "supabase", branches: map };
  } catch {
    return { source: "fallback", branches: INITIAL_BRANCHES };
  }
}

export async function upsertV2Branch(entry: BranchEntry): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    const { error } = await admin.from("v2_branches").upsert(
      {
        code: entry.code,
        name: entry.name,
        active: entry.active,
        payload: entry,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "code" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteV2Branch(code: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    const { error } = await admin.from("v2_branches").delete().eq("code", code);
    return !error;
  } catch {
    return false;
  }
}

let bucketVerified = false;

export async function ensureV2Bucket() {
  const admin = createAdminClient();
  if (!admin) return null;
  if (bucketVerified) return admin;
  try {
    const { data: buckets } = await admin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === V2_BUCKET)) {
      await admin.storage.createBucket(V2_BUCKET, {
        public: false,
        fileSizeLimit: 204800,
      });
    }
    bucketVerified = true;
    return admin;
  } catch {
    return null;
  }
}

export async function uploadV2DocumentDataUrl(
  booking: Pick<BookingRecord, "name" | "middleName" | "lastName" | "chassisNo">,
  filename: string,
  dataUrl: string,
  opts?: { skipSignedUrl?: boolean }
): Promise<{ storagePath: string; signedUrl: string } | null> {
  const admin = await ensureV2Bucket();
  if (!admin || !dataUrl.includes(",")) return null;

  try {
    const [meta, base64] = dataUrl.split(",", 2);
    const mimeMatch = meta.match(/^data:([^;]+);base64$/i);
    const contentType = mimeMatch?.[1] || "application/octet-stream";
    const buffer = Buffer.from(base64, "base64");
    const folder = getClientFolderName(booking);
    const storagePath = `${folder}/${filename}`;

    const { error } = await admin.storage.from(V2_BUCKET).upload(storagePath, buffer, {
      contentType,
      upsert: true,
    });
    if (error) return null;

    if (opts?.skipSignedUrl) {
      return { storagePath, signedUrl: "" };
    }

    const { data: signed } = await admin.storage.from(V2_BUCKET).createSignedUrl(storagePath, 3600);
    return { storagePath, signedUrl: signed?.signedUrl || "" };
  } catch {
    return null;
  }
}

export async function getSignedDocUrl(storagePath: string): Promise<string> {
  const admin = createAdminClient();
  if (!admin) return "";
  try {
    const { data } = await admin.storage.from(V2_BUCKET).createSignedUrl(storagePath, 3600);
    return data?.signedUrl || "";
  } catch {
    return "";
  }
}

export async function getSignedDocUrlsBatch(storagePaths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const unique = Array.from(new Set(storagePaths.filter(Boolean)));
  if (unique.length === 0) return out;
  const admin = createAdminClient();
  if (!admin) return out;
  try {
    const { data, error } = await admin.storage.from(V2_BUCKET).createSignedUrls(unique, 3600);
    if (error || !Array.isArray(data)) return out;
    for (const item of data) {
      if (item?.path && item?.signedUrl) {
        out[item.path] = item.signedUrl;
      }
    }
    return out;
  } catch {
    return out;
  }
}

const STAFF_PIN_PATH = "_config/staff-capture-pin.json";

export async function getStaffCapturePin(): Promise<string> {
  const fallback = (process.env.STAFF_CAPTURE_PIN || "2026").trim();
  const admin = createAdminClient();
  if (!admin) return fallback;
  try {
    const { data, error } = await admin.storage.from(V2_BUCKET).download(STAFF_PIN_PATH);
    if (error || !data) return fallback;
    const text = await data.text();
    const parsed = JSON.parse(text) as { pin?: string };
    const clean = (parsed.pin || "").trim();
    return clean.length >= 4 ? clean : fallback;
  } catch {
    return fallback;
  }
}

export async function setStaffCapturePin(pin: string): Promise<boolean> {
  const clean = pin.trim();
  if (!/^\d{4,8}$/.test(clean)) return false;
  const admin = createAdminClient();
  if (!admin) return false;
  try {
    await ensureV2Bucket();
    const buf = Buffer.from(JSON.stringify({ pin: clean, updatedAt: new Date().toISOString() }), "utf-8");
    const { error } = await admin.storage.from(V2_BUCKET).upload(STAFF_PIN_PATH, buf, {
      contentType: "application/json",
      upsert: true,
    });
    return !error;
  } catch {
    return false;
  }
}
