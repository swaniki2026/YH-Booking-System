import { NextRequest, NextResponse } from "next/server";
import {
  evaluateSmartKycAndRto,
  getClientFolderName,
  validateParivahanFilename,
} from "@/lib/model-master";
import { getSignedDocUrl, listV2Bookings } from "@/lib/v2-db";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { source, bookings } = await listV2Bookings();
  const c =
    bookings.find((x) => String(x.id) === id || x.bookingNo.toLowerCase() === id.toLowerCase()) ??
    bookings[0];

  const folderName = getClientFolderName(c);
  const kyc = evaluateSmartKycAndRto(c);

  const documents = await Promise.all(
    c.docs.map(async (d) => {
      const storagePath = `${folderName}/${d.filename}`;
      const signedUrl = d.uploaded ? await getSignedDocUrl(storagePath) : "";
      const nameErr = d.uploaded ? validateParivahanFilename(d.filename, d) : "";
      const ok = d.uploaded && d.sizeKB <= 300 && !d.lowQuality && nameErr === "";
      return {
        id: `${c.id}_${d.key}`,
        category: d.name,
        required: kyc.requiredKeys.has(d.key),
        parivahanName: d.filename,
        fileName: d.filename,
        storagePath,
        sizeKB: d.sizeKB,
        sizeKb: d.sizeKB,
        nomenclatureOk: nameErr === "",
        nomenclatureError: nameErr,
        vahanOk: d.uploaded ? d.sizeKB <= 300 : true,
        approved: ok,
        uploaded: d.uploaded,
        mimeType: d.ext === ".jpg" ? "image/jpeg" : "application/pdf",
        signedUrl,
      };
    })
  );

  const missingCategories = c.docs.filter((d) => kyc.requiredKeys.has(d.key) && !d.uploaded).map((d) => d.name);
  const oversizedCategories = c.docs.filter((d) => d.uploaded && d.sizeKB > 300).map((d) => d.name);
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
