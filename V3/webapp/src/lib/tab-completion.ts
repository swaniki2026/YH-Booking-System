import type { AccessoryItem, BookingRecord } from "./types";
import { evaluateSmartKycAndRto } from "./model-master";

export interface TabCompletionState {
  customerDone: boolean;
  modelDone: boolean;
  receiptsDone: boolean;
  vaultDone: boolean;
  pdiDone: boolean;
  hsrpDone: boolean;
  rsaRequired: boolean;
  ewRequired: boolean;
  accBillRequired: boolean;
  stageIndex: number;
}

export function computeTabCompletion(
  booking: BookingRecord,
  accessories: AccessoryItem[]
): TabCompletionState {
  const valOf = (key: string) => booking.pricing.find((p) => p.key === key)?.val ?? 0;

  const customerDone = Boolean(
    booking.passingType &&
      booking.bookingType &&
      booking.name?.trim() &&
      booking.lastName?.trim() &&
      booking.address?.trim() &&
      (booking.phone || "").replace(/\D/g, "").length === 10 &&
      (booking.pinCode || "").replace(/\D/g, "").length === 6 &&
      Number(booking.age) > 0 &&
      booking.nominee?.trim() &&
      booking.nomineeRelationship?.trim()
  );

  const modelDone = Boolean(booking.model?.trim() && booking.color?.trim());

  const receiptsDone = Boolean(
    booking.receipts.length > 0 &&
      booking.approvals.passingOk &&
      booking.approvals.accountsOk
  );

  const kycEval = evaluateSmartKycAndRto(booking);
  const allReqDocsDone =
    kycEval.requiredCount === 0 ||
    kycEval.readyCount >= kycEval.requiredCount ||
    Boolean(booking.approvals.docsMergedOverrideBy);
  const vaultDone = Boolean(allReqDocsDone && booking.approvals.parivahanSubmittedAt);

  // Conditional mandatory proofs in Tab 5 (PDI)
  const rsaRequired = Boolean(booking.rsaSelected ?? valOf("rsa") > 0);
  const ewRequired = Boolean(booking.ewSelected ?? valOf("ew") > 0);
  const accBillRequired = accessories.some((a) => a.checked);

  const hasDoc = (k: string) => Boolean(booking.docs.find((d) => d.key === k)?.uploaded);
  const pdiDone = Boolean(
    (!rsaRequired || hasDoc("rsa_doc")) &&
      (!ewRequired || hasDoc("ew_doc")) &&
      (!accBillRequired || hasDoc("acc_bill"))
  );

  const hsrpDone = Boolean(
    booking.approvals.taxPaid &&
      hasDoc("tax") &&
      (booking.hsrpPlateNumber || "").trim() &&
      hasDoc("disha_pic") &&
      hasDoc("hsrp")
  );

  // Top Stage Bar index (0..5)
  let stageIndex = 0;
  if (customerDone && modelDone) stageIndex = 1;
  if (booking.receipts.length > 0 && kycEval.readyCount > 0) stageIndex = 1;
  if (booking.approvals.passingOk && booking.approvals.accountsOk) stageIndex = 2;
  if (booking.approvals.accountsOk && (booking.approvals.parivahanSubmittedAt || booking.approvals.taxPaid)) stageIndex = 3;
  if (booking.approvals.accountsOk && (booking.approvals.hsrpOrdered || hasDoc("disha_pic"))) stageIndex = 4;
  if (booking.approvals.accountsOk && (booking.approvals.hsrpRecdDate || hasDoc("hsrp"))) stageIndex = 5;
  if (typeof booking.overrideStage === "number") {
    const capped = booking.approvals.accountsOk ? booking.overrideStage : Math.min(2, booking.overrideStage);
    stageIndex = Math.max(stageIndex, capped);
  }

  return {
    customerDone,
    modelDone,
    receiptsDone,
    vaultDone,
    pdiDone,
    hsrpDone,
    rsaRequired,
    ewRequired,
    accBillRequired,
    stageIndex,
  };
}
