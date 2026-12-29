import { NextRequest, NextResponse } from "next/server";
import { BOOKING_EXTRA_DOCS, DOC_DEFS } from "@/lib/model-master";

interface AnalyzeRequest {
  rawFilename: string;
  dataUrl?: string;
  docKey?: string;
  sizeKB: number;
  lowQuality?: boolean;
  chassisNo: string;
  engineNo?: string;
  customerName: string;
  pinCode: string;
  customerAddress?: string;
  aadhaarAddress?: string;
}

const ALL_DOC_DEFS = [
  ...DOC_DEFS,
  ...BOOKING_EXTRA_DOCS.CSD,
  ...BOOKING_EXTRA_DOCS.Corporate,
  ...BOOKING_EXTRA_DOCS.Exchange,
];

const KEYWORD_MAP: Array<{ key: string; patterns: RegExp[] }> = [
  { key: "aadhaar", patterns: [/aadhar/i, /aadhaar/i, /uidai/i] },
  { key: "pan", patterns: [/\bpan\b/i, /income.?tax/i] },
  { key: "light", patterns: [/light/i, /elec/i, /mseb/i, /msedcl/i] },
  { key: "rent", patterns: [/rent/i, /agr/i, /lease/i] },
  { key: "passport", patterns: [/passport/i] },
  { key: "voter", patterns: [/voter/i, /epic/i, /election/i] },
  { key: "csd", patterns: [/csd/i, /canteen/i, /defence/i, /army/i, /navy/i, /airforce/i] },
  { key: "index2", patterns: [/index.?2/i, /ind2/i] },
  { key: "form20_1", patterns: [/form.?20.?1/i, /f20.?1/i, /pg.?1/i] },
  { key: "form20_3", patterns: [/form.?20.?3/i, /f20.?3/i, /pg.?3/i] },
  { key: "invoice", patterns: [/inv/i, /tax.?inv/i] },
  { key: "insurance", patterns: [/insur/i, /policy/i, /cover/i] },
  { key: "form21", patterns: [/form.?21/i, /f21/i, /sale.?cert/i] },
  { key: "dc", patterns: [/\bdc\b/i, /delivery.?chal/i] },
  { key: "form22", patterns: [/form.?22/i, /f22/i, /road.?worth/i] },
  { key: "ic", patterns: [/\bic\b/i, /insp/i, /pencil/i, /chassis/i] },
  { key: "tax", patterns: [/tax/i, /challan/i, /rto.?pay/i] },
  { key: "hsrp", patterns: [/hsrp/i, /plate/i] },
];

async function runGeminiVision(body: AnalyzeRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !body.dataUrl || !body.dataUrl.includes(",")) return null;

  const [meta, base64Data] = body.dataUrl.split(",", 2);
  const mimeMatch = meta.match(/^data:([^;]+);base64$/i);
  const mimeType = mimeMatch?.[1] || "image/jpeg";
  if (!mimeType.startsWith("image/") && mimeType !== "application/pdf") return null;

  const validKeys = ALL_DOC_DEFS.map((d) => d.key).join(", ");
  const prompt = `You are an RTO document verification AI for Yash Honda dealership (Parivahan Vahan 4.0).
Analyze this document and return STRICT JSON only (no markdown):
{
  "detectedKey": "<one of: ${validKeys}>",
  "legible": true or false,
  "legibilityReason": "<short reason if blurry/cropped/glare>",
  "extractedName": "<name on doc or empty>",
  "extractedAddress": "<full address on doc or empty>",
  "extractedPin": "<6-digit PIN or empty>",
  "extractedChassis": "<last 4+ chars of chassis or empty>"
}
Expected booking context: Customer="${body.customerName}", Address="${body.customerAddress || ""}", PIN="${body.pinCode}", Chassis="${body.chassisNo}".`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }, { inlineData: { mimeType, data: base64Data } }],
          },
        ],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
    }
  );

  if (!res.ok) return null;
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  return JSON.parse(text) as {
    detectedKey?: string;
    legible?: boolean;
    legibilityReason?: string;
    extractedName?: string;
    extractedAddress?: string;
    extractedPin?: string;
    extractedChassis?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AnalyzeRequest;
    const raw = (body.rawFilename || "").trim();
    const chassis = ((body.chassisNo || "7536").slice(-4) || "7536").toUpperCase();

    const vision = await runGeminiVision(body).catch(() => null);

    let detected = vision?.detectedKey ? ALL_DOC_DEFS.find((d) => d.key === vision.detectedKey) : undefined;
    if (!detected) {
      detected = ALL_DOC_DEFS.find((d) => d.key === body.docKey);
      for (const rule of KEYWORD_MAP) {
        if (rule.patterns.some((re) => re.test(raw))) {
          const match = ALL_DOC_DEFS.find((d) => d.key === rule.key);
          if (match) {
            detected = match;
            break;
          }
        }
      }
    }

    const target = detected ?? ALL_DOC_DEFS[0];
    const suggestedFilename = `${target.prefix}${chassis}.pdf`;

    const mismatches: string[] = [];
    if (vision?.extractedPin && body.pinCode && vision.extractedPin !== body.pinCode) {
      mismatches.push(`Address/PIN ${vision.extractedPin} ≠ CRM ${body.pinCode}`);
    }
    if (
      body.aadhaarAddress &&
      vision?.extractedAddress &&
      body.aadhaarAddress.slice(0, 12).toLowerCase() !== vision.extractedAddress.slice(0, 12).toLowerCase()
    ) {
      mismatches.push("Address differs from Aadhaar — 2nd current address proof required");
    }
    if (
      vision?.extractedChassis &&
      body.chassisNo &&
      !body.chassisNo.toUpperCase().includes(vision.extractedChassis.toUpperCase())
    ) {
      mismatches.push(`Chassis ${vision.extractedChassis} ≠ #${body.chassisNo}`);
    }
    if (/mismatch|wrongpin/i.test(raw)) {
      mismatches.push(`Address/PIN mismatch with booking PIN ${body.pinCode}`);
    }

    const ocrMismatch = mismatches.length > 0 ? mismatches.join(" · ") : undefined;
    const legible = vision ? Boolean(vision.legible) && !body.lowQuality : !body.lowQuality;

    return NextResponse.json({
      ok: true,
      aiMode: vision ? "gemini-vision" : "smart-heuristic",
      detectedKey: target.key,
      detectedName: target.name,
      suggestedFilename,
      sizeWithinLimit: body.sizeKB <= 300,
      lowQuality: !legible,
      legible,
      legibilityReason: vision?.legibilityReason,
      extractedName: vision?.extractedName || undefined,
      extractedAddress: vision?.extractedAddress || undefined,
      extractedPin: vision?.extractedPin || undefined,
      ocrMismatch,
      aiNote: `${vision ? "Gemini Vision" : "AI"} classified as ${target.name} -> ${suggestedFilename} (${body.sizeKB} KB <= 300 KB)`,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
}
