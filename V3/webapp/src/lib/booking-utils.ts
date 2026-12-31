/**
 * Lightweight pure helpers extracted from the 5,000+ line model-master.ts
 * so client tabs and pages don't bundle static seed data just for formatting/checks.
 */

export function todayDDMMYYYY(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function formatDateDDMMYYYY(raw?: string | null): string {
  const s = (raw || "").trim();
  if (!s) return "";
  // Convert YYYY-MM-DD to DD-MM-YYYY
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  return s;
}

export function toISODate(raw?: string | null): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "";
}

export function isCashBooking(financier?: string | null): boolean {
  const f = (financier || "").trim().toLowerCase();
  return !f || f === "cash" || f === "self" || f === "cash / self" || f === "na" || f === "none";
}
