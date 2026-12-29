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
  ...BOOKING_EXTRA_DOCS.BH,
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
  { key: "chassis_print", patterns: [/chassis/i, /pencil/i, /impres/i] },
  { key: "form22", patterns: [/form.?22/i, /f22/i, /road.?worth/i] },
  { key: "ic", patterns: [/\bic\b/i, /insp/i] },
  { key: "tax", patterns: [/tax/i, /challan/i, /rto.?pay/i] },
  { key: "hsrp", patterns: [/hsrp/i, /plate/i] },
];

async function runGeminiVision(body: AnalyzeRequest): Promise<{
  parsed: {
    detectedKey?: string;
    legible?: boolean;
    isScreenshotOrAd?: boolean;
    legibilityReason?: string;
    extractedName?: string;
    extractedAddress?: string;
    extractedPin?: string;
    extractedChassis?: string;
  } | null;
  error?: string;
  modelUsed?: string;
}> {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return { parsed: null, error: "GEMINI_API_KEY missing" };
  if (!body.dataUrl || !body.dataUrl.includes(",")) return { parsed: null, error: "No dataUrl provided" };

  const [meta, base64Data] = body.dataUrl.split(",", 2);
  const mimeMatch = meta.match(/^data:([^;]+);base64$/i);
  const mimeType = mimeMatch?.[1] || "image/jpeg";
  if (!mimeType.startsWith("image/") && mimeType !== "application/pdf") {
    return { parsed: null, error: `Unsupported mimeType: ${mimeType}` };
  }

  const validKeys = ALL_DOC_DEFS.map((d) => d.key).join(", ");
  const prompt = `You are a strict RTO document quality & verification AI for Yash Honda dealership (Parivahan Vahan 4.0).
Carefully inspect this image/PDF and return STRICT JSON only (no markdown):
{
  "detectedKey": "<one of: ${validKeys}>",
  "legible": true or false,
  "isScreenshotOrAd": true or false,
  "legibilityReason": "<short exact reason if rejected, else empty>",
  "extractedName": "<name on doc or empty>",
  "extractedAddress": "<full address on doc or empty>",
  "extractedPin": "<6-digit PIN or empty>",
  "extractedChassis": "<last 4+ chars of chassis or empty>"
}
STRICT REJECTION RULES — set legible=false if ANY of these apply:
1. It is a screenshot of another app showing UI headers, toolbars, buttons, status bars, or an advertisement/banner (also set isScreenshotOrAd=true).
2. Heavy glare, washed-out/overexposed metal or paper, or purple/magenta/rainbow color distortion making characters hard to read.
3. Text or chassis/engine stamping is sideways/rotated 90° or upside down.
4. Blurry, out of focus, heavily cropped, or missing critical numbers/corners.
5. Not a real official document / clear direct photo of chassis stamping.
Expected booking context: Customer="${body.customerName}", Address="${body.customerAddress || ""}", PIN="${body.pinCode}", Chassis="${body.chassisNo}".`;

  const models = [
    "gemini-flash-latest",
    "gemini-flash-lite-latest",
    "gemini-3-flash-preview",
    "gemini-2.5-flash",
  ];
  const errs: string[] = [];

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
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

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        errs.push(`${model}: HTTP ${res.status} ${errBody.replace(/\s+/g, " ").slice(0, 110)}`);
        continue;
      }

      const json = await res.json();
      const rawText = String(json?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
      if (!rawText) {
        errs.push(`${model}: empty response`);
        continue;
      }
      const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
      return { parsed: JSON.parse(cleaned), modelUsed: model };
    } catch (e) {
      errs.push(`${model}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { parsed: null, error: errs.join(" | ") || "All Gemini models failed" };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AnalyzeRequest;
    const raw = (body.rawFilename || "").trim();
    const chassis = ((body.chassisNo || "7536").slice(-4) || "7536").toUpperCase();

    const visionRes = await runGeminiVision(body);
    const vision = visionRes.parsed;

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
    const legible = vision
      ? Boolean(vision.legible) && !Boolean(vision.isScreenshotOrAd) && !body.lowQuality
      : !body.lowQuality;

    return NextResponse.json({
      ok: true,
      aiMode: vision ? `gemini-vision:${visionRes.modelUsed}` : "smart-heuristic",
      aiError: vision ? undefined : visionRes.error,
      detectedKey: target.key,
      detectedName: target.name,
      suggestedFilename,
      sizeWithinLimit: body.sizeKB <= 200,
      lowQuality: !legible,
      legible,
      legibilityReason: vision?.legibilityReason,
      extractedName: vision?.extractedName || undefined,
      extractedAddress: vision?.extractedAddress || undefined,
      extractedPin: vision?.extractedPin || undefined,
      ocrMismatch,
      aiNote: `${vision ? "Gemini Vision" : "AI"} classified as ${target.name} -> ${suggestedFilename} (${body.sizeKB} KB <= 200 KB)`,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
}
