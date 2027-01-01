import type { BookingRecord } from "@/lib/types";

export function normalizePhone10(raw?: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function normalizeVehicleId(raw?: string): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export function isRealVehicleId(raw?: string): boolean {
  const v = normalizeVehicleId(raw);
  if (v.length < 5) return false;
  if (["PENDING", "TBD", "TBA", "NA", "N/A", "NONE", "NULL", "00000"].includes(v)) return false;
  return true;
}

export function isActiveBooking(b: BookingRecord): boolean {
  const h = String(b.stageHistory || "").toLowerCase();
  if (h.includes("[cancelled]") || h.includes("status: cancelled")) return false;
  if ((b as unknown as { status?: string }).status?.toLowerCase() === "cancelled") return false;
  return true;
}

export interface DuplicateCheckResult {
  chassisConflict?: { bookingNo: string; name: string };
  engineConflict?: { bookingNo: string; name: string };
  phoneMatches: Array<{
    bookingNo: string;
    name: string;
    phone: string;
    email?: string;
    model: string;
    variant?: string;
    color?: string;
    branch?: string;
    salesExec?: string;
    bookingDate: string;
  }>;
  requiresSecondVehicleConfirm: boolean;
  exceedsTwoVehicleLimit: boolean;
  canCorporateOverride: boolean;
}

export function checkBookingDuplicates(
  candidate: {
    bookingNo?: string;
    phone?: string;
    chassisNo?: string;
    engineNo?: string;
    bookingType?: string;
  },
  existingBookings: BookingRecord[]
): DuplicateCheckResult {
  const selfNo = String(candidate.bookingNo || "").trim().toLowerCase();
  const others = existingBookings.filter(
    (b) => String(b.bookingNo || "").trim().toLowerCase() !== selfNo && isActiveBooking(b)
  );

  const ch = normalizeVehicleId(candidate.chassisNo);
  const en = normalizeVehicleId(candidate.engineNo);
  const ph = normalizePhone10(candidate.phone);

  let chassisConflict: DuplicateCheckResult["chassisConflict"];
  if (isRealVehicleId(ch)) {
    const hit = others.find((b) => isRealVehicleId(b.chassisNo) && normalizeVehicleId(b.chassisNo) === ch);
    if (hit) chassisConflict = { bookingNo: hit.bookingNo, name: hit.name };
  }

  let engineConflict: DuplicateCheckResult["engineConflict"];
  if (isRealVehicleId(en)) {
    const hit = others.find((b) => isRealVehicleId(b.engineNo) && normalizeVehicleId(b.engineNo) === en);
    if (hit) engineConflict = { bookingNo: hit.bookingNo, name: hit.name };
  }

  const phoneMatches =
    ph.length === 10
      ? others
          .filter((b) => normalizePhone10(b.phone) === ph)
          .map((b) => ({
            bookingNo: b.bookingNo,
            name: [b.name, b.middleName, b.lastName].filter(Boolean).join(" ").trim() || b.name,
            phone: b.phone,
            email: b.email || undefined,
            model: b.model || "Not selected yet",
            variant: b.variant || undefined,
            color: b.color || undefined,
            branch: b.branch || undefined,
            salesExec: b.salesExec || undefined,
            bookingDate: b.bookingDate,
          }))
      : [];

  const requiresSecondVehicleConfirm = phoneMatches.length === 1;
  const exceedsTwoVehicleLimit = phoneMatches.length >= 2;
  const canCorporateOverride = exceedsTwoVehicleLimit && candidate.bookingType === "Corporate";

  return {
    chassisConflict,
    engineConflict,
    phoneMatches,
    requiresSecondVehicleConfirm,
    exceedsTwoVehicleLimit,
    canCorporateOverride,
  };
}
