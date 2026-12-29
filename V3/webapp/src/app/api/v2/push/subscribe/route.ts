import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "v2-documents";
const SUBS_PATH = "_system/push-subscriptions.json";

interface StoredSub {
  userKey: string;
  device: string;
  subscription: PushSubscriptionJSON | null;
  updatedAt: string;
}

async function readSubs(): Promise<StoredSub[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin.storage.from(BUCKET).download(SUBS_PATH);
  if (error || !data) return [];
  try {
    const parsed = JSON.parse(await data.text());
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeSubs(subs: StoredSub[]) {
  const admin = createAdminClient();
  if (!admin) return false;
  const buf = Buffer.from(JSON.stringify(subs, null, 2), "utf-8");
  const { error } = await admin.storage.from(BUCKET).upload(SUBS_PATH, buf, {
    contentType: "application/json",
    upsert: true,
  });
  return !error;
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || "",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      userKey?: string;
      device?: string;
      subscription?: PushSubscriptionJSON | null;
    };
    const userKey = String(body.userKey || "").trim().toLowerCase();
    if (!userKey) {
      return NextResponse.json({ ok: false, error: "Missing userKey" }, { status: 400 });
    }
    const existing = await readSubs();
    const endpoint = body.subscription?.endpoint || "";
    const filtered = existing.filter(
      (s) => !(s.userKey === userKey && (s.subscription?.endpoint || "") === endpoint)
    );
    filtered.push({
      userKey,
      device: body.device || "BS Desk",
      subscription: body.subscription || null,
      updatedAt: new Date().toISOString(),
    });
    const saved = await writeSubs(filtered);
    return NextResponse.json({ ok: saved, count: filtered.length });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid subscription payload" }, { status: 400 });
  }
}
