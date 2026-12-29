import { NextRequest, NextResponse } from "next/server";
import {
  evaluateSmartKycAndRto,
  getClientFolderName,
  validateParivahanFilename,
} from "@/lib/model-master";
import { getSignedDocUrlsBatch, getV2BookingByIdOrNo } from "@/lib/v2-db";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { source, booking: c } = await getV2BookingByIdOrNo(id);

  if (!c) {
    return NextResponse.json(
      { ok: false, source, error: `Booking "${id}" not found.` },
      { status: 404 }
    );
  }

  const folderName = getClientFolderName(c);
  const kyc = evaluateSmartKycAndRto(c);

  const uploadedPaths = c.docs
    .filter((d) => d.uploaded)
    .map((d) => `${folderName}/${d.filename}`);
  const signedMap = await getSignedDocUrlsBatch(uploadedPaths);

  const documents = c.docs.map((d) => {
    const storagePath = `${folderName}/${d.filename}`;
    const signedUrl = d.uploaded ? signedMap[storagePath] || "" : "";
    const nameErr = d.uploaded ? validateParivahanFilename(d.filename, d) : "";
    const ok = d.uploaded && d.sizeKB <= 200 && !d.lowQuality && nameErr === "";
    return {
      id: `${c.id}_${d.key}`,
      key: d.key,
      category: d.name,
      required: kyc.requiredKeys.has(d.key),
      parivahanName: d.filename,
      fileName: d.filename,
      storagePath,
      sizeKB: d.sizeKB,
      sizeKb: d.sizeKB,
      nomenclatureOk: nameErr === "",
      nomenclatureError: nameErr,
      vahanOk: d.uploaded ? d.sizeKB <= 200 : true,
      approved: ok,
      uploaded: d.uploaded,
      mimeType: /\.pdf$/i.test(d.filename) ? "application/pdf" : /\.(jpe?g)$/i.test(d.filename) ? "image/jpeg" : /\.png$/i.test(d.filename) ? "image/png" : d.ext === ".jpg" ? "image/jpeg" : "application/pdf",
      signedUrl,
    };
  });

  const missingCategories = c.docs.filter((d) => kyc.requiredKeys.has(d.key) && !d.uploaded).map((d) => d.name);
  const oversizedCategories = c.docs.filter((d) => d.uploaded && d.sizeKB > 200).map((d) => d.name);
  const invalidNameCategories = c.docs
    .filter((d) => d.uploaded && validateParivahanFilename(d.filename, d) !== "")
    .map((d) => d.name);
  const unapprovedCategories = c.docs.filter((d) => d.uploaded && d.lowQuality).map((d) => d.name);

  const readyForVahan =
    kyc.readyForRto &&
    oversizedCategories.length === 0 &&
    invalidNameCategories.length === 0 &&
    unapprovedCategories.length === 0;

  return NextResponse.json({
    ok: true,
    source,
    booking: {
      id: String(c.id),
      booking_number: c.bookingNo,
      booking_type: c.bookingType ?? "Normal",
      passing_type: c.passingType ?? "MH-12",
      customer_name: c.name,
      customer_surname: c.lastName,
      father_name: c.middleName || c.fatherHusbandName || "",
      customer_mobile: c.phone,
      customer_email: c.email,
      address: c.address,
      city: c.city,
      pincode: c.pinCode,
      model: c.model,
      colour: c.color,
      chassis_number: c.chassisNo,
      chassis_last4: c.chassisNo.slice(-4),
      engine_number: c.engineNo,
      finance_mode: c.financier && !/^(none|cash|self)/i.test(c.financier.trim()) ? "finance" : "cash",
      financier: c.financier,
      folderName,
    },
    vahanFields: {
      applicant_name: `${c.name} ${c.lastName}`.trim(),
      father_name: c.fatherHusbandName ?? c.middleName,
      mobile: c.phone,
      address: `${c.address}, ${c.city}`,
      pincode: c.pinCode,
      chassis_no: c.chassisNo,
      engine_no: c.engineNo,
      financier: c.financier,
      passing_type: c.passingType ?? "MH-12",
    },
    documents,
    preflight: {
      readyForVahan,
      accountsGateApproved: c.approvals.accountsOk,
      managerOverridden: kyc.managerOverridden,
      requiresManagerOverride: kyc.requiresManagerOverride,
      isBhOrCsd: kyc.isBhOrCsd,
      docsMergedOverridden: kyc.docsMergedOverridden,
      docsMergedOverrideBy: c.approvals.docsMergedOverrideBy || "",
      docsMergedOverrideAt: c.approvals.docsMergedOverrideAt || "",
      docsMergedOverrideNote: c.approvals.docsMergedOverrideNote || "",
      mandatoryCount: kyc.requiredCount,
      presentCount: kyc.readyCount,
      missingCategories,
      oversizedCategories,
      invalidNameCategories,
      unapprovedCategories,
      missingDocs: missingCategories,
      oversizedDocs: oversizedCategories,
      unapprovedDocs: unapprovedCategories,
    },
  });
}
