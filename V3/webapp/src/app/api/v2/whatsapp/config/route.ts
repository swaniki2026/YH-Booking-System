import { NextRequest, NextResponse } from "next/server";
import { getPublicWhatsAppConfig, saveWhatsAppConfig, type WhatsAppConfig } from "@/lib/whatsapp-config";

export const runtime = "nodejs";

export async function GET() {
  const config = await getPublicWhatsAppConfig();
  return NextResponse.json({ ok: true, config });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<WhatsAppConfig>;
    const res = await saveWhatsAppConfig(body);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error || "Save failed." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, config: res.publicConfig });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
}
