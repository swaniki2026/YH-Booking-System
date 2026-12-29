import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_ADMIN_SETTINGS, type AdminSettings } from "@/lib/admin-settings";
import { ensureV2Bucket, V2_BUCKET } from "@/lib/v2-db";

const SETTINGS_PATH = "_config/admin-settings.json";

function mergeSettings(raw?: Partial<AdminSettings>): AdminSettings {
  return {
    whatsapp: {
      ...DEFAULT_ADMIN_SETTINGS.whatsapp,
      ...(raw?.whatsapp || {}),
    },
    defaults: {
      ...DEFAULT_ADMIN_SETTINGS.defaults,
      ...(raw?.defaults || {}),
    },
    officeHours: {
      enabled: false,
      startTime: "09:00",
      endTime: "20:00",
      ...(raw?.officeHours || {}),
    },
  };
}

export async function GET() {
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: true, source: "fallback", settings: DEFAULT_ADMIN_SETTINGS });
  }
  try {
    const { data, error } = await admin.storage.from(V2_BUCKET).download(SETTINGS_PATH);
    if (error || !data) {
      return NextResponse.json({ ok: true, source: "default", settings: DEFAULT_ADMIN_SETTINGS });
    }
    const parsed = JSON.parse(await data.text()) as Partial<AdminSettings>;
    return NextResponse.json({ ok: true, source: "supabase", settings: mergeSettings(parsed) });
  } catch {
    return NextResponse.json({ ok: true, source: "default", settings: DEFAULT_ADMIN_SETTINGS });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { settings?: Partial<AdminSettings> };
    const merged = mergeSettings(body.settings);
    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ ok: true, saved: false, settings: merged });
    }
    await ensureV2Bucket();
    const buf = Buffer.from(JSON.stringify({ ...merged, updatedAt: new Date().toISOString() }), "utf-8");
    const { error } = await admin.storage.from(V2_BUCKET).upload(SETTINGS_PATH, buf, {
      contentType: "application/json",
      upsert: true,
    });
    if (error) {
      return NextResponse.json({ ok: false, error: "Could not save settings to storage." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, saved: true, settings: merged });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid settings payload." }, { status: 400 });
  }
}
