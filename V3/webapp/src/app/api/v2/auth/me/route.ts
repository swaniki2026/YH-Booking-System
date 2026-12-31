import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session-server";

export async function GET(req: NextRequest) {
  const sess = getSessionFromRequest(req);
  if (!sess) {
    return NextResponse.json({ ok: true, authenticated: false, user: null });
  }
  return NextResponse.json({
    ok: true,
    authenticated: true,
    user: {
      id: sess.userId,
      name: sess.name,
      phone: sess.phone,
      role: sess.role,
      branch: sess.branch,
      extras: sess.extras || [],
      isSuperAdmin: Boolean(sess.isSuperAdmin),
    },
  });
}
