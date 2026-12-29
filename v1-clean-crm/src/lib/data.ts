import { createClient } from "./supabase/server";
import { fromPaise } from "./money";
import type { Booking } from "./types";
import { cached } from "./server-cache";

type Row = Record<string, unknown>;

function toBooking(row: Row): Booking {
  return {
    id: String(row.id),
    booking_number: String(row.booking_number),
    booking_date: String(row.booking_date).slice(0, 10),
    created_at: String(row.created_at),
    customer_name: String(row.customer_name),
    customer_mobile: String(row.customer_mobile),
    customer_email: row.customer_email ? String(row.customer_email) : null,
    model: String(row.model),
    colour: String(row.colour),
    branch: String(row.branch),
    business_line: String(row.business_line),
    sales_executive_id: row.sales_executive_id ? String(row.sales_executive_id) : null,
    financier: row.financier ? String(row.financier) : null,
    stage: Number(row.stage),
    status: String(row.status),
    state: String(row.state) as Booking["state"],
    totals: (row.totals as Record<string, string | number>) ?? {},
    total_due: fromPaise(Number(row.total_due_paise ?? 0)),
    verified: fromPaise(Number(row.verified_paise ?? 0)),
    outstanding: fromPaise(Number(row.outstanding_paise ?? 0)),
    manager_approved_at: row.manager_approved_at ? String(row.manager_approved_at) : null,
    accounts_cleared_at: row.accounts_cleared_at ? String(row.accounts_cleared_at) : null,
    fully_paid_at: row.fully_paid_at ? String(row.fully_paid_at) : null,
    invoice_ok_rto_at: row.invoice_ok_rto_at ? String(row.invoice_ok_rto_at) : null,
    invoice_ok_pdi_at: row.invoice_ok_pdi_at ? String(row.invoice_ok_pdi_at) : null,
    hsrp_received: Boolean(row.hsrp_received),
    hsrp_ordered_at: row.hsrp_ordered_at ? String(row.hsrp_ordered_at) : null,
    delivered_at: row.delivered_at ? String(row.delivered_at) : null,
    chassis_number: row.chassis_number ? String(row.chassis_number) : null,
    chassis_last4: row.chassis_last4 ? String(row.chassis_last4) : null,
    finance_mode: row.finance_mode ? String(row.finance_mode) : "cash",
    pan: row.pan ? String(row.pan) : null,
    address: row.address ? String(row.address) : null,
    city: row.city ? String(row.city) : null,
    pincode: row.pincode ? String(row.pincode) : null,
    tax_doc_number: row.tax_doc_number ? String(row.tax_doc_number) : null,
    tax_receipt_path: row.tax_receipt_path ? String(row.tax_receipt_path) : null,
    rto_done_doc_path: row.rto_done_doc_path ? String(row.rto_done_doc_path) : null,
    rto_passing_number: row.rto_passing_number ? String(row.rto_passing_number) : null,
    accessories_issued_at: row.accessories_issued_at ? String(row.accessories_issued_at) : null,
    technician_name: row.technician_name ? String(row.technician_name) : null,
    hsrp_order_number: row.hsrp_order_number ? String(row.hsrp_order_number) : null,
  };
}

export async function getBookings(stage?: number) {
  return cached(`bookings:${stage ?? "all"}`, 2000, async () => {
    const supabase = await createClient();
    let query = supabase.from("bookings").select("*").order("created_at", { ascending: false });
    if (stage) query = query.eq("stage", stage);
    const { data } = await query;
    return (data ?? []).map((r) => toBooking(r as Row));
  });
}

export type BookingFilters = {
  stage?: number;
  ownerId?: string;
  branch?: string;
  returned?: boolean;
  q?: string;
  sortKey?: string;
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
};

export async function getBookingsPage(filters: BookingFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, filters.pageSize ?? 50));
  const from = (page - 1) * pageSize;
  const supabase = await createClient();
  let query = supabase.from("bookings").select("*", { count: "exact" });
  if (filters.stage) query = query.eq("stage", filters.stage);
  if (filters.ownerId) query = query.eq("sales_executive_id", filters.ownerId);
  if (filters.branch && filters.branch !== "All branches") query = query.eq("branch", filters.branch);
  if (filters.returned) query = query.eq("status", "Returned");
  if (filters.q) {
    const safe = filters.q.replace(/[,()]/g, " ").trim();
    if (safe) query = query.or(`booking_number.ilike.%${safe}%,customer_name.ilike.%${safe}%,customer_mobile.ilike.%${safe}%,model.ilike.%${safe}%`);
  }
  const columns: Record<string, string> = {
    id: "booking_number", customer: "customer_name", model: "model", branch: "branch",
    stage: "stage", age: "created_at", due: "total_due_paise",
  };
  const column = filters.sortKey ? columns[filters.sortKey] ?? "booking_number" : "created_at";
  const ascending = filters.sortDir === "desc" ? false : column === "created_at" ? false : true;
  query = query.order(column, { ascending }).range(from, from + pageSize - 1);
  const { data, count, error } = await query;
  if (error) return { rows: [] as Booking[], total: 0, page, pageSize };
  return {
    rows: (data ?? []).map((r) => toBooking(r as Row)),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function getBooking(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("bookings").select("*").eq("id", id).maybeSingle();
  return data ? toBooking(data as Row) : null;
}

export async function getSummary() {
  const supabase = await createClient();
  const [stageRes, totalRes, readyRes, returnedRes, moneyRes] = await Promise.all([
    supabase.from("bookings").select("stage"),
    supabase.from("bookings").select("id", { count: "exact", head: true }),
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("stage", 8),
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "Returned"),
    supabase.from("bookings").select("total_due_paise,verified_paise"),
  ]);
  const counts: Record<number, number> = {};
  (stageRes.data ?? []).forEach((r) => { const n = Number(r.stage); counts[n] = (counts[n] ?? 0) + 1; });
  const outstandingPaise = (moneyRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.total_due_paise ?? 0) - Number(r.verified_paise ?? 0), 0
  );
  return {
    counts,
    total: totalRes.count ?? 0,
    ready: readyRes.count ?? 0,
    returned: returnedRes.count ?? 0,
    outstanding: fromPaise(outstandingPaise),
  };
}

export function deriveStats(bookings: Booking[]) {
  const counts: Record<number, number> = {};
  bookings.forEach((b) => { counts[b.stage] = (counts[b.stage] ?? 0) + 1; });
  const total = bookings.length;
  const ready = bookings.filter((b) => b.stage === 8).length;
  const returned = bookings.filter((b) => b.status === "Returned").length;
  const outstandingPaise = bookings.reduce(
    (sum, b) => sum + Number(b.total_due.replace(/[₹,\s]/g, "")) * 100 - Number(b.verified.replace(/[₹,\s]/g, "")) * 100,
    0
  );
  return { counts, total, ready, returned, outstanding: fromPaise(outstandingPaise) };
}
