import { NextRequest, NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ bookingId: string }> }
) {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { bookingId } = await context.params;
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    passing_number?: string;
    passing_date?: string;
  };
  const passingNumber = String(body.passing_number ?? "").trim();
  const passingDate = String(body.passing_date ?? "").trim() || null;

  if (!passingNumber) {
    return NextResponse.json({ error: "RTO passing number is required." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const stamp = new Date().toISOString();

  const { data: existing } = await supabase
    .from("bookings")
    .select("stage")
    .eq("id", bookingId)
    .maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  const { error } = await supabase
    .from("bookings")
    .update({
      rto_passing_number: passingNumber,
      rto_passing_date: passingDate,
      rto_recorded_at: stamp,
      rto_recorded_by: profile.id,
    })
    .eq("id", bookingId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("audit_log").insert({
    actor_id: profile.id,
    action: "RTO passing saved from Vahan extension",
    entity_type: "booking",
    entity_id: bookingId,
    metadata: { passing_number: passingNumber, passing_date: passingDate },
  });

  return NextResponse.json({ ok: true, passing_number: passingNumber });
}
