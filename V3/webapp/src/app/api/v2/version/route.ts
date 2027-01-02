import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Update LATEST_EXT_VERSION whenever a new signed .xpi is published to /downloads/swaniki-rto.xpi
export const LATEST_EXT_VERSION = "3.3.15";

const APP_VERSION =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.NEXT_PUBLIC_APP_VERSION ||
  "v3-2026-12-28";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      appVersion: APP_VERSION,
      latestExtVersion: LATEST_EXT_VERSION,
      extDownloadUrl: "/downloads/swaniki-rto.xpi",
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
