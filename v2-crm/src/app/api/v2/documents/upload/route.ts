import { NextRequest, NextResponse } from "next/server";
import { uploadV2DocumentDataUrl } from "@/lib/v2-db";
import type { BookingRecord } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      booking?: Pick<BookingRecord, "name" | "middleName" | "lastName" | "chassisNo">;
      filename?: string;
      dataUrl?: string;
    };
    if (!body.booking || !body.filename || !body.dataUrl) {
      return NextResponse.json({ ok: false, error: "Missing booking, filename, or dataUrl" }, { status: 400 });
    }
    const uploaded = await uploadV2DocumentDataUrl(body.booking, body.filename, body.dataUrl);
    if (!uploaded) {
      return NextResponse.json({ ok: true, stored: "local-only", storagePath: "", signedUrl: "" });
    }
    return NextResponse.json({
      ok: true,
      stored: "supabase-storage",
      storagePath: uploaded.storagePath,
      signedUrl: uploaded.signedUrl,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Upload failed" }, { status: 500 });
  }
}
