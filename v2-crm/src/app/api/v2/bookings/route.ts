import { NextRequest, NextResponse } from "next/server";
import { listV2Bookings, upsertV2Booking } from "@/lib/v2-db";
import type { BookingRecord } from "@/lib/types";

export async function GET() {
  const res = await listV2Bookings();
  return NextResponse.json({ ok: true, source: res.source, bookings: res.bookings });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { booking?: BookingRecord };
    if (!body.booking) {
      return NextResponse.json({ ok: false, error: "Missing booking payload" }, { status: 400 });
    }
    const res = await upsertV2Booking(body.booking);
    return NextResponse.json({ ok: true, source: res.source, booking: res.booking });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid booking payload" }, { status: 400 });
  }
}
