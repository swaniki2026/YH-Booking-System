import { NextRequest, NextResponse } from "next/server";
import { deleteV2Model, listV2Models, upsertV2Model } from "@/lib/v2-db";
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

export async function DELETE(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim();
  if (!code) {
    return NextResponse.json({ ok: false, error: "Missing model code" }, { status: 400 });
  }
  const deleted = await deleteV2Model(code);
  return NextResponse.json({ ok: true, deleted, code });
}
