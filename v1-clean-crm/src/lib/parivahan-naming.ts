export type ParivahanNamingRule = {
  prefix: string;
  allowedExts: string[];
  exampleRef: string;
};

export const PARIVAHAN_DOC_RULES: Record<string, ParivahanNamingRule> = {
  "Booking form": { prefix: "BOOKING_FORM_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "9876543210" },
  "PAN card": { prefix: "PAN_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "ABCDE1234F" },
  "Aadhaar / identity proof": { prefix: "AADHAAR_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "9876543210" },
  "Aadhaar card": { prefix: "AADHAAR_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "9876543210" },
  "Electricity bill": { prefix: "ELECTRICITY_BILL_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "9876543210" },
  "Water bill": { prefix: "WATER_BILL_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "9876543210" },
  "Receipt scan": { prefix: "RECEIPT_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "Chassis pencil print": { prefix: "CHASSIS_PRINT_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "Sales invoice": { prefix: "SALES_INVOICE_", allowedExts: ["pdf"], exampleRef: "YH260001" },
  "Insurance": { prefix: "INSURANCE_", allowedExts: ["pdf"], exampleRef: "YH260001" },
  "Form 21": { prefix: "FORM_21_", allowedExts: ["pdf"], exampleRef: "YH260001" },
  "Accessories invoice": { prefix: "ACCESSORIES_INV_", allowedExts: ["pdf"], exampleRef: "YH260001" },
  "Tax payment evidence": { prefix: "TAX_PAYMENT_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "Tax payment": { prefix: "TAX_PAYMENT_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "Tax receipt": { prefix: "TAX_RECEIPT_", allowedExts: ["pdf", "jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "RTO done document": { prefix: "RTO_DONE_", allowedExts: ["pdf"], exampleRef: "YH260001" },
  "RTO completion document": { prefix: "RTO_DONE_", allowedExts: ["pdf"], exampleRef: "YH260001" },
  "HSRP front photo": { prefix: "HSRP_FRONT_", allowedExts: ["jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "HSRP back photo": { prefix: "HSRP_BACK_", allowedExts: ["jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "Number plate photo": { prefix: "HSRP_FRONT_", allowedExts: ["jpg", "jpeg", "png"], exampleRef: "YH260001" },
  "Passing Over": { prefix: "PASSING_OVER_", allowedExts: ["pdf"], exampleRef: "YH260001" },
};

const MAX_FILENAME_LENGTH = 50;

export function getParivahanRule(category: string): ParivahanNamingRule {
  return (
    PARIVAHAN_DOC_RULES[category] ?? {
      prefix: `${category.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "")}_`,
      allowedExts: ["pdf", "jpg", "jpeg", "png"],
      exampleRef: "YH260001",
    }
  );
}

export function suggestParivahanFilename(category: string, refHint?: string, extOverride?: string): string {
  const rule = getParivahanRule(category);
  const cleanRef = (refHint ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "");
  const ref = cleanRef.length >= 3 ? cleanRef : rule.exampleRef;
  const ext = extOverride && rule.allowedExts.includes(extOverride.toLowerCase())
    ? extOverride.toLowerCase()
    : rule.allowedExts[0];
  return `${rule.prefix}${ref}.${ext}`;
}

export type FilenameValidationResult =
  | { ok: true }
  | { ok: false; error: string; suggestion: string };

export function validateParivahanFilename(
  fileName: string,
  category: string,
  refHint?: string
): FilenameValidationResult {
  const rule = getParivahanRule(category);
  const trimmed = fileName.trim();
  const dotIdx = trimmed.lastIndexOf(".");
  const ext = dotIdx > 0 ? trimmed.slice(dotIdx + 1).toLowerCase() : "";
  const suggestion = suggestParivahanFilename(category, refHint, ext || undefined);

  if (!trimmed || dotIdx <= 0) {
    return {
      ok: false,
      error: `Missing file extension. Rename file to: ${suggestion}`,
      suggestion,
    };
  }

  if (trimmed.length > MAX_FILENAME_LENGTH) {
    return {
      ok: false,
      error: `Filename exceeds Parivahan's ${MAX_FILENAME_LENGTH}-character limit (${trimmed.length} chars). Rename to: ${suggestion}`,
      suggestion,
    };
  }

  const stem = trimmed.slice(0, dotIdx);
  if (/\s/.test(trimmed) || !/^[A-Za-z0-9_-]+$/.test(stem)) {
    return {
      ok: false,
      error: `Parivahan does not allow spaces or special characters in filenames. Rename to: ${suggestion}`,
      suggestion,
    };
  }

  if (!rule.allowedExts.includes(ext)) {
    return {
      ok: false,
      error: `Invalid format (.${ext}). Allowed: ${rule.allowedExts.map((e) => `.${e}`).join(", ")}. Rename to: ${suggestion}`,
      suggestion,
    };
  }

  if (!stem.toUpperCase().startsWith(rule.prefix)) {
    return {
      ok: false,
      error: `Filename must start with "${rule.prefix}". Rename your file to: ${suggestion}`,
      suggestion,
    };
  }

  const suffix = stem.slice(rule.prefix.length);
  if (suffix.length < 3) {
    return {
      ok: false,
      error: `Add a reference after "${rule.prefix}" (at least 3 characters, e.g. booking no. or mobile). Rename to: ${suggestion}`,
      suggestion,
    };
  }

  return { ok: true };
}
