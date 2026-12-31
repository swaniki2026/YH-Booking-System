import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth-crypto";
import { makePasswordPair, normalizePhone10, readStoredUsers, writeStoredUsers } from "@/lib/access-control";
import { getSessionFromRequest } from "@/lib/session-server";

export async function POST(req: NextRequest) {
  try {
    const sess = getSessionFromRequest(req);
    const body = (await req.json()) as {
      phone?: string;
      currentPassword?: string;
      newPassword?: string;
    };
    const newPassword = String(body.newPassword || "").trim();
    const currentPassword = String(body.currentPassword || "");

    if (newPassword.length < 6) {
      return NextResponse.json(
        { ok: false, error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    if (sess?.isSuperAdmin) {
      return NextResponse.json(
        { ok: false, error: "Update Super Admin password hash in Vercel Environment Variables." },
        { status: 400 }
      );
    }

    const phone = sess ? sess.phone : normalizePhone10(body.phone);
    if (phone.length !== 10) {
      return NextResponse.json({ ok: false, error: "Valid 10-digit mobile required." }, { status: 400 });
    }

    const users = await readStoredUsers();
    const idx = users.findIndex((u) => u.phone === phone);
    if (idx < 0) {
      return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
    }
    if (!verifyPassword(currentPassword, users[idx].passwordHash)) {
      return NextResponse.json({ ok: false, error: "Current password is incorrect." }, { status: 401 });
    }

    const pair = makePasswordPair(newPassword);
    users[idx] = {
      ...users[idx],
      passwordHash: pair.passwordHash,
      passwordEncrypted: pair.passwordEncrypted,
      isDefaultPassword: newPassword === phone,
      updatedAt: new Date().toISOString(),
    };
    await writeStoredUsers(users);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not change password." }, { status: 500 });
  }
}
