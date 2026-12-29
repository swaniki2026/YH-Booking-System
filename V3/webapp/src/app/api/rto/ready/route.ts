import { NextRequest, NextResponse } from "next/server";
import { listV2BookingSummaries } from "@/lib/v2-db";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const { source, rows } = await listV2BookingSummaries(q);

  const bookings = rows.map((r) => {
    const fullName = (r.customer_name || "").trim();
    const parts = fullName.split(/\s+/).filter(Boolean);
    const surname = parts.length > 1 ? parts[parts.length - 1] : "";
    const firstNames = parts.length > 1 ? parts.slice(0, -1).join(" ") : fullName;
    const accountsOk = Boolean(r.accounts_ok);
    const taxPaid = Boolean(r.tax_paid);
    const stage = accountsOk ? (taxPaid ? 5 : 4) : 3;

    return {
      id: String(r.id),
      booking_number: r.booking_no,
      customer_name: firstNames,
      customer_surname: surname,
      model: r.model || "",
      stage,
      stage_label: accountsOk ? (taxPaid ? "Vahan Ready" : "Accounts OK") : "Accounts Pending",
    };
  });

  return NextResponse.json({
    ok: true,
    source,
    user: { name: "RTO Operator", role: "V2 Extension" },
    bookings,
  });
}
