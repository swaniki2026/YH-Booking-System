import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.1.0";

export async function GET() {
  const started = Date.now();
  const env = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    supabaseServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    monitorToken: Boolean(process.env.MONITOR_TOKEN),
  };

  let supabase: "ok" | "error" | "not-configured" = "not-configured";
  if (env.supabaseUrl && env.supabaseServiceRoleKey) {
    try {
      const { error } = await createAdminClient().from("app_settings").select("id").limit(1);
      supabase = error ? "error" : "ok";
    } catch {
      supabase = "error";
    }
  }

  const healthy = env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey && supabase === "ok";
  const latencyMs = Date.now() - started;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      version: VERSION,
      timestamp: new Date(started).toISOString(),
      latencyMs,
      env,
      supabase,
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
