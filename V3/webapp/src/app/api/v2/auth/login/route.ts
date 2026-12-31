import { NextRequest, NextResponse } from "next/server";
import { signSessionToken, verifyPassword } from "@/lib/auth-crypto";
import { normalizePhone10, readStoredUsers } from "@/lib/access-control";
import { SESSION_COOKIE_NAME } from "@/lib/session-server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { phone?: string; password?: string };
    const phone = normalizePhone10(body.phone);
    const password = String(body.password || "");

    if (phone.length !== 10 || !password) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid 10-digit mobile number and password." },
        { status: 400 }
      );
    }

    // 1. Check hidden Super Admin env vars (never listed in database or UI)
    const envPhone = normalizePhone10(process.env.SUPER_ADMIN_PHONE);
    const envHash = (process.env.SUPER_ADMIN_PASSWORD_HASH || "").trim();
    if (envPhone && envHash && phone === envPhone && verifyPassword(password, envHash)) {
      const token = signSessionToken({
        userId: "sys-root",
        phone,
        name: "System Administrator",
        role: "Owner",
        branch: "All Branches",
        extras: [],
        isSuperAdmin: true,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
      });
      const res = NextResponse.json({
        ok: true,
        user: {
          id: "sys-root",
          name: "System Administrator",
          phone,
          role: "Owner",
          branch: "All Branches",
          extras: [],
          isSuperAdmin: true,
        },
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    // 2. Check standalone v2-users.json in Supabase Storage
    const users = await readStoredUsers();
    const user = users.find((u) => u.phone === phone);
    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { ok: false, error: "Invalid mobile number or password." },
        { status: 401 }
      );
    }

    const token = signSessionToken({
      userId: user.id,
      phone: user.phone,
      name: user.name,
      role: user.role,
      branch: user.branch,
      extras: user.extras || [],
      isSuperAdmin: false,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    const res = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        branch: user.branch,
        extras: user.extras || [],
        isDefaultPassword: user.isDefaultPassword,
      },
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: "Login failed." }, { status: 500 });
  }
}
