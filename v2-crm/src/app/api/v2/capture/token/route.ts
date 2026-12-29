import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getClientFolderName } from "@/lib/model-master";
import { listV2Bookings } from "@/lib/v2-db";

const SECRET = process.env.CAPTURE_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "yh-v2-capture-secret";

interface TokenPayload {
  bookingNo: string;
  customerName: string;
  folderName: string;
  exp: number;
}

function computeExpiryEpochMs(): number {
  const now = Date.now();
  const sixHours = now + 6 * 60 * 60 * 1000;

  // Compute 9:00 PM IST today (UTC+05:30)
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now + istOffsetMs);
  const ninePmIstUtc =
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 21, 0, 0, 0) - istOffsetMs;

  if (ninePmIstUtc > now) {
    return Math.min(sixHours, ninePmIstUtc);
  }
  // If already past 9:00 PM IST, allow up to 6 hours
  return sixHours;
}

export function signCaptureToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyCaptureToken(token: string): TokenPayload | null {
  try {
    const [body, sig] = (token || "").split(".", 2);
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
    if (sig !== expected) return null;
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (!parsed.bookingNo || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      bookingNo?: string;
      customerName?: string;
      folderName?: string;
    };
    if (!body.bookingNo) {
      return NextResponse.json({ ok: false, error: "bookingNo required" }, { status: 400 });
    }
    const exp = computeExpiryEpochMs();
    const token = signCaptureToken({
      bookingNo: body.bookingNo,
      customerName: body.customerName || "Customer",
      folderName: body.folderName || body.bookingNo,
      exp,
    });
    return NextResponse.json({
      ok: true,
      token,
      expiresAt: new Date(exp).toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to issue token" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") || "";
  const b = req.nextUrl.searchParams.get("b") || "";

  let bookingNo = b;
  let expiresAt = new Date(computeExpiryEpochMs()).toISOString();

  if (t) {
    const verified = verifyCaptureToken(t);
    if (!verified) {
      return NextResponse.json({ ok: false, error: "Magic link expired or invalid." }, { status: 401 });
    }
    bookingNo = verified.bookingNo;
    expiresAt = new Date(verified.exp).toISOString();
  }

  if (!bookingNo) {
    return NextResponse.json({ ok: false, error: "Missing booking token" }, { status: 400 });
  }

  const { bookings } = await listV2Bookings();
  const booking = bookings.find((x) => x.bookingNo.toLowerCase() === bookingNo.toLowerCase()) ?? bookings[0];
  if (!booking) {
    return NextResponse.json({ ok: false, error: "Booking not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    booking,
    folderName: getClientFolderName(booking),
    expiresAt,
  });
}
