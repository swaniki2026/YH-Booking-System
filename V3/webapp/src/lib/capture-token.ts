import crypto from "node:crypto";

const SECRET =
  process.env.CAPTURE_TOKEN_SECRET ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "yh-v2-capture-secret";

export interface CaptureTokenPayload {
  bookingNo: string;
  customerName: string;
  folderName: string;
  exp: number;
}

export function signCaptureToken(payload: CaptureTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyCaptureToken(token: string): CaptureTokenPayload | null {
  try {
    const [body, sig] = (token || "").split(".", 2);
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CaptureTokenPayload;
    if (!parsed.bookingNo || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
