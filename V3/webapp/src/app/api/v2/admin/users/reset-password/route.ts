import { NextRequest, NextResponse } from "next/server";
import {
  canViewerRevealPassword,
  makePasswordPair,
  readStoredUsers,
  toPublicUser,
  writeStoredUsers,
} from "@/lib/access-control";
import { resolveCaller } from "@/lib/session-server";

export async function POST(req: NextRequest) {
  try {
    const caller = resolveCaller(req);
    const body = (await req.json()) as { id?: string; mode?: "default" | "custom"; customPassword?: string };
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "Missing user id." }, { status: 400 });
    }
    const users = await readStoredUsers();
    const idx = users.findIndex((u) => u.id === body.id);
    if (idx < 0) {
      return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
    }
    const target = users[idx];
    if (!canViewerRevealPassword(caller.role, caller.isSuperAdmin, target.role)) {
      return NextResponse.json(
        { ok: false, error: "You do not have permission to reset this user's password." },
        { status: 403 }
      );
    }

    const nextPw =
      body.mode === "custom" ? String(body.customPassword || "").trim() : target.phone;
    if (nextPw.length < 4) {
      return NextResponse.json({ ok: false, error: "Password must be at least 4 characters." }, { status: 400 });
    }
    const pair = makePasswordPair(nextPw);
    users[idx] = {
      ...target,
      passwordHash: pair.passwordHash,
      passwordEncrypted: pair.passwordEncrypted,
      isDefaultPassword: nextPw === target.phone,
      updatedAt: new Date().toISOString(),
    };
    await writeStoredUsers(users);
    return NextResponse.json({
      ok: true,
      password: nextPw,
      isDefaultPassword: users[idx].isDefaultPassword,
      users: users.map(toPublicUser),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Reset failed." }, { status: 500 });
  }
}
