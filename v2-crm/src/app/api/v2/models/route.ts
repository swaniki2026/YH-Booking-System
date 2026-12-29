import { NextRequest, NextResponse } from "next/server";
import { listV2Models, upsertV2Model } from "@/lib/v2-db";
import type { ModelMasterEntry } from "@/lib/types";

export async function GET() {
  const res = await listV2Models();
  return NextResponse.json({ ok: true, source: res.source, models: res.models });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { model?: ModelMasterEntry };
    if (!body.model) {
      return NextResponse.json({ ok: false, error: "Missing model payload" }, { status: 400 });
    }
    const saved = await upsertV2Model(body.model);
    return NextResponse.json({ ok: true, saved, model: body.model });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid model payload" }, { status: 400 });
  }
}
