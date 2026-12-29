import { NextRequest, NextResponse } from "next/server";
import { signCaptureToken } from "@/lib/capture-token";
import { getClientFolderName } from "@/lib/model-master";
import { getV2BookingByIdOrNo, listV2BookingSummaries } from "@/lib/v2-db";

export const runtime = "nodejs";

function computeExpiryEpochMs(): number {
  const now = Date.now();
  return now + 24 * 60 * 60 * 1000;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = decodeURIComponent(code || "").trim();

  if (!cleanCode) {
    return NextResponse.redirect(new URL("/capture", req.url));
  }

  let { booking } = await getV2BookingByIdOrNo(cleanCode);

  // Support shorter prefix like /k/DEC-0014
  if (!booking) {
    const { rows } = await listV2BookingSummaries(cleanCode);
    const match = rows.find((r) =>
      r.booking_no.toLowerCase().startsWith(cleanCode.toLowerCase())
    );
    if (match) {
      ({ booking } = await getV2BookingByIdOrNo(match.booking_no));
    }
  }

  if (!booking) {
    return NextResponse.redirect(new URL("/capture", req.url));
  }

  const token = signCaptureToken({
    bookingNo: booking.bookingNo,
    customerName: booking.name || "Customer",
    folderName: getClientFolderName(booking),
    exp: computeExpiryEpochMs(),
  });

  const target = new URL("/capture", req.url);
  target.searchParams.set("t", token);
  target.searchParams.set("mode", "kyc");
  return NextResponse.redirect(target, 307);
}
