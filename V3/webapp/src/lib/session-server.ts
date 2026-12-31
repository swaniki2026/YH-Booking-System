import type { NextRequest } from "next/server";
import { verifySessionToken, type SessionTokenPayload } from "@/lib/auth-crypto";

export const SESSION_COOKIE_NAME = "yh_session";

export function getSessionFromRequest(req: NextRequest): SessionTokenPayload | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/**
 * Resolves effective caller role for Admin APIs.
 * Once a real signed cookie is present, ALWAYS trust the cookie.
 * During preview testing (before /login gate is enforced), falls back to the
 * explicit UI header only when no cookie exists.
 */
export function resolveCaller(req: NextRequest): {
  role: string;
  isSuperAdmin: boolean;
  authenticated: boolean;
} {
  const sess = getSessionFromRequest(req);
  if (sess) {
    return {
      role: sess.role,
      isSuperAdmin: Boolean(sess.isSuperAdmin),
      authenticated: true,
    };
  }
  const hdr = (req.headers.get("x-yh-role") || "").trim();
  if (hdr === "Owner" || hdr === "Admin" || hdr === "Manager" || hdr === "Accounts" || hdr === "Staff") {
    return { role: hdr, isSuperAdmin: false, authenticated: false };
  }
  return { role: "Admin", isSuperAdmin: false, authenticated: false };
}
