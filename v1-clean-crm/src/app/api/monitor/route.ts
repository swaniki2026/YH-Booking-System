import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getRecentEvents, logEvent } from "@/lib/monitor";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8192;

const telemetrySchema = z.object({
  level: z.enum(["info", "warn", "error"]),
  message: z.string().min(1).max(500),
  path: z.string().max(200).optional(),
  stack: z.string().max(3000).optional(),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }
    raw = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = telemetrySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid telemetry payload" }, { status: 400 });
  }

  logEvent({ ...parsed.data, source: "client" });
  return NextResponse.json({ ok: true }, { status: 202 });
}

export async function GET(request: NextRequest) {
  const token = process.env.MONITOR_TOKEN;
  const provided = request.headers.get("x-monitor-token")
    ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
    ?? "";

  if (token ? provided !== token : process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requested = Number(request.nextUrl.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 200) : 50;
  const events = getRecentEvents(limit);

  return NextResponse.json(
    { count: events.length, events },
    { headers: { "Cache-Control": "no-store" } }
  );
}
