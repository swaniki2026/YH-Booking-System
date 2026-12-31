import { NextRequest, NextResponse } from "next/server";
import { decryptPassword } from "@/lib/auth-crypto";
import { canViewerRevealPassword, readStoredUsers } from "@/lib/access-control";
import { resolveCaller } from "@/lib/session-server";

export async function POST(req: NextRequest) {
  try {
    const caller = resolveCaller(req);
    const body = (await req.json()) as { id?: string };
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "Missing user id." }, { status: 400 });
    }
    const users = await readStoredUsers();
    const target = users.find((u) => u.id === body.id);
    if (!target) {
      return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
    }
    if (!canViewerRevealPassword(caller.role, caller.isSuperAdmin, target.role)) {
      return NextResponse.json(
        { ok: false, error: "You do not have permission to view this user's password." },
        { status: 403 }
      );
    }
    const plain = decryptPassword(target.passwordEncrypted);
    if (!plain) {
      return NextResponse.json(
        { ok: false, error: "Password not recoverable. Use Reset Password." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, password: plain });
  } catch {
    return NextResponse.json({ ok: false, error: "Reveal failed." }, { status: 500 });
  }
}
