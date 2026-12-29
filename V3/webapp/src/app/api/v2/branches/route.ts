import { NextRequest, NextResponse } from "next/server";
import { deleteV2Branch, listV2Branches, upsertV2Branch } from "@/lib/v2-db";
import type { BranchEntry } from "@/lib/types";

export async function GET() {
  const res = await listV2Branches();
  return NextResponse.json({ ok: true, source: res.source, branches: res.branches });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { branch?: BranchEntry };
    if (!body.branch) {
      return NextResponse.json({ ok: false, error: "Missing branch payload" }, { status: 400 });
    }
    const saved = await upsertV2Branch(body.branch);
    return NextResponse.json({ ok: true, saved, branch: body.branch });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid branch payload" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("code") || "").trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ ok: false, error: "Missing branch code" }, { status: 400 });
  }
  const deleted = await deleteV2Branch(code);
  return NextResponse.json({ ok: true, deleted, code });
}
