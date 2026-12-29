import { NextRequest, NextResponse } from "next/server";
import { getStaffCapturePin, listV2BookingSummaries } from "@/lib/v2-db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { pin?: string; q?: string };
    const expectedPin = await getStaffCapturePin();
    const enteredPin = (body.pin || "").trim();

    if (enteredPin !== expectedPin) {
      return NextResponse.json({ ok: false, error: "Incorrect Staff PIN." }, { status: 401 });
    }

    const q = (body.q || "").trim();
    const { rows } = await listV2BookingSummaries(q);

    const matches = rows.slice(0, 25).map((b) => ({
      bookingNo: b.booking_no,
      name: (b.customer_name || "").trim() || b.booking_no,
      phone: b.phone || "",
      model: b.model || "",
      bookingDate: b.branch || "",
      chassisNo: b.chassis_no || "",
    }));

    return NextResponse.json({ ok: true, results: matches });
  } catch {
    return NextResponse.json({ ok: false, error: "Search failed. Please try again." }, { status: 500 });
  }
}
