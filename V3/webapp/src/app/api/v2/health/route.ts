import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: true, supabase: "unconfigured", ts: new Date().toISOString() });
  }

  try {
    const { error } = await admin.from("v2_bookings").select("id").limit(1);
    return NextResponse.json({
      ok: !error,
      supabase: error ? "error" : "alive",
      ts: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false, supabase: "error", ts: new Date().toISOString() }, { status: 500 });
  }
}
