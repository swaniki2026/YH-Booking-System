import { createAdminClient } from "@/lib/supabase/admin";
import { INITIAL_BRANCHES, INITIAL_CUSTOMERS, MODEL_MASTER, getClientFolderName } from "@/lib/model-master";
import type { BookingRecord, BranchEntry, ModelMasterEntry } from "@/lib/types";

export const V2_BUCKET = "v2-documents";

export interface DbBookingRow {
  id: number;
  booking_no: string;
  rto_number: string | null;
  rto_date: string | null;
  payload: BookingRecord;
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

    const bookings = (data as DbBookingRow[]).map((r) => ({
      ...r.payload,
      id: r.id,
    }));
    return { source: "supabase", bookings };
  } catch {
    return { source: "fallback", bookings: INITIAL_CUSTOMERS };
  }
}

export async function upsertV2Booking(record: BookingRecord): Promise<{ source: "supabase" | "fallback"; booking: BookingRecord }> {
  const admin = createAdminClient();
  if (!admin) return { source: "fallback", booking: record };

  try {
    const row = {
      booking_no: record.bookingNo,
      customer_name: `${record.name} ${record.middleName} ${record.lastName}`.trim(),
      phone: record.phone,
      branch: record.branch,
      model: record.model,
      chassis_no: record.chassisNo,
      accounts_ok: record.approvals.accountsOk,
      tax_paid: record.approvals.taxPaid,
      payload: record,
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

export async function ensureV2Bucket() {
  const admin = createAdminClient();
  if (!admin) return null;
  try {
    const { data: buckets } = await admin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === V2_BUCKET)) {
      await admin.storage.createBucket(V2_BUCKET, {
        public: false,
        fileSizeLimit: 307200,
      });
    }
    return admin;
  } catch {
    return null;
  }
}

export async function uploadV2DocumentDataUrl(
  booking: Pick<BookingRecord, "name" | "middleName" | "lastName" | "chassisNo">,
  filename: string,
  dataUrl: string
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
