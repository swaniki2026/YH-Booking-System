import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface BulkDiffRow {
  id: string;
  sheet: "Models" | "Accessories";
  code: string;
  field: string;
  currentVal: string;
  newVal: string;
  kind: "new" | "delta" | "change";
  severity: "ok" | "warn" | "error";
  note: string;
  suggestedVal?: string;
}

const TYPO_MAP: Array<[RegExp, string, string]> = [
  [/\boptonal\b/gi, "Optional", "Typo: OPTONAL → Optional"],
  [/\bgraphine\b/gi, "Graphene", "Typo: GRAPHINE → Graphene"],
  [/\bhornett\b/gi, "Hornet", "Typo: HORNETT → Hornet"],
  [/\bhlemets\b/gi, "Helmets", "Typo: HLEMETS → Helmets"],
  [/\baccesssories\b/gi, "Accessories", "Typo: ACCESSSORIES → Accessories"],
];

function checkTypos(val: string): { suggested?: string; note?: string } {
  for (const [rx, repl, note] of TYPO_MAP) {
    if (rx.test(val)) {
      return { suggested: val.replace(rx, repl), note };
    }
  }
  return {};
}

async function runGeminiCheck(diffs: BulkDiffRow[]): Promise<Map<string, { note: string; suggestedVal?: string }>> {
  const out = new Map<string, { note: string; suggestedVal?: string }>();
  const key = process.env.GEMINI_API_KEY;
  if (!key || diffs.length === 0) return out;

  const sample = diffs.slice(0, 60).map((d) => ({
    id: d.id,
    sheet: d.sheet,
    code: d.code,
    field: d.field,
    old: d.currentVal,
    new: d.newVal,
  }));

  const prompt = `You are auditing a Honda two-wheeler dealership bulk Excel import.
Check these proposed changes for ONLY real issues: typos (e.g., OPTONAL, GRAPHINE, HORNETT), missing/extra zeros in prices (e.g., 24000 vs 240000), negative values, or suspicious waiting periods (>365 days).
Return STRICT JSON array of objects: [{"id":"...","note":"short warning","suggestedVal":"optional corrected value"}]. Return [] if all look normal.
Changes: ${JSON.stringify(sample)}`;

  const models = ["gemini-flash-lite-latest", "gemini-flash-latest"];
  for (const model of models) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 9000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
          }),
        }
      ).finally(() => clearTimeout(t));
      if (!res.ok) continue;
      const j = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = j.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
      const parsed = JSON.parse(raw) as Array<{ id?: string; note?: string; suggestedVal?: string }>;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item.id && item.note) {
            out.set(item.id, { note: item.note, suggestedVal: item.suggestedVal });
          }
        }
        return out;
      }
    } catch {
      continue;
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { diffs?: BulkDiffRow[] };
    const diffs = Array.isArray(body.diffs) ? body.diffs : [];

    // 1. Instant deterministic checks
    const checked: BulkDiffRow[] = diffs.map((d) => {
      let severity: BulkDiffRow["severity"] = d.severity || "ok";
      let note = d.note || "";
      let suggestedVal = d.suggestedVal;

      // Numeric checks
      const numericFields = new Set([
        "exShowroom", "csdExShowroom", "rtoInd", "rtoComp", "rtoBh",
        "insurance", "ew", "std", "opt", "rsa", "servCharges",
        "helmets", "ceramic", "hypo", "waitingPeriodDays", "amount",
      ]);
      if (numericFields.has(d.field)) {
        const nv = Number(d.newVal);
        const ov = Number(d.currentVal);
        if (Number.isNaN(nv)) {
          severity = "error";
          note = "Not a valid number";
        } else if (nv < 0) {
          severity = "error";
          note = "Negative value not allowed";
        } else if (d.field === "waitingPeriodDays" && nv > 365) {
          severity = "warn";
          note = "Unusually high waiting period (>365 days)";
        } else if (ov > 0 && nv > 0 && Math.abs(nv - ov) / ov > 0.25 && d.field !== "waitingPeriodDays") {
          const pct = Math.round(((nv - ov) / ov) * 100);
          severity = "warn";
          note = `Price jump ${pct > 0 ? "+" : ""}${pct}% — verify zero count`;
        }
      }

      // Typo checks
      if (typeof d.newVal === "string" && d.newVal.trim()) {
        const typo = checkTypos(d.newVal);
        if (typo.note) {
          if (severity === "ok") severity = "warn";
          note = note ? `${note} · ${typo.note}` : typo.note;
          suggestedVal = typo.suggested;
        }
      }

      return { ...d, severity, note, suggestedVal };
    });

    // 2. Gemini AI secondary sanity check (graceful fallback if unavailable)
    const aiFlags = await runGeminiCheck(checked);
    const enriched = checked.map((d) => {
      const flag = aiFlags.get(d.id);
      if (!flag) return d;
      return {
        ...d,
        severity: d.severity === "error" ? "error" : "warn",
        note: d.note ? `${d.note} · AI: ${flag.note}` : `AI: ${flag.note}`,
        suggestedVal: d.suggestedVal || flag.suggestedVal,
      };
    });

    return NextResponse.json({
      ok: true,
      aiActive: aiFlags.size > 0 || Boolean(process.env.GEMINI_API_KEY),
      diffs: enriched,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Bulk validation failed" }, { status: 400 });
  }
}
