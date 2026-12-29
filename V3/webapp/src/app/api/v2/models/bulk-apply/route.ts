import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { upsertV2Model } from "@/lib/v2-db";
import type { ModelMasterEntry } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      models?: ModelMasterEntry[];
      actor?: string;
    };
    const models = Array.isArray(body.models) ? body.models : [];
    if (models.length === 0) {
      return NextResponse.json({ ok: true, updated: 0 });
    }

    // Automatic pre-apply snapshot backup in Supabase Storage
    const admin = createAdminClient();
    if (admin) {
      try {
        const { data: current } = await admin.from("v2_model_master").select("code, payload");
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        await admin.storage.from("v2-documents").upload(
          `_system/model-master-backups/backup-${stamp}.json`,
          Buffer.from(
            JSON.stringify({
              backedUpAt: new Date().toISOString(),
              actor: body.actor || "Admin",
              count: current?.length || 0,
              rows: current || [],
            }),
            "utf-8"
          ),
          { contentType: "application/json", upsert: true }
        );
      } catch {
        // Backup best-effort; continue
      }
    }

    // Safe upsert ONLY — NEVER deletes rows missing from a filtered sheet!
    let updated = 0;
    for (const m of models) {
      if (!m.code || !m.name) continue;
      await upsertV2Model(m);
      updated += 1;
    }

    return NextResponse.json({ ok: true, updated });
  } catch {
    return NextResponse.json({ ok: false, error: "Bulk apply failed" }, { status: 500 });
  }
}
