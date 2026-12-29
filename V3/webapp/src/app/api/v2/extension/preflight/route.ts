import { NextRequest, NextResponse } from "next/server";
import {
  evaluateSmartKycAndRto,
  getClientFolderName,
  validateParivahanFilename,
} from "@/lib/model-master";
import { listV2Bookings } from "@/lib/v2-db";
import type { BookingRecord } from "@/lib/types";

function evaluateBookingPreflight(c: BookingRecord) {
  const folderName = getClientFolderName(c);
  const kyc = evaluateSmartKycAndRto(c);

  const missingDocs = c.docs.filter((d) => kyc.requiredKeys.has(d.key) && !d.uploaded).map((d) => d.name);
  const oversizedDocs = c.docs.filter((d) => d.uploaded && d.sizeKB > 200).map((d) => `${d.name} (${d.sizeKB} KB)`);
  const invalidNameDocs = c.docs
    .filter((d) => d.uploaded && validateParivahanFilename(d.filename, d) !== "")
    .map((d) => `${d.name}: ${d.filename}`);
  const blurryDocs = c.docs.filter((d) => d.uploaded && d.lowQuality).map((d) => d.name);
  const ocrMismatchDocs = c.docs.filter((d) => d.ocrMismatch).map((d) => `${d.name}: ${d.ocrMismatch}`);

  const checks = [
    {
      id: "accounts_gate",
      label: "Accounts 'OK for Passing' (Mandatory Gate)",
      status: c.approvals.accountsOk ? "green" : "red",
      detail: c.approvals.accountsOk ? "Approved by Accounts ID" : "Blocked: Accounts approval required",
    },
    {
      id: "required_docs",
      label: `Mandatory RTO Documents (${kyc.readyCount}/${kyc.requiredCount})`,
      status: missingDocs.length === 0 ? "green" : "red",
      detail: missingDocs.length === 0 ? "All mandatory docs uploaded" : `Missing: ${missingDocs.join(", ")}`,
    },
    {
      id: "size_limit",
      label: "200 KB Compression Limit",
      status: oversizedDocs.length === 0 ? "green" : "red",
      detail: oversizedDocs.length === 0 ? "All uploaded files <= 200 KB" : `Over 200 KB: ${oversizedDocs.join(", ")}`,
    },
    {
      id: "parivahan_names",
      label: "Parivahan Filename Nomenclature",
      status: invalidNameDocs.length === 0 ? "green" : "red",
      detail: invalidNameDocs.length === 0 ? `Folder: ${folderName}/` : `Invalid: ${invalidNameDocs.join(", ")}`,
    },
    {
      id: "legibility_ocr",
      label: "AI Guardian & Manager Gate",
      status: !kyc.requiresManagerOverride && blurryDocs.length === 0 && ocrMismatchDocs.length === 0 ? "green" : kyc.managerOverridden ? "green" : "red",
      detail: kyc.managerOverridden
        ? `Manager Approved (${c.approvals.managerWarningOverrideBy})`
        : kyc.warnings.length === 0
          ? "All scans legible & 2-proof address verified"
          : kyc.warnings.map((w) => w.message).join(" | "),
    },
  ];

  const allGreen = checks.every((chk) => chk.status === "green");

  return {
    bookingNo: c.bookingNo,
    bookingType: c.bookingType ?? "Normal",
    passingType: c.passingType ?? "MH-12",
    customerFullName: `${c.name} ${c.middleName} ${c.lastName}`.trim(),
    folderName,
    model: c.model,
    chassisNo: c.chassisNo,
    engineNo: c.engineNo,
    rtoCode: c.rtoCode,
    allGreen,
    checks,
    files: c.docs.map((d) => ({
      key: d.key,
      name: d.name,
      cat: d.catLabel,
      required: kyc.requiredKeys.has(d.key),
      filename: d.filename,
      storagePath: `${folderName}/${d.filename}`,
      uploaded: d.uploaded,
      sizeKB: d.sizeKB,
      lowQuality: d.lowQuality,
    })),
  };
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const { bookings } = await listV2Bookings();
  const list = bookings
    .filter((c) => {
      if (!q) return true;
      const full = `${c.name} ${c.middleName} ${c.lastName}`.toLowerCase();
      return (
        full.includes(q) ||
        c.phone.includes(q) ||
        c.bookingNo.toLowerCase().includes(q) ||
        c.chassisNo.toLowerCase().includes(q)
      );
    })
    .map(evaluateBookingPreflight);

  return NextResponse.json({
    ok: true,
    count: list.length,
    bookings: list,
  });
}
