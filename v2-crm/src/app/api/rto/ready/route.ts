import { NextRequest, NextResponse } from "next/server";
import { listV2Bookings } from "@/lib/v2-db";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const { source, bookings: allBookings } = await listV2Bookings();
  const filtered = q
    ? allBookings.filter(
        (c) =>
          `${c.name} ${c.middleName} ${c.lastName}`.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.bookingNo.toLowerCase().includes(q)
      )
    : allBookings;

  const bookings = filtered.map((c) => {
    const stage = c.approvals.accountsOk ? (c.approvals.taxPaid ? 5 : 4) : 3;
    return {
      id: String(c.id),
      booking_number: c.bookingNo,
      customer_name: `${c.name} ${c.middleName}`.trim(),
      customer_surname: c.lastName,
      model: `${c.model} (${c.color})`,
      stage,
      stage_label: c.approvals.accountsOk ? (c.approvals.taxPaid ? "Vahan Ready" : "Accounts OK") : "Accounts Pending",
    };
  });

  return NextResponse.json({
    ok: true,
    source,
    user: { name: "RTO Operator", role: "V2 Extension" },
    bookings,
  });
}
