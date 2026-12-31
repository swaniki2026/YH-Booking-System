import { NextRequest, NextResponse } from "next/server";
import { readRoleMatrix, writeRoleMatrix, type RolePermissionRow } from "@/lib/access-control";

export async function GET() {
  const rows = await readRoleMatrix();
  return NextResponse.json({ ok: true, roles: rows });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { roles?: RolePermissionRow[] };
    if (!Array.isArray(body.roles)) {
      return NextResponse.json({ ok: false, error: "Invalid roles matrix." }, { status: 400 });
    }
    await writeRoleMatrix(body.roles);
    return NextResponse.json({ ok: true, roles: body.roles });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save role matrix." }, { status: 500 });
  }
}
