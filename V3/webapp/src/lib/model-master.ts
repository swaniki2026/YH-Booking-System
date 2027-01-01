import type {
  AccessoryItem,
  AccessoryMasterEntry,
  BookingRecord,
  BookingType,
  BranchEntry,
  ColourMasterEntry,
  DocCategory,
  DocumentItem,
  FinancierEntry,
  ModelGroupEntry,
  ModelMasterEntry
} from "./types";

export const INITIAL_BRANCHES: Record<string, BranchEntry> = {
  WAKAD: {
    code: "WAKAD",
    name: "Wakad Main",
    city: "Pune",
    primaryRto: "MH-12 / MH-14",
    segment: "RedWing + BigWing",
    active: true
  },
  BUND: {
    code: "BUND",
    name: "Bund Garden",
    city: "Pune",
    primaryRto: "MH-12",
    segment: "BigWing Premium",
    active: true
  },
  BANER: {
    code: "BANER",
    name: "Baner",
    city: "Pune",
    primaryRto: "MH-12 / MH-14",
    segment: "RedWing",
    active: true
  }
};

// Sourced from Enquiry CRM - Suyash (prisma/seed.ts)
export const INITIAL_FINANCIERS: Record<string, FinancierEntry> = {
  HDFC: {
    code: "HDFC",
    name: "HDFC Bank Ltd",
    category: "Bank",
    active: true
  },
  ICICI: {
    code: "ICICI",
    name: "ICICI Bank",
    category: "Bank",
    active: true
  },
  HONDA_IDFC: {
    code: "HONDA_IDFC",
    name: "IDFC First Bank Ltd",
    category: "Bank",
    active: true
  },
  TATA_CAP: {
    code: "TATA_CAP",
    name: "Tata Capital Ltd",
    category: "NBFC",
    active: true
  },
  BAJAJ: {
    code: "BAJAJ",
    name: "Bajaj Finance",
    category: "NBFC",
    active: true
  },
  SHRIRAM: {
    code: "SHRIRAM",
    name: "Shriram Financing Ltd",
    category: "NBFC",
    active: true
  },
  LT_FIN: {
    code: "LT_FIN",
    name: "L&T Finance Ltd",
    category: "NBFC",
    active: true
  },
  KOTAK: {
    code: "KOTAK",
    name: "Kotak Mahindra Prime Ltd",
    category: "NBFC",
    active: true
  },
  AXIS: {
    code: "AXIS",
    name: "Axis Bank Ltd",
    category: "Bank",
    active: true
  }
};

// Simple standardized colour palette (replaces long Honda brochure names)
export const INITIAL_COLOURS: Record<string, ColourMasterEntry> = {
  BLACK: { code: "BLACK", name: "Black", hex: "#0F172A", aliases: "Pearl Igneous Black, Matte Black, Night Black", active: true },
  WHITE: { code: "WHITE", name: "White", hex: "#F8FAFC", aliases: "Pearl Precious White, Misty White, Decent White", active: true },
  GREY: { code: "GREY", name: "Grey", hex: "#64748B", aliases: "Matte Axis Gray, Geny Gray, Heavy Grey, Marshal Gray", active: true },
  SILVER: { code: "SILVER", name: "Silver", hex: "#CBD5E1", aliases: "Force Silver, Siren Silver, Metallic Silver", active: true },
  RED: { code: "RED", name: "Red", hex: "#DC2626", aliases: "Rebel Red, Sports Red, Radiant Red, Athletic Red", active: true },
  BLUE: { code: "BLUE", name: "Blue", hex: "#2563EB", aliases: "Pearl Siren Blue, Athletic Blue, Marvel Blue, Shallow Blue", active: true },
  GREEN: { code: "GREEN", name: "Green", hex: "#16A34A", aliases: "Matte Green, Pearl Green, Green with Black", active: true },
  ORANGE: { code: "ORANGE", name: "Orange", hex: "#EA580C", aliases: "Orange with Black, Tangy Orange", active: true },
  YELLOW: { code: "YELLOW", name: "Yellow", hex: "#EAB308", aliases: "Hue Yellow, Racing Yellow", active: true },
  BROWN: { code: "BROWN", name: "Brown", hex: "#78350F", aliases: "Pearl Ground Brown, Matte Brown", active: true },
  BEIGE: { code: "BEIGE", name: "Beige", hex: "#D6C5A9", aliases: "Matte Sangria / Beige", active: true },
  DUAL_TONE: { code: "DUAL_TONE", name: "Dual Tone", hex: "#475569", aliases: "Special Edition, Anniversary, Dual Tone stripes", active: true },
};

export function simplifyColourName(rawName: string): { name: string; hex: string } {
  const s = (rawName || "").toLowerCase();
  if (s.includes("black") && (s.includes("shroud") || s.includes("stripe") || s.includes("orange") || s.includes("blue") || s.includes("red") || s.includes("gray") || s.includes("grey"))) {
    if (s.includes("orange")) return { name: "Orange", hex: "#EA580C" };
    if (s.includes("blue")) return { name: "Blue", hex: "#2563EB" };
    if (s.includes("red")) return { name: "Red", hex: "#DC2626" };
    if (s.includes("green")) return { name: "Green", hex: "#16A34A" };
    if (s.includes("gray") || s.includes("grey")) return { name: "Grey", hex: "#64748B" };
  }
  if (s.includes("black")) return { name: "Black", hex: "#0F172A" };
  if (s.includes("white")) return { name: "White", hex: "#F8FAFC" };
  if (s.includes("silver")) return { name: "Silver", hex: "#CBD5E1" };
  if (s.includes("gray") || s.includes("grey") || s.includes("gunmetal") || s.includes("graphite")) return { name: "Grey", hex: "#64748B" };
  if (s.includes("red") || s.includes("maroon") || s.includes("crimson") || s.includes("sangria")) return { name: "Red", hex: "#DC2626" };
  if (s.includes("blue") || s.includes("cyan") || s.includes("navy") || s.includes("teal")) return { name: "Blue", hex: "#2563EB" };
  if (s.includes("green") || s.includes("olive")) return { name: "Green", hex: "#16A34A" };
  if (s.includes("orange") || s.includes("copper")) return { name: "Orange", hex: "#EA580C" };
  if (s.includes("yellow") || s.includes("gold") || s.includes("lemon")) return { name: "Yellow", hex: "#EAB308" };
  if (s.includes("brown") || s.includes("bronze")) return { name: "Brown", hex: "#78350F" };
  if (s.includes("beige") || s.includes("cream") || s.includes("ivory")) return { name: "Beige", hex: "#D6C5A9" };
  return { name: "Dual Tone", hex: "#475569" };
}

export const INITIAL_MODEL_GROUPS: Record<string, ModelGroupEntry> = {
  SCOOTERS: { code: "SCOOTERS", name: "Scooters", division: "RedWing", quotePrefix: "RWQ", active: true },
  MOTORCYCLES: { code: "MOTORCYCLES", name: "Motorcycles", division: "RedWing", quotePrefix: "RWQ", active: true },
  BIGBIKES: { code: "BIGBIKES", name: "BigBikes", division: "BigWing", quotePrefix: "BWQ", active: true },
  EV: { code: "EV", name: "EV", division: "RedWing", quotePrefix: "EVQ", active: true },
};

export const INITIAL_ACCESSORY_MASTER: Record<string, AccessoryMasterEntry> = {
  rw_ss: { id: "rw_ss", name: "Side Stand", partNo: "SS", kind: "std", division: "RedWing", modelApplicability: "ALL SCOOTERS", amount: 242, isPriceEditable: false, active: true },
  rw_lf: { id: "rw_lf", name: "Ladies Footrest", partNo: "LF", kind: "std", division: "RedWing", modelApplicability: "ALL SCOOTERS", amount: 969, isPriceEditable: false, active: true },
  rw_npb: { id: "rw_npb", name: "No Plate Bracket", partNo: "NPB", kind: "std", division: "RedWing", modelApplicability: "ALL MODELS", amount: 350, isPriceEditable: false, active: true },
  rw_lg: { id: "rw_lg", name: "Leg Guard Set", partNo: "LG", kind: "std", division: "RedWing", modelApplicability: "ALL MOTORCYCLES", amount: 985, isPriceEditable: false, active: true },
  rw_srv: { id: "rw_srv", name: "Service Charges", partNo: "SRV", kind: "std", division: "RedWing", modelApplicability: "ALL MODELS", amount: 1000, isPriceEditable: false, active: true },
  rw_gss: { id: "rw_gss", name: "Guard Set Scooter", partNo: "GSS", kind: "opt", division: "RedWing", modelApplicability: "ALL SCOOTERS", amount: 2315, isPriceEditable: true, active: true },
  rw_sfm: { id: "rw_sfm", name: "Floor Mat Scooter", partNo: "SFM", kind: "opt", division: "RedWing", modelApplicability: "ALL SCOOTERS", amount: 342, isPriceEditable: true, active: true },
  rw_sc: { id: "rw_sc", name: "Seat Cover Scooter", partNo: "SC", kind: "opt", division: "RedWing", modelApplicability: "ALL SCOOTERS", amount: 486, isPriceEditable: true, active: true },
  rw_scm: { id: "rw_scm", name: "Seat Cover Motorcycle", partNo: "SCM", kind: "opt", division: "RedWing", modelApplicability: "ALL MOTORCYCLES", amount: 486, isPriceEditable: true, active: true },
  rw_gc: { id: "rw_gc", name: "Grip Cover", partNo: "GC", kind: "opt", division: "RedWing", modelApplicability: "ALL MODELS", amount: 75, isPriceEditable: true, active: true },
  rw_vc: { id: "rw_vc", name: "Vehicle Cover", partNo: "VC", kind: "opt", division: "RedWing", modelApplicability: "ALL MODELS", amount: 425, isPriceEditable: true, active: true },
  rw_hf: { id: "rw_hf", name: "Helmet Full", partNo: "HF", kind: "opt", division: "RedWing", modelApplicability: "ALL MODELS", amount: 1100, isPriceEditable: true, active: true },
  rw_hh: { id: "rw_hh", name: "Helmet Half", partNo: "HH", kind: "opt", division: "RedWing", modelApplicability: "ALL MODELS", amount: 950, isPriceEditable: true, active: true },
  rw_cc: { id: "rw_cc", name: "Ceramic Coating", partNo: "CC", kind: "opt", division: "RedWing", modelApplicability: "ALL MODELS", amount: 4000, isPriceEditable: true, active: true },
  rw_msc: { id: "rw_msc", name: "Meter Screen Guard", partNo: "MSC", kind: "opt", division: "RedWing", modelApplicability: "ALL SCOOTERS", amount: 200, isPriceEditable: true, active: true },
  bw_lgs: { id: "bw_lgs", name: "Leg Guard", partNo: "LGS", kind: "std", division: "BigWing", modelApplicability: "BW ALL MODELS", amount: 2180, isPriceEditable: false, active: true },
  bw_bflg: { id: "bw_bflg", name: "Butterfly Leg Guard", partNo: "BFLG", kind: "std", division: "BigWing", modelApplicability: "BW ALL MODELS", amount: 3800, isPriceEditable: false, active: true },
  bw_br: { id: "bw_br", name: "Back Rest", partNo: "BR", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 3578, isPriceEditable: true, active: true },
  bw_brwc: { id: "bw_brwc", name: "Back Rest With Carrier", partNo: "BRWC", kind: "opt", division: "BigWing", modelApplicability: "CB 350 C", amount: 5500, isPriceEditable: true, active: true },
  bw_kg: { id: "bw_kg", name: "Knuckle Guard", partNo: "KG", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 2300, isPriceEditable: true, active: true },
  bw_sc: { id: "bw_sc", name: "Seat Cover", partNo: "SC", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 709, isPriceEditable: true, active: true },
  bw_bc: { id: "bw_bc", name: "Body Cover", partNo: "BC", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 914, isPriceEditable: true, active: true },
  bw_sp: { id: "bw_sp", name: "Skid Plate", partNo: "SP", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 1790, isPriceEditable: true, active: true },
  bw_lv: { id: "bw_lv", name: "Long Visor", partNo: "LV", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 2677, isPriceEditable: true, active: true },
  bw_sv: { id: "bw_sv", name: "Short Visor", partNo: "SV", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 2200, isPriceEditable: true, active: true },
  bw_tp: { id: "bw_tp", name: "Tank Pad", partNo: "TP", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 330, isPriceEditable: true, active: true },
  bw_cc: { id: "bw_cc", name: "Ceramic Coating", partNo: "CC", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 4000, isPriceEditable: true, active: true },
  bw_gc: { id: "bw_gc", name: "Graphene Coating", partNo: "GC", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 5000, isPriceEditable: true, active: true },
  bw_c: { id: "bw_c", name: "Carrier", partNo: "C", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 3233, isPriceEditable: true, active: true },
  bw_hf: { id: "bw_hf", name: "Helmet Full", partNo: "HF", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 1800, isPriceEditable: true, active: true },
  bw_hh: { id: "bw_hh", name: "Helmet Half", partNo: "HH", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 1200, isPriceEditable: true, active: true },
  bw_hb: { id: "bw_hb", name: "Helmet Bluetooth", partNo: "HB", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 2500, isPriceEditable: true, active: true },
  bw_mh: { id: "bw_mh", name: "Mobile Holder", partNo: "MH", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 1800, isPriceEditable: true, active: true },
  bw_fg: { id: "bw_fg", name: "Fog Lamps", partNo: "FG", kind: "opt", division: "BigWing", modelApplicability: "BW ALL", amount: 7500, isPriceEditable: true, active: true },
};

// Sourced from Enquiry CRM - Suyash (seed-honda-catalog.ts — all 40 official Honda models + V3 compatibility entries)
// Brochure PDFs intentionally omitted per V3 specification. CSD Ex-Showroom defaults to 0 (placeholder).
export const MODEL_MASTER: Record<string, ModelMasterEntry> = {
  "SHN100DX": {
    "code": "SHN100DX",
    "name": "Shine 100 DLX",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "100 cc",
    "ccDisplacement": 100,
    "exShowroom": 72143,
    "csdExShowroom": 0,
    "onRoadPrice": 90530,
    "tcs": "NA",
    "insurance": 7384,
    "rtoInd": 7959,
    "rtoComp": 22600,
    "rtoBh": 0,
    "std": 2150,
    "opt": 1141,
    "ew": 894,
    "ceramic": 1500,
    "rsa": 1200,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Pearl Igneous Black",
      "Athletic Blue Metallic",
      "Geny Gray Metallic"
    ],
    "colourDetails": [
      {
        "name": "Pearl Igneous Black",
        "hex": "#000000"
      },
      {
        "name": "Athletic Blue Metallic",
        "hex": "#0063ad"
      },
      {
        "name": "Geny Gray Metallic",
        "hex": "#6b6a69"
      }
    ],
    "downpayment": 18000,
    "emi24": 3033,
    "emi36": 2121,
    "emi48": 1667,
    "active": true
  },
  "CB125H": {
    "code": "CB125H",
    "name": "Hornet 125",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 115485,
    "csdExShowroom": 0,
    "onRoadPrice": 141208,
    "tcs": "NA",
    "insurance": 8530,
    "rtoInd": 13557,
    "rtoComp": 34300,
    "rtoBh": 0,
    "std": 2742,
    "opt": 2564,
    "ew": 894,
    "ceramic": 1500,
    "rsa": 1200,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Pearl Siren Blue with Sports Red",
      "Pearl Igneous Black",
      "Pearl Siren Blue with Athletic Blue Metallic"
    ],
    "colourDetails": [
      {
        "name": "Pearl Siren Blue with Sports Red",
        "hex": "#a11a16"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#a11a16"
      },
      {
        "name": "Pearl Siren Blue with Athletic Blue Metallic",
        "hex": "#000000"
      }
    ],
    "downpayment": 27500,
    "emi24": 4588,
    "emi36": 3208,
    "emi48": 2521,
    "active": true
  },
  "UNICORN": {
    "code": "UNICORN",
    "name": "Unicorn",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "160 cc",
    "ccDisplacement": 160,
    "exShowroom": 115554,
    "csdExShowroom": 0,
    "onRoadPrice": 144953,
    "tcs": "NA",
    "insurance": 12790,
    "rtoInd": 13565,
    "rtoComp": 41000,
    "rtoBh": 0,
    "std": 2150,
    "opt": 1141,
    "ew": 894,
    "ceramic": 0,
    "rsa": 0,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Matt Axis Grey Metallic",
      "Radiant Red Metallic"
    ],
    "colourDetails": [
      {
        "name": "Matt Axis Grey Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Radiant Red Metallic",
        "hex": "#96141b"
      }
    ],
    "downpayment": 32000,
    "emi24": 5120,
    "emi36": 3680,
    "emi48": 2920,
    "active": true
  },
  "NX200RW": {
    "code": "NX200RW",
    "name": "NX 200",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "185 cc",
    "ccDisplacement": 185,
    "exShowroom": 161293,
    "csdExShowroom": 0,
    "onRoadPrice": 197669,
    "tcs": "NA",
    "insurance": 14043,
    "rtoInd": 18697,
    "rtoComp": 52500,
    "rtoBh": 0,
    "std": 2742,
    "opt": 1163,
    "ew": 894,
    "ceramic": 1500,
    "rsa": 1200,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Athletic Blue Metallic",
      "Pearl Igneous Black"
    ],
    "colourDetails": [
      {
        "name": "Athletic Blue Metallic",
        "hex": "#194C75"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#000000"
      }
    ],
    "downpayment": 42000,
    "emi24": 7042,
    "emi36": 4924,
    "emi48": 3870,
    "active": true
  },
  "HORNET2RW": {
    "code": "HORNET2RW",
    "name": "Hornet 2.0",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "185 cc",
    "ccDisplacement": 185,
    "exShowroom": 150299,
    "csdExShowroom": 0,
    "onRoadPrice": 184549,
    "tcs": "NA",
    "insurance": 13742,
    "rtoInd": 17464,
    "rtoComp": 44700,
    "rtoBh": 0,
    "std": 2150,
    "opt": 2564,
    "ew": 894,
    "ceramic": 1500,
    "rsa": 1200,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Matte Axis Grey Metallic",
      "Pearl Igneous Black",
      "Radiant Red Metallic"
    ],
    "colourDetails": [
      {
        "name": "Matte Axis Grey Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Radiant Red Metallic",
        "hex": "#831F2B"
      }
    ],
    "downpayment": 36000,
    "emi24": 5984,
    "emi36": 4184,
    "emi48": 3289,
    "active": true
  },
  "ACT110DLX": {
    "code": "ACT110DLX",
    "name": "Activa 110 DLX",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "110 cc",
    "ccDisplacement": 110,
    "exShowroom": 88954,
    "csdExShowroom": 0,
    "onRoadPrice": 110305,
    "tcs": "NA",
    "insurance": 7203,
    "rtoInd": 10581,
    "rtoComp": 36000,
    "rtoBh": 0,
    "std": 2830,
    "opt": 4083,
    "ew": 737,
    "ceramic": 1500,
    "rsa": 1200,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Mat Axis Gray Metallic",
      "Pearl Igneous Black",
      "Pearl Precious White",
      "Pearl Siren Blue",
      "Rebel Red Metallic"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Precious White",
        "hex": "#EDEDED"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      },
      {
        "name": "Rebel Red Metallic",
        "hex": "#831F2B"
      }
    ],
    "downpayment": 22000,
    "emi24": 3420,
    "emi36": 2480,
    "emi48": 1990,
    "active": true
  },
  "ACTIVA_E": {
    "code": "ACTIVA_E",
    "name": "Activa e:",
    "group": "Scooters",
    "segment": "EV",
    "cc": "EV",
    "exShowroom": 117000,
    "csdExShowroom": 0,
    "tcs": "NA",
    "insurance": 7500,
    "rtoInd": 4200,
    "rtoComp": 12000,
    "rtoBh": 0,
    "std": 2000,
    "opt": 1200,
    "ew": 2500,
    "ceramic": 0,
    "rsa": 1500,
    "helmets": 1200,
    "hypo": 500,
    "colors": [
      "Pearl Shallow Blue",
      "Pearl Serenity Blue",
      "Pearl Misty White"
    ],
    "downpayment": 30000,
    "emi24": 4850,
    "emi36": 3450,
    "emi48": 2740,
    "active": true,
    "onRoadPrice": 137600,
    "colourDetails": [
      {
        "name": "Pearl Shallow Blue",
        "hex": "#475569"
      },
      {
        "name": "Pearl Serenity Blue",
        "hex": "#475569"
      },
      {
        "name": "Pearl Misty White",
        "hex": "#475569"
      }
    ]
  },
  "ACT110STD": {
    "code": "ACT110STD",
    "colors": [
      "Mat Axis Gray Metallic",
      "Pearl Igneous Black",
      "Pearl Precious White",
      "Pearl Siren Blue",
      "Rebel Red Metallic"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Precious White",
        "hex": "#EDEDED"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      },
      {
        "name": "Rebel Red Metallic",
        "hex": "#831F2B"
      }
    ],
    "downpayment": 22000,
    "emi24": 3420,
    "emi36": 2480,
    "emi48": 1990,
    "rtoComp": 36000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Activa 110 STD",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "110 cc",
    "ccDisplacement": 110,
    "exShowroom": 78301,
    "onRoadPrice": 98250,
    "tcs": "NA",
    "insurance": 6997,
    "rtoInd": 9385,
    "std": 2830,
    "opt": 3883,
    "ew": 737,
    "helmets": 2248
  },
  "ACT110SMT": {
    "code": "ACT110SMT",
    "colors": [
      "Mat Axis Gray Metallic",
      "Pearl Igneous Black",
      "Pearl Precious White",
      "Pearl Siren Blue",
      "Rebel Red Metallic"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Precious White",
        "hex": "#EDEDED"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      },
      {
        "name": "Rebel Red Metallic",
        "hex": "#831F2B"
      }
    ],
    "downpayment": 22000,
    "emi24": 3420,
    "emi36": 2480,
    "emi48": 1990,
    "rtoComp": 36000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Activa 110 Smart",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "110 cc",
    "ccDisplacement": 110,
    "exShowroom": 92507,
    "onRoadPrice": 114325,
    "tcs": "NA",
    "insurance": 7272,
    "rtoInd": 10979,
    "std": 2830,
    "opt": 3998,
    "ew": 737,
    "helmets": 2248
  },
  "ACT110LTD": {
    "code": "ACT110LTD",
    "colors": [
      "Pearl Siren Blue",
      "Matte Steel Black Metallic"
    ],
    "colourDetails": [
      {
        "name": "Pearl Siren Blue",
        "hex": "#194C75"
      },
      {
        "name": "Matte Steel Black Metallic",
        "hex": "#282828"
      }
    ],
    "downpayment": 20500,
    "emi24": 3451,
    "emi36": 2413,
    "emi48": 1896,
    "rtoComp": 25700,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Activa 110 LMT ED",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "110 cc",
    "ccDisplacement": 110,
    "exShowroom": 87281,
    "onRoadPrice": 108412,
    "tcs": "NA",
    "insurance": 7171,
    "rtoInd": 10393,
    "std": 2830,
    "opt": 4083,
    "ew": 737,
    "helmets": 2248
  },
  "ACT125DLX": {
    "code": "ACT125DLX",
    "colors": [
      "Mat Axis Gray Metallic",
      "Pearl Deep Ground Gray",
      "Pearl Igneous Black",
      "Pearl Precious White",
      "Pearl Siren Blue"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Pearl Deep Ground Gray",
        "hex": "#b3b3b3"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Precious White",
        "hex": "#EDEDED"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      }
    ],
    "downpayment": 25000,
    "emi24": 3790,
    "emi36": 2710,
    "emi48": 2150,
    "rtoComp": 37500,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Activa 125 DLX",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 94374,
    "onRoadPrice": 115743,
    "tcs": "NA",
    "insurance": 7309,
    "rtoInd": 11189,
    "std": 2134,
    "opt": 3998,
    "ew": 737,
    "helmets": 2248
  },
  "ACT125SMT": {
    "code": "ACT125SMT",
    "colors": [
      "Mat Axis Gray Metallic",
      "Pearl Deep Ground Gray",
      "Pearl Igneous Black",
      "Pearl Precious White",
      "Pearl Siren Blue"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Pearl Deep Ground Gray",
        "hex": "#b3b3b3"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Precious White",
        "hex": "#EDEDED"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      }
    ],
    "downpayment": 25000,
    "emi24": 3790,
    "emi36": 2710,
    "emi48": 2150,
    "rtoComp": 37500,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Activa 125 Smart",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 98817,
    "onRoadPrice": 120770,
    "tcs": "NA",
    "insurance": 7395,
    "rtoInd": 11687,
    "std": 2134,
    "opt": 3998,
    "ew": 737,
    "helmets": 2248
  },
  "DIO110STD": {
    "code": "DIO110STD",
    "colors": [
      "Mat Axis Gray Metallic",
      "Mat Marvel Blue",
      "Pearl Igneous Black",
      "Pearl Igneous Black + Pearl Deep Ground Gray"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Mat Marvel Blue",
        "hex": "#0666b0"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Igneous Black + Pearl Deep Ground Gray",
        "hex": "#A39CAF"
      }
    ],
    "downpayment": 20000,
    "emi24": 3250,
    "emi36": 2350,
    "emi48": 1880,
    "rtoComp": 34000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Dio 110 STD",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "110 cc",
    "ccDisplacement": 110,
    "exShowroom": 74463,
    "onRoadPrice": 93907,
    "tcs": "NA",
    "insurance": 6922,
    "rtoInd": 8955,
    "std": 2830,
    "opt": 3656,
    "ew": 737,
    "helmets": 2248
  },
  "DIO110DLX": {
    "code": "DIO110DLX",
    "colors": [
      "Mat Axis Gray Metallic",
      "Mat Marvel Blue",
      "Pearl Igneous Black",
      "Pearl Igneous Black + Pearl Deep Ground Gray"
    ],
    "colourDetails": [
      {
        "name": "Mat Axis Gray Metallic",
        "hex": "#39383E"
      },
      {
        "name": "Mat Marvel Blue",
        "hex": "#0666b0"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Igneous Black + Pearl Deep Ground Gray",
        "hex": "#A39CAF"
      }
    ],
    "downpayment": 20000,
    "emi24": 3250,
    "emi36": 2350,
    "emi48": 1880,
    "rtoComp": 34000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Dio 110 DLX",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "110 cc",
    "ccDisplacement": 110,
    "exShowroom": 86891,
    "onRoadPrice": 107970,
    "tcs": "NA",
    "insurance": 7163,
    "rtoInd": 10349,
    "std": 2830,
    "opt": 3856,
    "ew": 737,
    "helmets": 2248
  },
  "DIO125STD": {
    "code": "DIO125STD",
    "colors": [
      "Mat Marvel Blue Metallic",
      "Imperial Red",
      "Pearl Deep Ground Gray (Stripe)",
      "Pearl Sports Yellow",
      "Pearl Igneous Black"
    ],
    "colourDetails": [
      {
        "name": "Mat Marvel Blue Metallic",
        "hex": "#0065ac"
      },
      {
        "name": "Imperial Red",
        "hex": "#a62d30"
      },
      {
        "name": "Pearl Deep Ground Gray (Stripe)",
        "hex": "#afb0ae"
      },
      {
        "name": "Pearl Sports Yellow",
        "hex": "#e5b71e"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      }
    ],
    "downpayment": 24000,
    "emi24": 4049,
    "emi36": 2831,
    "emi48": 2225,
    "rtoComp": 30200,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Dio 125 STD",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 93687,
    "onRoadPrice": 114965,
    "tcs": "NA",
    "insurance": 7295,
    "rtoInd": 11112,
    "std": 2134,
    "opt": 3658,
    "ew": 737,
    "helmets": 2248
  },
  "DIO125SMT": {
    "code": "DIO125SMT",
    "colors": [
      "Mat Marvel Blue Metallic",
      "Imperial Red",
      "Pearl Deep Ground Gray (Stripe)",
      "Pearl Sports Yellow",
      "Pearl Igneous Black"
    ],
    "colourDetails": [
      {
        "name": "Mat Marvel Blue Metallic",
        "hex": "#0065ac"
      },
      {
        "name": "Imperial Red",
        "hex": "#a62d30"
      },
      {
        "name": "Pearl Deep Ground Gray (Stripe)",
        "hex": "#afb0ae"
      },
      {
        "name": "Pearl Sports Yellow",
        "hex": "#e5b71e"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      }
    ],
    "downpayment": 24000,
    "emi24": 4049,
    "emi36": 2831,
    "emi48": 2225,
    "rtoComp": 30200,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Dio 125 Smart",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 98637,
    "onRoadPrice": 120566,
    "tcs": "NA",
    "insurance": 7391,
    "rtoInd": 11667,
    "std": 2134,
    "opt": 3658,
    "ew": 737,
    "helmets": 2248
  },
  "SHN100STD": {
    "code": "SHN100STD",
    "colors": [
      "Blue with Black",
      "Gray with Black",
      "Green with Black",
      "Orange with Black"
    ],
    "colourDetails": [
      {
        "name": "Blue with Black",
        "hex": "#a11a16"
      },
      {
        "name": "Gray with Black",
        "hex": "#0063ad"
      },
      {
        "name": "Green with Black",
        "hex": "#6b6a69"
      },
      {
        "name": "Orange with Black",
        "hex": "#00666a"
      }
    ],
    "downpayment": 18000,
    "emi24": 2980,
    "emi36": 2140,
    "emi48": 1710,
    "rtoComp": 31000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Shine 100 STD",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "100 cc",
    "ccDisplacement": 100,
    "exShowroom": 65640,
    "onRoadPrice": 83191,
    "tcs": "NA",
    "insurance": 7212,
    "rtoInd": 7295,
    "std": 2150,
    "opt": 1141,
    "ew": 894,
    "helmets": 2248
  },
  "SHN125DR": {
    "code": "SHN125DR",
    "colors": [
      "Matte Axis Gray Metallic",
      "Pearl Igneous Black",
      "Pearl Siren Blue",
      "Rebel Red Metallic",
      "Geny Gray Metallic"
    ],
    "colourDetails": [
      {
        "name": "Matte Axis Gray Metallic",
        "hex": "#545864"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      },
      {
        "name": "Rebel Red Metallic",
        "hex": "#831F2B"
      },
      {
        "name": "Geny Gray Metallic",
        "hex": "#585858"
      }
    ],
    "downpayment": 22000,
    "emi24": 3610,
    "emi36": 2590,
    "emi48": 2060,
    "rtoComp": 36500,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1500,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Shine 125 Drum",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 84429,
    "onRoadPrice": 105255,
    "tcs": "NA",
    "insurance": 7709,
    "rtoInd": 10073,
    "std": 2150,
    "opt": 1141,
    "ew": 894,
    "helmets": 2248
  },
  "SHN125DK": {
    "code": "SHN125DK",
    "colors": [
      "Matte Axis Gray Metallic",
      "Pearl Igneous Black",
      "Pearl Siren Blue",
      "Rebel Red Metallic",
      "Geny Gray Metallic"
    ],
    "colourDetails": [
      {
        "name": "Matte Axis Gray Metallic",
        "hex": "#545864"
      },
      {
        "name": "Pearl Igneous Black",
        "hex": "#282828"
      },
      {
        "name": "Pearl Siren Blue",
        "hex": "#21222B"
      },
      {
        "name": "Rebel Red Metallic",
        "hex": "#831F2B"
      },
      {
        "name": "Geny Gray Metallic",
        "hex": "#585858"
      }
    ],
    "downpayment": 22000,
    "emi24": 3610,
    "emi36": 2590,
    "emi48": 2060,
    "rtoComp": 36500,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1500,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "Shine 125 Disk",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 88789,
    "onRoadPrice": 110219,
    "tcs": "NA",
    "insurance": 7824,
    "rtoInd": 10562,
    "std": 2150,
    "opt": 1141,
    "ew": 894,
    "helmets": 2248
  },
  "SP125STD": {
    "code": "SP125STD",
    "colors": [
      "Imperial Red Metallic",
      "Mat Axis Grey Metallic​",
      "Mat Marvel Blue Metallic​",
      "Pearl Igneous Black​"
    ],
    "colourDetails": [
      {
        "name": "Imperial Red Metallic",
        "hex": "#96141b"
      },
      {
        "name": "Mat Axis Grey Metallic​",
        "hex": "#39383E"
      },
      {
        "name": "Mat Marvel Blue Metallic​",
        "hex": "#0666b0"
      },
      {
        "name": "Pearl Igneous Black​",
        "hex": "#000000"
      }
    ],
    "downpayment": 24000,
    "emi24": 3890,
    "emi36": 2790,
    "emi48": 2210,
    "rtoComp": 38000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1500,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "SP 125 STD",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 91048,
    "onRoadPrice": 112793,
    "tcs": "NA",
    "insurance": 7885,
    "rtoInd": 10816,
    "std": 2150,
    "opt": 1141,
    "ew": 894,
    "helmets": 2248
  },
  "SP125DLX": {
    "code": "SP125DLX",
    "colors": [
      "Imperial Red Metallic",
      "Mat Axis Grey Metallic​",
      "Mat Marvel Blue Metallic​",
      "Pearl Igneous Black​"
    ],
    "colourDetails": [
      {
        "name": "Imperial Red Metallic",
        "hex": "#96141b"
      },
      {
        "name": "Mat Axis Grey Metallic​",
        "hex": "#39383E"
      },
      {
        "name": "Mat Marvel Blue Metallic​",
        "hex": "#0666b0"
      },
      {
        "name": "Pearl Igneous Black​",
        "hex": "#000000"
      }
    ],
    "downpayment": 24000,
    "emi24": 3890,
    "emi36": 2790,
    "emi48": 2210,
    "rtoComp": 38000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1500,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "SP 125 DLX",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "125 cc",
    "ccDisplacement": 125,
    "exShowroom": 98636,
    "onRoadPrice": 121432,
    "tcs": "NA",
    "insurance": 8085,
    "rtoInd": 11667,
    "std": 2150,
    "opt": 1341,
    "ew": 894,
    "helmets": 2248
  },
  "SP160DK": {
    "code": "SP160DK",
    "colors": [
      "Pearl Igneous Black",
      "Pearl Deep Ground Gray",
      "Athletic Blue Metallic"
    ],
    "colourDetails": [
      {
        "name": "Pearl Igneous Black",
        "hex": "#1c1d21"
      },
      {
        "name": "Pearl Deep Ground Gray",
        "hex": "#b3b3b3"
      },
      {
        "name": "Athletic Blue Metallic",
        "hex": "#00268C"
      }
    ],
    "downpayment": 30500,
    "emi24": 5092,
    "emi36": 3560,
    "emi48": 2798,
    "rtoComp": 38000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "SP160 Disk",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "160 cc",
    "ccDisplacement": 160,
    "exShowroom": 118058,
    "onRoadPrice": 147806,
    "tcs": "NA",
    "insurance": 12858,
    "rtoInd": 13846,
    "std": 2150,
    "opt": 1341,
    "ew": 894,
    "helmets": 2248
  },
  "SP160RR": {
    "code": "SP160RR",
    "colors": [
      "Pearl Igneous Black",
      "Pearl Deep Ground Gray",
      "Athletic Blue Metallic"
    ],
    "colourDetails": [
      {
        "name": "Pearl Igneous Black",
        "hex": "#1c1d21"
      },
      {
        "name": "Pearl Deep Ground Gray",
        "hex": "#b3b3b3"
      },
      {
        "name": "Athletic Blue Metallic",
        "hex": "#00268C"
      }
    ],
    "downpayment": 30500,
    "emi24": 5092,
    "emi36": 3560,
    "emi48": 2798,
    "rtoComp": 38000,
    "rtoBh": 0,
    "csdExShowroom": 0,
    "rsa": 1200,
    "hypo": 500,
    "ceramic": 0,
    "active": true,
    "name": "SP160 RR Disk",
    "group": "Motorcycles",
    "segment": "RedWing",
    "cc": "160 cc",
    "ccDisplacement": 160,
    "exShowroom": 123567,
    "onRoadPrice": 154085,
    "tcs": "NA",
    "insurance": 13010,
    "rtoInd": 14464,
    "std": 2150,
    "opt": 1341,
    "ew": 894,
    "helmets": 2248
  },
  "ADV160": {
    "code": "ADV160",
    "name": "ADV 160",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "160 cc",
    "ccDisplacement": 160,
    "exShowroom": 170000,
    "csdExShowroom": 0,
    "rtoInd": 19674,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 13898,
    "ew": 894,
    "std": 1350,
    "rsa": 299,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 4000,
    "hypo": 500,
    "onRoadPrice": 208615,
    "colors": [
      "Matt Grey",
      "Grey",
      "Blue",
      "Mat Dune Yellow"
    ],
    "colourDetails": [
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      },
      {
        "name": "Mat Dune Yellow",
        "hex": "#ca8a04"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350STD": {
    "code": "CB350STD",
    "name": "CB350 STD",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 195200,
    "csdExShowroom": 0,
    "rtoInd": 24492,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14458,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18341,
    "hypo": 500,
    "onRoadPrice": 242828,
    "colors": [
      "Black",
      "Red",
      "Grey"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Red",
        "hex": "#dc2626"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350": {
    "code": "CB350",
    "name": "CB350 DLX",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 197900,
    "csdExShowroom": 0,
    "rtoInd": 24823,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14529,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18341,
    "hypo": 500,
    "onRoadPrice": 245930,
    "colors": [
      "Black",
      "Red",
      "Grey",
      "Blue"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Red",
        "hex": "#dc2626"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350CHR": {
    "code": "CB350CHR",
    "name": "CB350 Chrome",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 199900,
    "csdExShowroom": 0,
    "rtoInd": 25068,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14582,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18341,
    "hypo": 500,
    "onRoadPrice": 248228,
    "colors": [
      "Black",
      "Grey",
      "Blue"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350CSTD": {
    "code": "CB350CSTD",
    "name": "CB350 C STD",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 200300,
    "csdExShowroom": 0,
    "rtoInd": 25117,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14592,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18341,
    "hypo": 500,
    "onRoadPrice": 248687,
    "colors": [
      "Black",
      "Grey",
      "Brown",
      "Matt Axis",
      "Matt Grey"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Brown",
        "hex": "#78350f"
      },
      {
        "name": "Matt Axis",
        "hex": "#374151"
      },
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_brwc",
        "name": "Back Rest With Carrier",
        "partNo": "BRWC",
        "productType": "comfort",
        "amount": 5500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350C": {
    "code": "CB350C",
    "name": "CB350 C DLX",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 202700,
    "csdExShowroom": 0,
    "rtoInd": 25410,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14655,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18341,
    "hypo": 500,
    "onRoadPrice": 251443,
    "colors": [
      "Black",
      "Grey",
      "Matt Grey",
      "Matt Silver"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      },
      {
        "name": "Matt Silver",
        "hex": "#94a3b8"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_brwc",
        "name": "Back Rest With Carrier",
        "partNo": "BRWC",
        "productType": "comfort",
        "amount": 5500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350CSE": {
    "code": "CB350CSE",
    "name": "CB350 C DLX PRO Spe. ED",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 204700,
    "csdExShowroom": 0,
    "rtoInd": 25655,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14708,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18341,
    "hypo": 500,
    "onRoadPrice": 253741,
    "colors": [
      "Black",
      "Red"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Red",
        "hex": "#dc2626"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_brwc",
        "name": "Back Rest With Carrier",
        "partNo": "BRWC",
        "productType": "comfort",
        "amount": 5500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350RS": {
    "code": "CB350RS",
    "name": "CB350RS STD",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 199900,
    "csdExShowroom": 0,
    "rtoInd": 25068,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14582,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18270,
    "hypo": 500,
    "onRoadPrice": 248228,
    "colors": [
      "Black",
      "Matt Grey",
      "Blue"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "CB350RSN": {
    "code": "CB350RSN",
    "name": "CB350RS DLX",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "350 cc",
    "ccDisplacement": 348,
    "exShowroom": 202500,
    "csdExShowroom": 0,
    "rtoInd": 25386,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14650,
    "ew": 1999,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 18270,
    "hypo": 500,
    "onRoadPrice": 251214,
    "colors": [
      "Black",
      "Blue",
      "Red",
      "Grey",
      "Matt Grey"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      },
      {
        "name": "Red",
        "hex": "#dc2626"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "REBEL300EC": {
    "code": "REBEL300EC",
    "name": "Rebel 300 E-Clutch",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "300 cc",
    "ccDisplacement": 286,
    "exShowroom": 262000,
    "csdExShowroom": 0,
    "rtoInd": 34769,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 16565,
    "ew": 2599,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 4000,
    "hypo": 500,
    "onRoadPrice": 322612,
    "colors": [
      "Black",
      "Silver"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Silver",
        "hex": "#cbd5e1"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "REBEL300": {
    "code": "REBEL300",
    "name": "Rebel 300 STD",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "300 cc",
    "ccDisplacement": 286,
    "exShowroom": 222000,
    "csdExShowroom": 0,
    "rtoInd": 29873,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 15411,
    "ew": 2199,
    "std": 2180,
    "rsa": 1999,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 4000,
    "hypo": 500,
    "onRoadPrice": 276162,
    "colors": [
      "Black",
      "Silver"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Silver",
        "hex": "#cbd5e1"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "NX500": {
    "code": "NX500",
    "name": "NX 500",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "471 cc",
    "ccDisplacement": 471,
    "exShowroom": 743900,
    "csdExShowroom": 0,
    "rtoInd": 154456,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 38320,
    "ew": 8049,
    "std": 200,
    "rsa": 1999,
    "servCharges": 5000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4500,
    "opt": 7500,
    "hypo": 500,
    "onRoadPrice": 953424,
    "colors": [
      "Black",
      "White"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "White",
        "hex": "#f8fafc"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "HORNET2BW": {
    "code": "HORNET2BW",
    "name": "Hornet 2.0 (BigWing)",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "184 cc",
    "ccDisplacement": 184,
    "exShowroom": 150299,
    "csdExShowroom": 0,
    "rtoInd": 17464,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 13742,
    "ew": 894,
    "std": 2150,
    "rsa": 0,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 7486,
    "hypo": 500,
    "onRoadPrice": 187049,
    "colors": [
      "Black",
      "Blue",
      "Red",
      "Matt Grey"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      },
      {
        "name": "Red",
        "hex": "#dc2626"
      },
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "NX200BW": {
    "code": "NX200BW",
    "name": "NX 200 (BigWing)",
    "group": "BigBikes",
    "segment": "BigWing",
    "cc": "184 cc",
    "ccDisplacement": 184,
    "exShowroom": 161293,
    "csdExShowroom": 0,
    "rtoInd": 18697,
    "rtoComp": 0,
    "rtoBh": 0,
    "insurance": 14043,
    "ew": 894,
    "std": 2742,
    "rsa": 0,
    "servCharges": 1000,
    "tcs": "NA",
    "helmets": 1500,
    "ceramic": 4000,
    "opt": 7486,
    "hypo": 500,
    "onRoadPrice": 200169,
    "colors": [
      "Black",
      "Blue",
      "Red"
    ],
    "colourDetails": [
      {
        "name": "Black",
        "hex": "#111827"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      },
      {
        "name": "Red",
        "hex": "#dc2626"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true,
    "mappedAccessories": [
      {
        "id": "bw_lgs",
        "name": "Leg Guard",
        "partNo": "LGS",
        "productType": "safety and protection",
        "amount": 2180,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_bflg",
        "name": "Butterfly Leg Guard",
        "partNo": "BFLG",
        "productType": "safety and protection",
        "amount": 3800,
        "isStandard": true,
        "isPriceEditable": false
      },
      {
        "id": "bw_br",
        "name": "Back Rest",
        "partNo": "BR",
        "productType": "comfort",
        "amount": 3578,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_kg",
        "name": "Knuckle Guard",
        "partNo": "KG",
        "productType": "safety and protection",
        "amount": 2300,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sc",
        "name": "Seat Cover",
        "partNo": "SC",
        "productType": "comfort",
        "amount": 709,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_bc",
        "name": "Body Cover",
        "partNo": "BC",
        "productType": "protection",
        "amount": 914,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sp",
        "name": "Skid Plate",
        "partNo": "SP",
        "productType": "safety and protection",
        "amount": 1790,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_lv",
        "name": "Long Visor",
        "partNo": "LV",
        "productType": "touring",
        "amount": 2677,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_sv",
        "name": "Short Visor",
        "partNo": "SV",
        "productType": "styling",
        "amount": 2200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_tp",
        "name": "Tank Pad",
        "partNo": "TP",
        "productType": "styling",
        "amount": 330,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_cc",
        "name": "Ceramic Coating",
        "partNo": "CC",
        "productType": "protection",
        "amount": 4000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_gc",
        "name": "Graphene Coating",
        "partNo": "GC",
        "productType": "protection",
        "amount": 5000,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_c",
        "name": "Carrier",
        "partNo": "C",
        "productType": "touring",
        "amount": 3233,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hf",
        "name": "Helmet Full",
        "partNo": "HF",
        "productType": "riding gear",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hh",
        "name": "Helmet Half",
        "partNo": "HH",
        "productType": "riding gear",
        "amount": 1200,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_hb",
        "name": "Helmet Bluetooth",
        "partNo": "HB",
        "productType": "riding gear",
        "amount": 2500,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_mh",
        "name": "Mobile Holder",
        "partNo": "MH",
        "productType": "utility",
        "amount": 1800,
        "isStandard": false,
        "isPriceEditable": true
      },
      {
        "id": "bw_fg",
        "name": "Fog Lamps",
        "partNo": "FG",
        "productType": "lighting",
        "amount": 7500,
        "isStandard": false,
        "isPriceEditable": true
      }
    ]
  },
  "ADV160RW": {
    "code": "ADV160RW",
    "name": "ADV 160",
    "group": "Scooters",
    "segment": "RedWing",
    "cc": "160 cc",
    "ccDisplacement": 160,
    "exShowroom": 170000,
    "csdExShowroom": 0,
    "onRoadPrice": 208064,
    "tcs": "NA",
    "insurance": 13898,
    "rtoInd": 19674,
    "rtoComp": 0,
    "rtoBh": 0,
    "std": 1350,
    "opt": 0,
    "ew": 894,
    "ceramic": 0,
    "rsa": 0,
    "helmets": 2248,
    "hypo": 500,
    "colors": [
      "Matt Grey",
      "Grey",
      "Blue",
      "Mat Dune Yellow"
    ],
    "colourDetails": [
      {
        "name": "Matt Grey",
        "hex": "#4b5563"
      },
      {
        "name": "Grey",
        "hex": "#6b7280"
      },
      {
        "name": "Blue",
        "hex": "#2563eb"
      },
      {
        "name": "Mat Dune Yellow",
        "hex": "#ca8a04"
      }
    ],
    "downpayment": 0,
    "emi24": 0,
    "emi36": 0,
    "emi48": 0,
    "active": true
  }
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
export const REDWING_STANDARD_ACCESSORIES: Array<{ id: string; code: string; name: string; amount: number; applies: "all" | "scooter" | "motorcycle" }> = [
  { id: "rw_ss", code: "SS", name: "Side Stand", amount: 242, applies: "scooter" },
  { id: "rw_lf", code: "LF", name: "Ladies Footrest", amount: 969, applies: "scooter" },
  { id: "rw_npb", code: "NPB", name: "No Plate Bracket", amount: 350, applies: "all" },
  { id: "rw_lg", code: "LG", name: "Leg Guard Set", amount: 985, applies: "motorcycle" },
  { id: "rw_srv", code: "SRV", name: "Service Charges", amount: 1000, applies: "all" },
];

export const REDWING_OPTIONAL_ACCESSORIES: Array<{ id: string; code: string; name: string; amount: number; applies: "all" | "scooter" | "motorcycle" }> = [
  { id: "rw_gss", code: "GSS", name: "Guard Set Scooter", amount: 2315, applies: "scooter" },
  { id: "rw_sfm", code: "SFM", name: "Floor Mat Scooter", amount: 342, applies: "scooter" },
  { id: "rw_sc", code: "SC", name: "Seat Cover Scooter", amount: 486, applies: "scooter" },
  { id: "rw_scm", code: "SCM", name: "Seat Cover Motorcycle", amount: 486, applies: "motorcycle" },
  { id: "rw_gc", code: "GC", name: "Grip Cover", amount: 75, applies: "all" },
  { id: "rw_vc", code: "VC", name: "Vehicle Cover", amount: 425, applies: "all" },
  { id: "rw_hf", code: "HF", name: "Helmet Full", amount: 1100, applies: "all" },
  { id: "rw_hh", code: "HH", name: "Helmet Half", amount: 950, applies: "all" },
  { id: "rw_cc", code: "CC", name: "Ceramic Coating", amount: 4000, applies: "all" },
  { id: "rw_msc", code: "MSC", name: "Meter Screen Guard", amount: 200, applies: "scooter" },
];

export const CD_STANDARD_ACCESSORIES = REDWING_STANDARD_ACCESSORIES;
export const CD_OPTIONAL_ACCESSORIES = REDWING_OPTIONAL_ACCESSORIES;

export const BIGWING_STANDARD_ACCESSORIES: Array<{ id: string; code: string; name: string; amount: number }> = [
  { id: "bw_std_lgs", code: "LGS", name: "Leg Guard", amount: 2180 },
  { id: "bw_std_bflg", code: "BFLG", name: "Butterfly Leg Guard", amount: 3800 },
];

export const BIGWING_OPTIONAL_ACCESSORIES: Array<{ id: string; code: string; name: string; amount: number; models?: string[] }> = [
  { id: "bw_opt_br", code: "BR", name: "Back Rest", amount: 3578 },
  { id: "bw_opt_brwc", code: "BRWC", name: "Back Rest With Carrier", amount: 5500, models: ["CB350CSTD", "CB350C", "CB350CSE"] },
  { id: "bw_opt_kg", code: "KG", name: "Knuckle Guard", amount: 2300 },
  { id: "bw_opt_sc", code: "SC", name: "Seat Cover", amount: 709 },
  { id: "bw_opt_bc", code: "BC", name: "Body Cover", amount: 914 },
  { id: "bw_opt_sp", code: "SP", name: "Skid Plate", amount: 1790 },
  { id: "bw_opt_lv", code: "LV", name: "Long Visor", amount: 2677 },
  { id: "bw_opt_sv", code: "SV", name: "Short Visor", amount: 2200 },
  { id: "bw_opt_tp", code: "TP", name: "Tank Pad", amount: 330 },
  { id: "bw_opt_cc", code: "CC", name: "Ceramic Coating", amount: 4000 },
  { id: "bw_opt_gc", code: "GC", name: "Graphene Coating", amount: 5000 },
  { id: "bw_opt_c", code: "C", name: "Carrier", amount: 3233 },
  { id: "bw_opt_hf", code: "HF", name: "Helmet Full", amount: 1800 },
  { id: "bw_opt_hh", code: "HH", name: "Helmet Half", amount: 1200 },
  { id: "bw_opt_hb", code: "HB", name: "Helmet Bluetooth", amount: 2500 },
  { id: "bw_opt_mh", code: "MH", name: "Mobile Holder", amount: 1800 },
  { id: "bw_opt_fg", code: "FG", name: "Fog Lamps", amount: 7500 },
];

export function isRedWingScooter(modelCode?: string, modelName?: string, group?: string): boolean {
  const hay = `${modelCode || ""} ${modelName || ""} ${group || ""}`.toLowerCase();
  return hay.includes("activa") || hay.includes("dio") || hay.includes("scooter");
}

export function buildDefaultAccessories(stdCheckedIds?: string[]): AccessoryItem[] {
  const allowAll = !stdCheckedIds;
  return [
    ...REDWING_STANDARD_ACCESSORIES.map((a) => ({
      id: a.id,
      name: `${a.name} (${a.code})`,
      kind: "std" as const,
      amount: a.amount,
      checked: allowAll ? a.applies === "all" || a.applies === "scooter" : stdCheckedIds.includes(a.id),
      foc: false,
    })),
    ...REDWING_OPTIONAL_ACCESSORIES.map((a) => ({
      id: a.id,
      name: `${a.name} (${a.code})`,
      kind: "opt" as const,
      amount: a.amount,
      checked: false,
      foc: false,
    })),
  ];
}

export function buildAccessoriesForBooking(
  modelCode?: string,
  businessLine?: string,
  liveMaster?: Record<string, AccessoryMasterEntry>
): AccessoryItem[] {
  const code = (modelCode || "").trim().toUpperCase();
  const mm = code ? findModelMaster(code) : undefined;
  // ADV160RW (RedWing) intentionally inherits BigWing accessories & colors
  const isBwOrAdv =
    code === "ADV160RW" ||
    (businessLine || "").toLowerCase().includes("bigwing") ||
    (mm?.segment || "").toLowerCase().includes("bigwing") ||
    (mm?.group || "").toLowerCase().includes("bigbikes");
  const isScooter = isRedWingScooter(code, mm?.name, mm?.group);

  // Use live Accessories Master from DB when available (respects new items, edited prices & ↑/↓ sort order)
  const masterEntries = liveMaster ? Object.values(liveMaster).filter((a) => a && a.active !== false) : [];
  if (masterEntries.length > 0) {
    const matchesDivision = (a: AccessoryMasterEntry) => {
      const div = (a.division || "Both").toLowerCase().replace(/\s+/g, "");
      if (div === "both" || div === "") return true;
      return isBwOrAdv ? div.includes("bigwing") : div.includes("redwing");
    };
    const matchesModel = (a: AccessoryMasterEntry) => {
      const app = (a.modelApplicability || "").trim().toLowerCase();
      if (!app || app === "all" || app === "all models") return true;
      if (app === "scooter" || app === "scooters") return !isBwOrAdv && isScooter;
      if (app === "motorcycle" || app === "motorcycles" || app === "bikes") return !isBwOrAdv && !isScooter;
      if (!code) return true;
      const tokens = app.split(/[,;/|]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
      return tokens.includes(code);
    };

    const sorted = masterEntries
      .filter((a) => matchesDivision(a) && matchesModel(a))
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "std" ? -1 : 1;
        const sa = typeof a.sortOrder === "number" ? a.sortOrder : 9999;
        const sb = typeof b.sortOrder === "number" ? b.sortOrder : 9999;
        if (sa !== sb) return sa - sb;
        return a.name.localeCompare(b.name);
      });

    const mapped: AccessoryItem[] = sorted.map((a) => {
      const label = a.partNo && !a.name.includes(`(${a.partNo})`) ? `${a.name} (${a.partNo})` : a.name;
      const isSrv =
        (a.partNo || "").toUpperCase() === "SRV" || a.name.toLowerCase().includes("service charge");
      const defaultChecked =
        a.kind === "std"
          ? isBwOrAdv
            ? (a.partNo || "").toUpperCase() === "LGS" || isSrv
            : true
          : false;
      return {
        id: a.id,
        name: label,
        kind: a.kind,
        amount: Number(a.amount) || 0,
        checked: defaultChecked,
        foc: false,
      };
    });

    const hasSrv = mapped.some(
      (a) => a.kind === "std" && (a.id === "rw_srv" || a.id === "bw_srv" || a.name.toLowerCase().includes("service charge"))
    );
    if (!hasSrv) {
      mapped.push({
        id: isBwOrAdv ? "bw_srv" : "rw_srv",
        name: "Service Charges (SRV)",
        kind: "std",
        amount: 1000,
        checked: true,
        foc: false,
      });
    }
    return mapped;
  }

  // Fallback to hardcoded starter lists if live master is not loaded yet
  if (isBwOrAdv) {
    const bwStd = BIGWING_STANDARD_ACCESSORIES.map((a) => ({
      id: a.id,
      name: `${a.name} (${a.code})`,
      kind: "std" as const,
      amount: a.amount,
      checked: a.code === "LGS" || a.code === "SRV",
      foc: false,
    }));
    const hasSrv = bwStd.some((a) => a.name.toLowerCase().includes("service charge") || a.id === "bw_srv");
    if (!hasSrv) {
      bwStd.push({
        id: "bw_srv",
        name: "Service Charges (SRV)",
        kind: "std" as const,
        amount: 1000,
        checked: true,
        foc: false,
      });
    }
    return [
      ...bwStd,
      ...BIGWING_OPTIONAL_ACCESSORIES.filter(
        (a) => !a.models || a.models.length === 0 || (code && a.models.includes(code))
      ).map((a) => ({
        id: a.id,
        name: `${a.name} (${a.code})`,
        kind: "opt" as const,
        amount: a.amount,
        checked: false,
        foc: false,
      })),
    ];
  }

  const matchType = (applies: "all" | "scooter" | "motorcycle") =>
    applies === "all" || (isScooter ? applies === "scooter" : applies === "motorcycle");

  return [
    ...REDWING_STANDARD_ACCESSORIES.filter((a) => matchType(a.applies)).map((a) => ({
      id: a.id,
      name: `${a.name} (${a.code})`,
      kind: "std" as const,
      amount: a.amount,
      checked: true,
      foc: false,
    })),
    ...REDWING_OPTIONAL_ACCESSORIES.filter((a) => matchType(a.applies)).map((a) => ({
      id: a.id,
      name: `${a.name} (${a.code})`,
      kind: "opt" as const,
      amount: a.amount,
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

// Parivahan 14-slot upload order (BigWing 22 Dec meeting — Form 20 Pg 3 is #1!) + backup address proofs & post-passing
export const DOC_DEFS: DocDefinition[] = [
  { key: "form20_3", cat: "rto", catLabel: "RTO", name: "1. Form 20 - Pg 3", prefix: "FORM20_PG3_", ext: ".pdf", sizeKB: 178, baseRequired: true },
  { key: "dc", cat: "rto", catLabel: "RTO", name: "2. DC (Disclaimer)", prefix: "DC_", ext: ".pdf", sizeKB: 168, baseRequired: true },
  { key: "form22", cat: "rto", catLabel: "RTO", name: "3. Form 22", prefix: "FORM22_", ext: ".pdf", sizeKB: 180, baseRequired: true },
  { key: "pan", cat: "kyc", catLabel: "KYC", name: "4. PAN Card", prefix: "PAN_", ext: ".pdf", sizeKB: 142, baseRequired: true },
  { key: "vehicle_photo", cat: "rto", catLabel: "RTO", name: "5. Vehicle Photo", prefix: "VEHICLE_PHOTO_", ext: ".pdf", sizeKB: 160, baseRequired: true },
  { key: "invoice", cat: "rto", catLabel: "RTO", name: "6. Invoice", prefix: "INVOICE_", ext: ".pdf", sizeKB: 176, baseRequired: true },
  { key: "chassis_print", cat: "rto", catLabel: "RTO", name: "7. Chassis Photo / Pencil Print", prefix: "CHASSIS_", ext: ".pdf", sizeKB: 160, baseRequired: true },
  { key: "form21", cat: "rto", catLabel: "RTO", name: "8. Form 21", prefix: "FORM21_", ext: ".pdf", sizeKB: 178, baseRequired: true },
  { key: "form60", cat: "rto", catLabel: "RTO", name: "9. Form 60 (Co/BH)", prefix: "FORM60_", ext: ".pdf", sizeKB: 170, baseRequired: false },
  { key: "form20_1", cat: "rto", catLabel: "RTO", name: "10. Form 20 - Pg 1", prefix: "FORM20_PG1_", ext: ".pdf", sizeKB: 185, baseRequired: true },
  { key: "form20_2", cat: "rto", catLabel: "RTO", name: "11. Form 20 - Pg 2 (Opt)", prefix: "FORM20_PG2_", ext: ".pdf", sizeKB: 175, baseRequired: false },
  { key: "form20_4", cat: "rto", catLabel: "RTO", name: "12. Form 20 - Pg 4 (Opt)", prefix: "FORM20_PG4_", ext: ".pdf", sizeKB: 175, baseRequired: false },
  { key: "light", cat: "kyc", catLabel: "KYC", name: "13. Light Bill (Own / Rented)", prefix: "LIGHT_BILL_", ext: ".pdf", sizeKB: 180, baseRequired: true },
  { key: "aadhaar", cat: "kyc", catLabel: "KYC", name: "14. Aadhaar Card", prefix: "AADHAAR_", ext: ".pdf", sizeKB: 180, baseRequired: true },
  { key: "rent", cat: "kyc", catLabel: "KYC", name: "Rent Agreement", prefix: "RENT_AGR_", ext: ".pdf", sizeKB: 185, baseRequired: false },
  { key: "passport", cat: "kyc", catLabel: "KYC", name: "Passport", prefix: "PASSPORT_", ext: ".pdf", sizeKB: 172, baseRequired: false },
  { key: "voter", cat: "kyc", catLabel: "KYC", name: "Voter ID", prefix: "VOTER_ID_", ext: ".pdf", sizeKB: 164, baseRequired: false },
  { key: "index2", cat: "kyc", catLabel: "KYC", name: "Index 2", prefix: "INDEX_2_", ext: ".pdf", sizeKB: 182, baseRequired: false },
  { key: "prop_tax", cat: "kyc", catLabel: "KYC", name: "Property Tax Receipt", prefix: "PROP_TAX_", ext: ".pdf", sizeKB: 170, baseRequired: false },
  { key: "other", cat: "kyc", catLabel: "KYC", name: "Other Document", prefix: "OTHER_", ext: ".pdf", sizeKB: 170, baseRequired: false },
  { key: "insurance", cat: "rto", catLabel: "REC", name: "Insurance (Record Only)", prefix: "INSURANCE_", ext: ".pdf", sizeKB: 182, baseRequired: false },
  { key: "tax", cat: "tax", catLabel: "TAX", name: "Tax Receipt", prefix: "TAX_RECEIPT_", ext: ".pdf", sizeKB: 158, baseRequired: false },
  { key: "disha_pic", cat: "tax", catLabel: "DISHA", name: "Disha Portal Pic", prefix: "DISHA_PIC_", ext: ".jpg", sizeKB: 170, baseRequired: false },
  { key: "hsrp", cat: "tax", catLabel: "HSRP", name: "HSRP Pic", prefix: "HSRP_PIC_", ext: ".jpg", sizeKB: 174, baseRequired: false },
  { key: "ew_doc", cat: "rto", catLabel: "PDI", name: "EW Document (Extended Warranty)", prefix: "EW_DOC_", ext: ".pdf", sizeKB: 165, baseRequired: false },
  { key: "rsa_doc", cat: "rto", catLabel: "PDI", name: "RSA Document (Roadside Assist)", prefix: "RSA_DOC_", ext: ".pdf", sizeKB: 165, baseRequired: false },
  { key: "acc_bill", cat: "rto", catLabel: "PDI", name: "Accessories Bill", prefix: "ACC_BILL_", ext: ".pdf", sizeKB: 165, baseRequired: false },
];

export const BOOKING_EXTRA_DOCS: Record<Exclude<BookingType, "Normal">, DocDefinition[]> = {
  CSD: [
    { key: "csd", cat: "csd", catLabel: "CSD", name: "CSD Service Letter", prefix: "CSD_ID_", ext: ".pdf", sizeKB: 175, baseRequired: true },
    { key: "csd_canteen", cat: "csd", catLabel: "CSD", name: "Grocery / Canteen Card", prefix: "CSD_CANTEEN_", ext: ".pdf", sizeKB: 165, baseRequired: true },
    { key: "csd_salary", cat: "csd", catLabel: "CSD", name: "CSD Salary Slip", prefix: "CSD_SALARY_", ext: ".pdf", sizeKB: 165, baseRequired: true },
    { key: "csd_allotment", cat: "csd", catLabel: "CSD", name: "CSD Allotment Letter", prefix: "CSD_ALLOT_", ext: ".pdf", sizeKB: 170, baseRequired: true },
  ],
  Corporate: [
    { key: "corp_gst", cat: "corp", catLabel: "CORP", name: "Company GST + Auth Letter", prefix: "CORP_GST_", ext: ".pdf", sizeKB: 180, baseRequired: true },
  ],
  BH: [
    { key: "bh_company_id", cat: "rto", catLabel: "BH", name: "Company ID Card (BH)", prefix: "BH_COMP_ID_", ext: ".pdf", sizeKB: 160, baseRequired: true },
    { key: "bh_salary_slips", cat: "rto", catLabel: "BH", name: "Salary Slips (Last 3 Months)", prefix: "BH_SALARY_", ext: ".pdf", sizeKB: 185, baseRequired: true },
  ]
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
    lowQuality: false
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
    // Migrate legacy "ic" slot safely into "form60" while preserving any uploaded file
    const prev =
      byKey.get(def.key) ?? (def.key === "form60" ? byKey.get("ic") : undefined);
    if (prev) {
      return {
        ...prev,
        key: def.key,
        cat: def.cat,
        catLabel: def.catLabel,
        name: def.name,
        prefix: def.prefix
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
      lowQuality: false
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
  return `${mon}_VI_${ch4}_${full || "CUSTOMER"}`;
}

export function isCashBooking(financier?: string): boolean {
  const f = (financier || "").trim();
  if (!f) return true;
  return /^(cash|none|self)/i.test(f);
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
  isBhOrCsd: boolean;
  docsMergedOverridden: boolean;
  docsMergedOverrideNote?: string;
  readyForRto: boolean;
}

const ADDRESS_PROOF_KEYS = ["light", "rent", "passport", "voter", "index2", "prop_tax"];

export function evaluateSmartKycAndRto(c: BookingRecord): SmartKycEvaluation {
  const bType: BookingType = c.bookingType ?? "Normal";
  const defs = getDocDefsForBookingType(bType);
  const requiredKeys = new Set<string>(defs.filter((d) => d.baseRequired).map((d) => d.key));

  // Form 60 is mandatory ONLY for Company/Corporate and BH Passing (optional for Normal)
  if (bType === "Corporate" || bType === "BH" || c.passingType === "BH" || c.rtoType === "BH") {
    requiredKeys.add("form60");
  }
  // CSD Service Letter carries permanent + current address -> Light Bill optional for CSD
  if (bType === "CSD") {
    requiredKeys.delete("light");
  }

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
    if (d.uploaded && d.sizeKB > 200) {
      warnings.push({
        docKey: d.key,
        docName: d.name,
        message: `${d.name} is ${d.sizeKB} KB (exceeds 200 KB Parivahan limit).`,
        mandatory: isMand
      });
    }
    if (d.uploaded && d.lowQuality) {
      warnings.push({
        docKey: d.key,
        docName: d.name,
        message: `${d.name} flagged as blurry/low legibility.`,
        mandatory: isMand
      });
    }
    if (d.ocrMismatch) {
      warnings.push({
        docKey: d.key,
        docName: d.name,
        message: `${d.name}: ${d.ocrMismatch}`,
        mandatory: isMand
      });
    }
  }

  if (hasAddressMismatch && uploadedAddrProofs.length < 2) {
    warnings.push({
      docKey: "light",
      docName: "KYC Address",
      message: "Aadhaar address differs from current proof — 2nd current address proof (Light Bill + Rent Agr/Index 2) required.",
      mandatory: true
    });
  }

  const requiredDocs = c.docs.filter((d) => requiredKeys.has(d.key));
  const readyDocs = requiredDocs.filter((d) => d.uploaded && d.sizeKB <= 200);

  const hasMandatoryWarning = warnings.some((w) => w.mandatory);
  const managerOverridden = Boolean(c.approvals.managerWarningOverrideBy);
  const requiresManagerOverride = hasMandatoryWarning && !managerOverridden;
  const isBhOrCsd = bType === "BH" || bType === "CSD" || c.passingType === "BH" || c.rtoType === "BH";
  const docsMergedOverridden = isBhOrCsd && Boolean(c.approvals.docsMergedOverrideBy);
  const hasOversizedUploaded = c.docs.some((d) => d.uploaded && d.sizeKB > 200);

  const readyForRto =
    c.approvals.accountsOk &&
    !hasOversizedUploaded &&
    ((readyDocs.length === requiredDocs.length && !requiresManagerOverride) || docsMergedOverridden);

  return {
    totalDocs: c.docs.length,
    requiredCount: requiredDocs.length,
    readyCount: readyDocs.length,
    requiredKeys,
    addressProofStatus,
    warnings,
    requiresManagerOverride,
    managerOverridden,
    isBhOrCsd,
    docsMergedOverridden,
    docsMergedOverrideNote: c.approvals.docsMergedOverrideNote,
    readyForRto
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
    passingType: "MH-61",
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
    ],
    accessories: buildDefaultAccessories(),
    receipts: [
      { receiptNo: "10211", label: "Recp 1", date: "18-11-2026", mode: "Cash", amount: 25000, uploaded: true, sizeKB: 148 },
      { receiptNo: "10214", label: "Recp 2", date: "20-11-2026", mode: "UPI", amount: 10000, uploaded: true, sizeKB: 132 },
      { receiptNo: "10219", label: "Recp 3", date: "22-11-2026", mode: "Card", amount: 23000, uploaded: true, sizeKB: 156 },
      { receiptNo: "10225", label: "Recp 4", date: "25-11-2026", mode: "JV", amount: 165500, uploaded: true, sizeKB: 164 },
    ],
    docs: buildDocs("7536", ["aadhaar", "pan", "light", "form20_1", "form20_3", "invoice", "insurance", "form21", "dc", "form22", "form60", "tax", "hsrp"], "Normal"),
    approvals: {
      passingOk: true,
      passingName: "R. Kulkarni",
      accountsOk: false,
      taxPressName: "M. Joshi",
      taxPaid: false,
      hsrpOrdered: false,
      hsrpOrderDate: "2026-11-28",
      hsrpRecdDate: ""
    }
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
    passingType: "MH-61",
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
      hsrpRecdDate: ""
    }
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
    passingType: "MH-61",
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
      hsrpRecdDate: ""
    }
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
      hsrpRecdDate: ""
    }
  },
];
