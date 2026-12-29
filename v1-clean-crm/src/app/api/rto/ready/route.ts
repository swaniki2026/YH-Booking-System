import { NextRequest, NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAGES } from "@/lib/types";

export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const supabase = createAdminClient();

  let query = supabase
    .from("bookings")
    .select("id,booking_number,booking_date,customer_name,customer_surname,customer_mobile,model,colour,branch,stage,status,chassis_last4,rto_passing_number,finance_mode,financier,created_at")
    .neq("state", "cancelled")
    .order("created_at", { ascending: false })
    .limit(40);

  if (q) {
    const safe = q.replace(/[,%()]/g, "");
    if (safe) {
      query = query.or(
        `booking_number.ilike.%${safe}%,customer_name.ilike.%${safe}%,customer_mobile.ilike.%${safe}%,model.ilike.%${safe}%`
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Prioritize RTO (stage 5) and Invoice (stage 4) bookings first
  const sorted = [...(data ?? [])].sort((a, b) => {
    const rank = (s: number) => (s === 5 ? 0 : s === 4 ? 1 : s >= 6 ? 2 : 3);
    return rank(Number(a.stage)) - rank(Number(b.stage));
  });

  return NextResponse.json({
    ok: true,
    user: { id: profile.id, name: profile.name, role: profile.role },
    bookings: sorted.map((b) => ({
      ...b,
      stage_label: STAGES[Number(b.stage) - 1]?.label ?? b.status,
    })),
  });
}
