import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listV2Bookings, upsertV2Booking } from "@/lib/v2-db";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    rtoNumber?: string;
    rtoDate?: string;
    passing_number?: string;
    passing_date?: string;
  };
  const rtoNumber = String(body.passing_number || body.rtoNumber || "").trim();
  if (!rtoNumber) {
    return NextResponse.json({ ok: false, error: "Passing / RTO number is required." }, { status: 400 });
  }
  const rtoDate = String(body.passing_date || body.rtoDate || new Date().toISOString().slice(0, 10)).trim();

  const { bookings } = await listV2Bookings();
  const target = bookings.find((x) => String(x.id) === id || x.bookingNo.toLowerCase() === id.toLowerCase());

  if (!target) {
    return NextResponse.json({ ok: false, error: "Booking not found." }, { status: 404 });
  }

  const updated = {
    ...target,
    stageHistory: `${target.stageHistory} -> [RTO Complete: ${rtoNumber} on ${rtoDate}]`,
    approvals: {
      ...target.approvals,
      taxPaid: true,
    },
  };
  await upsertV2Booking(updated);

  const admin = createAdminClient();
  if (admin) {
    await admin
      .from("v2_bookings")
      .update({ rto_number: rtoNumber, rto_date: rtoDate, tax_paid: true })
      .eq("booking_no", target.bookingNo);
  }

  return NextResponse.json({
    ok: true,
    bookingId: id,
    rtoNumber,
    rtoDate,
  });
}
