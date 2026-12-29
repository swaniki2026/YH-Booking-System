import type {
  AccessoryItem,
  BookingRecord,
  BookingType,
  BranchEntry,
  DocCategory,
  DocumentItem,
  ModelMasterEntry,
} from "./types";

export const INITIAL_BRANCHES: Record<string, BranchEntry> = {
  WAKAD: {
    code: "WAKAD",
    name: "Wakad Main",
    city: "Pune",
    primaryRto: "MH-12 / MH-14",
    segment: "RedWing + BigWing",
    active: true,
  },
  BUND: {
    code: "BUND",
    name: "Bund Garden",
    city: "Pune",
    primaryRto: "MH-12",
    segment: "BigWing Premium",
    active: true,
  },
  BANER: {
    code: "BANER",
    name: "Baner",
    city: "Pune",
    primaryRto: "MH-12 / MH-14",
    segment: "RedWing",
    active: true,
  },
};

// Sourced from Enquiry CRM - Suyash (seed-honda-catalog.ts + schema.prisma) with CSD placeholder
export const MODEL_MASTER: Record<string, ModelMasterEntry> = {
  Act110: {
    code: "Act110",
    name: "Activa 110",
    group: "Scooters",
    segment: "RedWing",
    cc: "110 cc",
    exShowroom: 76684,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 6500,
    rtoInd: 12000,
    rtoComp: 36000,
    rtoBh: 4000,
    std: 2150,
    opt: 0,
    ew: 2200,
    ceramic: 1500,
    rsa: 1200,
    helmets: 1200,
    hypo: 500,
    colors: ["Pearl Siren Blue", "Matte Axis Gray", "Pearl Precious White", "Rebel Red Metallic", "Black"],
    downpayment: 22000,
    emi24: 3420,
    emi36: 2480,
    emi48: 1990,
    active: true,
  },
  ACT125: {
    code: "ACT125",
    name: "Activa 125",
    group: "Scooters",
    segment: "RedWing",
    cc: "125 cc",
    exShowroom: 84000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 6900,
    rtoInd: 13200,
    rtoComp: 37500,
    rtoBh: 4500,
    std: 2150,
    opt: 1200,
    ew: 2400,
    ceramic: 1500,
    rsa: 1200,
    helmets: 1200,
    hypo: 500,
    colors: ["Pearl Night Black", "Heavy Grey", "Rebel Red", "Pearl Precious White"],
    downpayment: 25000,
    emi24: 3790,
    emi36: 2710,
    emi48: 2150,
    active: true,
  },
  DIO110: {
    code: "DIO110",
    name: "Dio 110",
    group: "Scooters",
    segment: "RedWing",
    cc: "110 cc",
    exShowroom: 73200,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 6200,
    rtoInd: 11500,
    rtoComp: 34000,
    rtoBh: 3800,
    std: 2150,
    opt: 0,
    ew: 2100,
    ceramic: 1500,
    rsa: 1200,
    helmets: 1200,
    hypo: 500,
    colors: ["Matte Marvel Blue", "Sports Red", "Pearl Igneous Black"],
    downpayment: 20000,
    emi24: 3250,
    emi36: 2350,
    emi48: 1880,
    active: true,
  },
  SHN100: {
    code: "SHN100",
    name: "Shine 100",
    group: "Motorcycles",
    segment: "RedWing",
    cc: "100 cc",
    exShowroom: 66900,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 5900,
    rtoInd: 10370,
    rtoComp: 31000,
    rtoBh: 3400,
    std: 1800,
    opt: 0,
    ew: 1900,
    ceramic: 0,
    rsa: 1200,
    helmets: 1000,
    hypo: 500,
    colors: ["Blue with Black", "Gray with Black", "Green with Black", "Orange with Black"],
    downpayment: 18000,
    emi24: 2980,
    emi36: 2140,
    emi48: 1710,
    active: true,
  },
  SH125: {
    code: "SH125",
    name: "Shine 125",
    group: "Motorcycles",
    segment: "RedWing",
    cc: "125 cc",
    exShowroom: 82000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 6800,
    rtoInd: 12800,
    rtoComp: 36500,
    rtoBh: 4300,
    std: 1800,
    opt: 1200,
    ew: 2200,
    ceramic: 0,
    rsa: 1500,
    helmets: 1000,
    hypo: 500,
    colors: ["Pearl Igneous Black", "Geny Gray Metallic", "Rebel Red Metallic", "Decent Blue Metallic"],
    downpayment: 22000,
    emi24: 3610,
    emi36: 2590,
    emi48: 2060,
    active: true,
  },
  SP125: {
    code: "SP125",
    name: "SP 125",
    group: "Motorcycles",
    segment: "RedWing",
    cc: "125 cc",
    exShowroom: 88000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 7200,
    rtoInd: 13500,
    rtoComp: 38000,
    rtoBh: 4600,
    std: 2000,
    opt: 1500,
    ew: 2500,
    ceramic: 0,
    rsa: 1500,
    helmets: 1200,
    hypo: 500,
    colors: ["Black", "Imperial Red Metallic", "Matte Axis Gray", "Pearl Siren Blue"],
    downpayment: 24000,
    emi24: 3890,
    emi36: 2790,
    emi48: 2210,
    active: true,
  },
  UNICORN: {
    code: "UNICORN",
    name: "Unicorn 150",
    group: "Motorcycles",
    segment: "RedWing",
    cc: "160 cc",
    exShowroom: 116554,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 12700,
    rtoInd: 15356,
    rtoComp: 41000,
    rtoBh: 5800,
    std: 2150,
    opt: 0,
    ew: 894,
    ceramic: 0,
    rsa: 0,
    helmets: 1200,
    hypo: 500,
    colors: ["Pearl Igneous Black", "Imperial Red Metallic", "Matte Axis Gray"],
    downpayment: 32000,
    emi24: 5120,
    emi36: 3680,
    emi48: 2920,
    active: true,
  },
  CB250: {
    code: "CB250",
    name: "CB250",
    group: "Motorcycles",
    segment: "BigWing",
    cc: "250 cc",
    exShowroom: 175000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 12000,
    rtoInd: 23000,
    rtoComp: 52000,
    rtoBh: 8500,
    std: 2500,
    opt: 3500,
    ew: 4000,
    ceramic: 0,
    rsa: 2000,
    helmets: 0,
    hypo: 500,
    colors: ["BLACK", "MATTE GREY", "PEARL WHITE"],
    downpayment: 58000,
    emi24: 7240,
    emi36: 5180,
    emi48: 4120,
    active: true,
  },
  CB350: {
    code: "CB350",
    name: "H'ness CB350",
    group: "BigBike",
    segment: "BigWing",
    cc: "350 cc",
    exShowroom: 210500,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 13800,
    rtoInd: 25800,
    rtoComp: 58000,
    rtoBh: 9400,
    std: 3000,
    opt: 4500,
    ew: 4500,
    ceramic: 2500,
    rsa: 2000,
    helmets: 2500,
    hypo: 500,
    colors: ["Precious Red Metallic", "Pearl Nightstar Black", "Matte Massive Grey"],
    downpayment: 55000,
    emi24: 8650,
    emi36: 6180,
    emi48: 4890,
    active: true,
  },
  CB350RS: {
    code: "CB350RS",
    name: "CB350RS",
    group: "BigBike",
    segment: "BigWing",
    cc: "350 cc",
    exShowroom: 215000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 14200,
    rtoInd: 26500,
    rtoComp: 59000,
    rtoBh: 9600,
    std: 3000,
    opt: 4500,
    ew: 4500,
    ceramic: 2500,
    rsa: 2000,
    helmets: 3500,
    hypo: 500,
    colors: ["MATTE RED", "RADIANT RED", "MONOTONE BLACK"],
    downpayment: 50000,
    emi24: 8920,
    emi36: 6390,
    emi48: 5080,
    active: true,
  },
  ACTIVA_E: {
    code: "ACTIVA_E",
    name: "Activa e:",
    group: "Scooters",
    segment: "EV",
    cc: "EV",
    exShowroom: 117000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 7500,
    rtoInd: 4200,
    rtoComp: 12000,
    rtoBh: 2500,
    std: 2000,
    opt: 1200,
    ew: 2500,
    ceramic: 0,
    rsa: 1500,
    helmets: 1200,
    hypo: 500,
    colors: ["Pearl Shallow Blue", "Pearl Serenity Blue", "Pearl Misty White"],
    downpayment: 30000,
    emi24: 4850,
    emi36: 3450,
    emi48: 2740,
    active: true,
  },
};

export function findModelMaster(modelCodeOrName: string): ModelMasterEntry {
  const key = (modelCodeOrName || "").trim().toLowerCase();
  return (
    Object.values(MODEL_MASTER).find(
      (m) => m.code.toLowerCase() === key || m.name.toLowerCase() === key
    ) ?? MODEL_MASTER.UNICORN
  );
}

// CD-Form Accessories (4 Standard + 19 Optional)
export const CD_STANDARD_ACCESSORIES: Array<{ id: string; name: string; amount: number }> = [
  { id: "std_guard", name: "Front & Rear Guard Kit", amount: 1450 },
  { id: "std_seat", name: "Seat Cover + Grip", amount: 700 },
  { id: "std_footrest", name: "Ladies Footrest", amount: 450 },
  { id: "std_frame", name: "Number Plate Frame", amount: 200 },
];

export const CD_OPTIONAL_ACCESSORIES: Array<{ id: string; name: string; amount: number }> = [
  { id: "opt_sidestand", name: "Side Stand + Buzzer", amount: 480 },
  { id: "opt_floormat", name: "Floor Mat", amount: 350 },
  { id: "opt_bodycover", name: "Body Cover Waterproof", amount: 600 },
  { id: "opt_teflon", name: "Teflon / Ceramic Coating", amount: 1200 },
  { id: "opt_helmet", name: "Honda ISI Helmet", amount: 1150 },
  { id: "opt_usb", name: "Mobile Holder + USB Charger", amount: 750 },
  { id: "opt_foglamp", name: "Fog Lamp Pair", amount: 1450 },
  { id: "opt_backrest", name: "Pillion Backrest", amount: 850 },
  { id: "opt_tankpad", name: "Tank Pad + Knee Grip", amount: 400 },
  { id: "opt_buzzer", name: "Indicator Buzzer", amount: 180 },
  { id: "opt_lock", name: "Disc / Handle Anti-Theft Lock", amount: 650 },
  { id: "opt_mudflap", name: "Front & Rear Mudflap", amount: 220 },
  { id: "opt_mirrors", name: "Chrome / Sport Mirrors", amount: 550 },
  { id: "opt_visor", name: "Front Wind Visor", amount: 680 },
  { id: "opt_luggage", name: "Saddle / Luggage Hook", amount: 320 },
  { id: "opt_engineguard", name: "Crash / Engine Guard", amount: 1350 },
  { id: "opt_polish", name: "3M Anti-Rust Underbody", amount: 900 },
  { id: "opt_firstaid", name: "Tool Kit + First Aid Pouch", amount: 250 },
  { id: "opt_keychain", name: "Honda Smart Key Cover", amount: 300 },
];

export function buildDefaultAccessories(stdCheckedIds = ["std_guard", "std_seat"]): AccessoryItem[] {
  return [
    ...CD_STANDARD_ACCESSORIES.map((a) => ({
      ...a,
      kind: "std" as const,
      checked: stdCheckedIds.includes(a.id),
      foc: false,
    })),
    ...CD_OPTIONAL_ACCESSORIES.map((a) => ({
      ...a,
      kind: "opt" as const,
      checked: false,
      foc: false,
    })),
  ];
}

export interface DocDefinition {
  key: string;
  cat: DocCategory;
  catLabel: string;
  name: string;
  prefix: string;
  ext: ".pdf" | ".jpg";
  sizeKB: number;
  baseRequired?: boolean;
}

// Base Document Vault (NO Booking Form; includes Form 20 Pg1/Pg3, Index 2, Passport, Voter ID)
export const DOC_DEFS: DocDefinition[] = [
  { key: "aadhaar", cat: "kyc", catLabel: "KYC", name: "Aadhaar", prefix: "AADHAAR_", ext: ".pdf", sizeKB: 184, baseRequired: true },
  { key: "pan", cat: "kyc", catLabel: "KYC", name: "PAN", prefix: "PAN_", ext: ".pdf", sizeKB: 142, baseRequired: true },
  { key: "light", cat: "kyc", catLabel: "KYC", name: "Light Bill", prefix: "LIGHT_BILL_", ext: ".pdf", sizeKB: 236, baseRequired: true },
  { key: "rent", cat: "kyc", catLabel: "KYC", name: "Rent Agr", prefix: "RENT_AGR_", ext: ".pdf", sizeKB: 278, baseRequired: false },
  { key: "passport", cat: "kyc", catLabel: "KYC", name: "Passport", prefix: "PASSPORT_", ext: ".pdf", sizeKB: 192, baseRequired: false },
  { key: "voter", cat: "kyc", catLabel: "KYC", name: "Voter ID", prefix: "VOTER_ID_", ext: ".pdf", sizeKB: 164, baseRequired: false },
  { key: "index2", cat: "kyc", catLabel: "KYC", name: "Index 2", prefix: "INDEX_2_", ext: ".pdf", sizeKB: 245, baseRequired: false },
  { key: "form20_1", cat: "rto", catLabel: "RTO", name: "Form 20 - Pg 1", prefix: "FORM20_PG1_", ext: ".pdf", sizeKB: 198, baseRequired: true },
  { key: "form20_3", cat: "rto", catLabel: "RTO", name: "Form 20 - Pg 3", prefix: "FORM20_PG3_", ext: ".pdf", sizeKB: 204, baseRequired: true },
  { key: "invoice", cat: "rto", catLabel: "RTO", name: "Invoice", prefix: "INVOICE_", ext: ".pdf", sizeKB: 196, baseRequired: true },
  { key: "insurance", cat: "rto", catLabel: "RTO", name: "Insurance", prefix: "INSURANCE_", ext: ".pdf", sizeKB: 244, baseRequired: true },
  { key: "form21", cat: "rto", catLabel: "RTO", name: "Form 21", prefix: "FORM21_", ext: ".pdf", sizeKB: 212, baseRequired: true },
  { key: "dc", cat: "rto", catLabel: "RTO", name: "DC", prefix: "DC_", ext: ".pdf", sizeKB: 168, baseRequired: true },
  { key: "form22", cat: "rto", catLabel: "RTO", name: "Form 22", prefix: "FORM22_", ext: ".pdf", sizeKB: 224, baseRequired: false },
  { key: "ic", cat: "rto", catLabel: "RTO", name: "IC", prefix: "IC_", ext: ".pdf", sizeKB: 176, baseRequired: false },
  { key: "tax", cat: "tax", catLabel: "TAX", name: "Tax Receipt", prefix: "TAX_RECEIPT_", ext: ".pdf", sizeKB: 158, baseRequired: false },
  { key: "hsrp", cat: "tax", catLabel: "HSRP", name: "HSRP Pic", prefix: "HSRP_PIC_", ext: ".jpg", sizeKB: 264, baseRequired: false },
];

export const BOOKING_EXTRA_DOCS: Record<Exclude<BookingType, "Normal">, DocDefinition[]> = {
  CSD: [
    { key: "csd", cat: "csd", catLabel: "CSD", name: "CSD ID / Defence Proof", prefix: "CSD_ID_", ext: ".pdf", sizeKB: 180, baseRequired: true },
  ],
  Corporate: [
    { key: "corp_gst", cat: "corp", catLabel: "CORP", name: "Company GST + Auth Letter", prefix: "CORP_GST_", ext: ".pdf", sizeKB: 210, baseRequired: true },
  ],
  Exchange: [
    { key: "exch_rc", cat: "exch", catLabel: "EXCH", name: "Old Vehicle RC + Exchange Form", prefix: "EXCH_RC_", ext: ".pdf", sizeKB: 220, baseRequired: true },
  ],
};

export function getDocDefsForBookingType(bookingType: BookingType = "Normal"): DocDefinition[] {
  const extras = bookingType !== "Normal" ? BOOKING_EXTRA_DOCS[bookingType] ?? [] : [];
  return [...DOC_DEFS.slice(0, 6), ...extras, ...DOC_DEFS.slice(6)];
}

export function buildDocs(
  chassis: string,
  uploadedKeys: string[],
  bookingType: BookingType = "Normal"
): DocumentItem[] {
  const ch = (chassis || "PENDING").trim() || "PENDING";
  return getDocDefsForBookingType(bookingType).map((d) => ({
    key: d.key,
    cat: d.cat,
    catLabel: d.catLabel,
    name: d.name,
    prefix: d.prefix,
    ext: d.ext,
    filename: `${d.prefix}${ch}${d.ext}`,
    uploaded: uploadedKeys.includes(d.key),
    sizeKB: d.sizeKB,
    lowQuality: false,
  }));
}

export function syncDocsForBookingType(
  bookingType: BookingType,
  existingDocs: DocumentItem[],
  chassisNo: string
): DocumentItem[] {
  const defs = getDocDefsForBookingType(bookingType);
  const byKey = new Map(existingDocs.map((d) => [d.key, d]));
  const ch = (chassisNo || "PENDING").trim() || "PENDING";
  return defs.map((def) => {
    const prev = byKey.get(def.key);
    if (prev) {
      return {
        ...prev,
        cat: def.cat,
        catLabel: def.catLabel,
        name: def.name,
        prefix: def.prefix,
      };
    }
    return {
      key: def.key,
      cat: def.cat,
      catLabel: def.catLabel,
      name: def.name,
      prefix: def.prefix,
      ext: def.ext,
      filename: `${def.prefix}${ch}${def.ext}`,
      uploaded: false,
      sizeKB: def.sizeKB,
      lowQuality: false,
    };
  });
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function getMonthAbbr(dateStr?: string): string {
  if (dateStr && /^\d{2}-\d{2}-\d{4}$/.test(dateStr.trim())) {
    const m = Number(dateStr.trim().split("-")[1]);
    if (m >= 1 && m <= 12) return MONTHS[m - 1] ?? "DEC";
  }
  const d = dateStr ? new Date(dateStr) : new Date();
  if (!Number.isNaN(d.getTime())) return MONTHS[d.getMonth()] ?? "DEC";
  return "DEC";
}

export function formatDateDDMMYYYY(val?: string): string {
  const s = (val || "").trim();
  if (!s) return "";
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s;
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const dmy2 = s.match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/);
  if (dmy2) {
    const yr = dmy2[3].length === 2 ? `20${dmy2[3]}` : dmy2[3];
    return `${dmy2[1]}-${dmy2[2]}-${yr}`;
  }
  return s;
}

export function todayDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = String(now.getFullYear());
  return `${dd}-${mm}-${yyyy}`;
}

export function generateBookingNo(seq: number, bookingDate?: string, lastName?: string): string {
  const mon = getMonthAbbr(bookingDate);
  const num = String(Math.max(1, seq)).padStart(4, "0");
  const sur = (lastName || "CUSTOMER")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 12) || "CUSTOMER";
  return `${mon}-${num}-${sur}`;
}

export function getClientFolderName(
  c: Pick<BookingRecord, "name" | "middleName" | "lastName" | "chassisNo"> & { bookingDate?: string }
): string {
  const mon = getMonthAbbr(c.bookingDate);
  const chRaw = (c.chassisNo || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const ch4 = chRaw ? chRaw.slice(-4) : "PENDING";
  const full = [c.name, c.lastName]
    .filter(Boolean)
    .join("_")
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_");
  return `${mon}_IV_${ch4}_${full || "CUSTOMER"}`;
}

export function validateParivahanFilename(fname: string, doc: Pick<DocumentItem, "prefix">): string {
  const trimmed = (fname || "").trim();
  if (!trimmed) return "Filename cannot be empty.";
  if (/\s/.test(trimmed)) return "Spaces are not allowed in Parivahan filenames.";
  if (!/^[A-Z0-9_]+\.(pdf|jpg|jpeg|png)$/i.test(trimmed)) {
    return "Use only A-Z, 0-9, underscore (_) and .pdf/.jpg/.png";
  }
  if (!trimmed.toUpperCase().startsWith(doc.prefix)) {
    return `Must begin with '${doc.prefix}' for Vahan 4.0 slot mapping.`;
  }
  return "";
}

export interface SmartKycEvaluation {
  totalDocs: number;
  requiredCount: number;
  readyCount: number;
  requiredKeys: Set<string>;
  addressProofStatus: "ok" | "needs_second" | "missing";
  warnings: Array<{ docKey?: string; docName: string; message: string; mandatory: boolean }>;
  requiresManagerOverride: boolean;
  managerOverridden: boolean;
  readyForRto: boolean;
}

const ADDRESS_PROOF_KEYS = ["light", "rent", "passport", "voter", "index2"];

export function evaluateSmartKycAndRto(c: BookingRecord): SmartKycEvaluation {
  const bType: BookingType = c.bookingType ?? "Normal";
  const defs = getDocDefsForBookingType(bType);
  const requiredKeys = new Set<string>(defs.filter((d) => d.baseRequired).map((d) => d.key));

  const aadhaarDoc = c.docs.find((d) => d.key === "aadhaar");
  const uploadedAddrProofs = c.docs.filter((d) => ADDRESS_PROOF_KEYS.includes(d.key) && d.uploaded);

  // Smart KYC 2-proof address rule:
  // If Aadhaar has extracted address mismatch OR any address proof mentions mismatch -> require 2nd current proof
  const hasAddressMismatch =
    Boolean(aadhaarDoc?.ocrMismatch?.toLowerCase().includes("address")) ||
    uploadedAddrProofs.some((d) => d.ocrMismatch?.toLowerCase().includes("address"));

  let addressProofStatus: "ok" | "needs_second" | "missing" = "missing";
  if (hasAddressMismatch) {
    // Needs 2 current address proofs besides Aadhaar (e.g. Light Bill + Rent Agr or Index 2)
    requiredKeys.add("light");
    if (uploadedAddrProofs.length >= 2) {
      addressProofStatus = "ok";
    } else {
      requiredKeys.add("rent");
      addressProofStatus = "needs_second";
    }
  } else if (aadhaarDoc?.uploaded && uploadedAddrProofs.length >= 1) {
    addressProofStatus = "ok";
  } else if (uploadedAddrProofs.length >= 2) {
    addressProofStatus = "ok";
  } else {
    addressProofStatus = uploadedAddrProofs.length === 0 ? "missing" : "ok";
  }

  const warnings: SmartKycEvaluation["warnings"] = [];
  for (const d of c.docs) {
    const isMand = requiredKeys.has(d.key);
    if (d.uploaded && d.sizeKB > 300) {
      warnings.push({
        docKey: d.key,
        docName: d.name,
        message: `${d.name} is ${d.sizeKB} KB (exceeds 300 KB Vahan limit).`,
        mandatory: isMand,
      });
    }
    if (d.uploaded && d.lowQuality) {
      warnings.push({
        docKey: d.key,
        docName: d.name,
        message: `${d.name} flagged as blurry/low legibility.`,
        mandatory: isMand,
      });
    }
    if (d.ocrMismatch) {
      warnings.push({
        docKey: d.key,
        docName: d.name,
        message: `${d.name}: ${d.ocrMismatch}`,
        mandatory: isMand,
      });
    }
  }

  if (hasAddressMismatch && uploadedAddrProofs.length < 2) {
    warnings.push({
      docKey: "light",
      docName: "KYC Address",
      message: "Aadhaar address differs from current proof — 2nd current address proof (Light Bill + Rent Agr/Index 2) required.",
      mandatory: true,
    });
  }

  const requiredDocs = c.docs.filter((d) => requiredKeys.has(d.key));
  const readyDocs = requiredDocs.filter((d) => d.uploaded && d.sizeKB <= 300);

  const hasMandatoryWarning = warnings.some((w) => w.mandatory);
  const managerOverridden = Boolean(c.approvals.managerWarningOverrideBy);
  const requiresManagerOverride = hasMandatoryWarning && !managerOverridden;

  const readyForRto =
    c.approvals.accountsOk &&
    readyDocs.length === requiredDocs.length &&
    !requiresManagerOverride;

  return {
    totalDocs: c.docs.length,
    requiredCount: requiredDocs.length,
    readyCount: readyDocs.length,
    requiredKeys,
    addressProofStatus,
    warnings,
    requiresManagerOverride,
    managerOverridden,
    readyForRto,
  };
}

export const INITIAL_CUSTOMERS: BookingRecord[] = [
  {
    id: 1,
    bookingNo: "NOV-0001-GUPTA",
    bookingDate: "18-11-2026",
    bookingType: "Normal",
    branch: "Wakad Main",
    businessLine: "BigWing / Premium",
    salesExec: "R. Deshmukh",
    ageingDays: 14,
    name: "SHEEL",
    middleName: "DEVKINANDAN",
    lastName: "GUPTA",
    fatherHusbandName: "DEVKINANDAN",
    ward: "1",
    email: "sheel.gupta@gmail.com",
    pan: "ABCPG4821K",
    city: "Pune",
    address: "CLOVER VILLAGE, WANOWRIE",
    pinCode: "411040",
    age: 52,
    phone: "9822011223",
    nominee: "SUNITA GUPTA (Spouse)",
    mode: "CASH / FIN - TATA CAPITAL",
    financier: "TATA CAPITAL",
    loanAmount: 165500,
    downPayment: 58000,
    hypothecation: "Yes (TATA CAPITAL)",
    model: "CB250",
    variant: "DLX ABS",
    color: "BLACK",
    chassisNo: "ME4MC4109TG007536",
    engineNo: "MC41E89104",
    keyNo: "K-4492",
    allotNoDate: "231201",
    regnDate: "18/11/26",
    rtoCode: "MH-12",
    rtoType: "Individual",
    passingType: "MH-12",
    stageHistory: "Created 18 Nov -> KYC 20 Nov -> Passing OK 25 Nov",
    pricing: [
      { key: "ex", label: "Cost Of Vehicle (Ex-showroom)", val: 175000 },
      { key: "rto", label: "Regn. Fee with OTT", val: 23000 },
      { key: "ins", label: "Insurance", val: 12000 },
      { key: "hp", label: "H.P. Forfeiture", val: 500 },
      { key: "smart", label: "Smart Card (RTO)", val: 0 },
      { key: "std", label: "Standard Accessories", val: 2150 },
      { key: "opt", label: "Optional Accessories", val: 0 },
      { key: "ew", label: "Extended Warranty", val: 4000 },
      { key: "rsa", label: "RSA", val: 2000 },
      { key: "srv", label: "Service Charges", val: 1000 },
    ],
    accessories: buildDefaultAccessories(),
    receipts: [
      { receiptNo: "10211", label: "Recp 1", date: "18-11-2026", mode: "Cash", amount: 25000, uploaded: true, sizeKB: 148 },
      { receiptNo: "10214", label: "Recp 2", date: "20-11-2026", mode: "UPI", amount: 10000, uploaded: true, sizeKB: 132 },
      { receiptNo: "10219", label: "Recp 3", date: "22-11-2026", mode: "Card", amount: 23000, uploaded: true, sizeKB: 156 },
      { receiptNo: "10225", label: "Recp 4", date: "25-11-2026", mode: "JV", amount: 165500, uploaded: true, sizeKB: 164 },
    ],
    docs: buildDocs("7536", ["aadhaar", "pan", "light", "form20_1", "form20_3", "invoice", "insurance", "form21", "dc", "form22", "ic", "tax", "hsrp"], "Normal"),
    approvals: {
      passingOk: true,
      passingName: "R. Kulkarni",
      accountsOk: false,
      taxPressName: "M. Joshi",
      taxPaid: false,
      hsrpOrdered: false,
      hsrpOrderDate: "2026-11-28",
      hsrpRecdDate: "",
    },
  },
  {
    id: 2,
    bookingNo: "DEC-0001-BHAGAT",
    bookingDate: "14-12-2026",
    bookingType: "Normal",
    branch: "Wakad Main",
    businessLine: "RedWing",
    salesExec: "Manoj",
    ageingDays: 2,
    name: "BABASAHEB",
    middleName: "DATTATRAY",
    lastName: "BHAGAT",
    fatherHusbandName: "DATTATRAY",
    ward: "1",
    email: "babasaheb.bhagat@gmail.com",
    pan: "IAZPB4848E",
    city: "Pune",
    address: "Bhagat Wasti Paripron, Tal. Shirur, Dist. Pune",
    pinCode: "412210",
    age: 42,
    phone: "8459840724",
    nominee: "PREETI B. BHAGAT (Spouse)",
    mode: "FIN - HDFC BANK",
    financier: "HDFC BANK",
    loanAmount: 87514,
    downPayment: 58150,
    hypothecation: "Yes (HDFC BANK)",
    model: "UNICORN",
    variant: "150 DISK",
    color: "BLACK",
    chassisNo: "ME4KC407MTAG03735",
    engineNo: "K4C0E4A342090",
    keyNo: "K-8821",
    allotNoDate: "231234",
    regnDate: "14/12/26",
    rtoCode: "MH-12",
    rtoType: "Individual",
    passingType: "MH-12",
    stageHistory: "Created 14 Dec -> KYC In Progress",
    pricing: [
      { key: "ex", label: "Cost Of Vehicle (Ex-showroom)", val: 116554 },
      { key: "rto", label: "Regn. Fee with OTT", val: 15356 },
      { key: "ins", label: "Insurance", val: 12700 },
      { key: "hp", label: "H.P. Forfeiture", val: 500 },
      { key: "smart", label: "Smart Card (RTO)", val: 0 },
      { key: "std", label: "Standard Accessories", val: 2150 },
      { key: "opt", label: "Optional Accessories", val: 0 },
      { key: "ew", label: "Extended Warranty", val: 894 },
      { key: "rsa", label: "RSA", val: 0 },
      { key: "srv", label: "Service Charges", val: 0 },
    ],
    accessories: buildDefaultAccessories(),
    receipts: [
      { receiptNo: "10230", label: "Recp 1", date: "14-12-2026", mode: "Online", amount: 58150, uploaded: true, sizeKB: 144 },
      { receiptNo: "10245", label: "Recp 2", date: "14-12-2026", mode: "JV", amount: 87514, uploaded: true, sizeKB: 172 },
    ],
    docs: buildDocs("3735", ["aadhaar", "pan", "index2"], "Normal"),
    approvals: {
      passingOk: false,
      passingName: "",
      accountsOk: false,
      taxPressName: "",
      taxPaid: false,
      hsrpOrdered: false,
      hsrpOrderDate: "",
      hsrpRecdDate: "",
    },
  },
  {
    id: 3,
    bookingNo: "NOV-0003-DESHMUKH",
    bookingDate: "29-11-2026",
    bookingType: "Normal",
    branch: "Wakad Main",
    businessLine: "RedWing",
    salesExec: "P. Shinde",
    ageingDays: 4,
    name: "ANITA",
    middleName: "SURESH",
    lastName: "DESHMUKH",
    fatherHusbandName: "SURESH",
    ward: "4",
    email: "anita.deshmukh@gmail.com",
    pan: "CCMPD3318L",
    city: "Pune",
    address: "KOTHRUD PAUD ROAD",
    pinCode: "411038",
    age: 58,
    phone: "9765099881",
    nominee: "SURESH DESHMUKH (Spouse)",
    mode: "CASH",
    financier: "NONE (Self)",
    loanAmount: 0,
    downPayment: 115900,
    hypothecation: "No",
    model: "SP125",
    variant: "DISC OBD2",
    color: "RED",
    chassisNo: "ME4JC8309TG009104",
    engineNo: "JC83E77412",
    keyNo: "K-1190",
    allotNoDate: "231188",
    regnDate: "29/11/26",
    rtoCode: "MH-12",
    rtoType: "Individual",
    passingType: "MH-12",
    stageHistory: "Created 29 Nov -> KYC 30 Nov",
    pricing: [
      { key: "ex", label: "Cost Of Vehicle (Ex-showroom)", val: 88000 },
      { key: "rto", label: "Regn. Fee with OTT", val: 13500 },
      { key: "ins", label: "Insurance", val: 7200 },
      { key: "hp", label: "H.P. Forfeiture", val: 0 },
      { key: "smart", label: "Smart Card (RTO)", val: 0 },
      { key: "std", label: "Standard Accessories", val: 2150 },
      { key: "opt", label: "Optional Accessories", val: 0 },
      { key: "ew", label: "Extended Warranty", val: 2500 },
      { key: "rsa", label: "RSA", val: 1500 },
      { key: "srv", label: "Service Charges", val: 1000 },
    ],
    accessories: buildDefaultAccessories(),
    receipts: [
      { receiptNo: "10190", label: "Recp 1", date: "29-11-2026", mode: "Cash", amount: 50000, uploaded: true, sizeKB: 128 },
      { receiptNo: "10196", label: "Recp 2", date: "01-12-2026", mode: "Card", amount: 65850, uploaded: true, sizeKB: 141 },
    ],
    docs: buildDocs("9104", ["aadhaar", "pan", "invoice", "insurance"], "Normal"),
    approvals: {
      passingOk: false,
      passingName: "",
      accountsOk: false,
      taxPressName: "",
      taxPaid: false,
      hsrpOrdered: false,
      hsrpOrderDate: "",
      hsrpRecdDate: "",
    },
  },
  {
    id: 4,
    bookingNo: "DEC-0004-JOSHI",
    bookingDate: "01-12-2026",
    bookingType: "CSD",
    branch: "Baner",
    businessLine: "RedWing",
    salesExec: "V. Nair",
    ageingDays: 2,
    name: "VIKRAM",
    middleName: "PRADEEP",
    lastName: "JOSHI",
    fatherHusbandName: "PRADEEP",
    ward: "2",
    email: "vikram.joshi@outlook.com",
    pan: "ADJPJ7742M",
    city: "Pune",
    address: "BANER HIGH STREET",
    pinCode: "411045",
    age: 39,
    phone: "9890122334",
    nominee: "PRIYA JOSHI (Spouse)",
    mode: "FIN - BAJAJ AUTO FINANCE",
    financier: "BAJAJ AUTO FINANCE",
    loanAmount: 78000,
    downPayment: 22000,
    hypothecation: "Yes (BAJAJ FINANCE)",
    model: "Act110",
    variant: "H-SMART",
    color: "BLUE",
    chassisNo: "ME4JF5009TG003392",
    engineNo: "JF50E66218",
    keyNo: "K-3301",
    allotNoDate: "231215",
    regnDate: "01/12/26",
    rtoCode: "BH",
    rtoType: "BH",
    passingType: "BH",
    stageHistory: "Created 01 Dec -> CSD KYC In Progress",
    pricing: [
      { key: "ex", label: "Cost Of Vehicle (Ex-showroom)", val: 76684 },
      { key: "rto", label: "Regn. Fee with OTT", val: 4000 },
      { key: "ins", label: "Insurance", val: 6500 },
      { key: "hp", label: "H.P. Forfeiture", val: 500 },
      { key: "smart", label: "Smart Card (RTO)", val: 0 },
      { key: "std", label: "Standard Accessories", val: 2150 },
      { key: "opt", label: "Optional Accessories", val: 0 },
      { key: "ew", label: "Extended Warranty", val: 2200 },
      { key: "rsa", label: "RSA", val: 1200 },
      { key: "srv", label: "Service Charges", val: 1000 },
    ],
    accessories: buildDefaultAccessories(),
    receipts: [
      { receiptNo: "10202", label: "Recp 1", date: "01-12-2026", mode: "Online", amount: 22000, uploaded: true, sizeKB: 138 },
    ],
    docs: buildDocs("3392", ["aadhaar", "pan", "light"], "CSD"),
    approvals: {
      passingOk: false,
      passingName: "",
      accountsOk: false,
      taxPressName: "",
      taxPaid: false,
      hsrpOrdered: false,
      hsrpOrderDate: "",
      hsrpRecdDate: "",
    },
  },
];
