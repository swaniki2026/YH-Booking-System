import { NextResponse } from "next/server";
import { readWhatsAppConfig } from "@/lib/whatsapp-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { config } = await readWhatsAppConfig();
  if (!config.qrBridgeUrl) {
    return new NextResponse("QR Bridge URL is not configured yet.", { status: 404 });
  }
  try {
    const res = await fetch(`${config.qrBridgeUrl}/qr`, {
      headers: {
        ...(config.qrBridgeSecret ? { Authorization: `Bearer ${config.qrBridgeSecret}` } : {}),
      },
      cache: "no-store",
    });
    const html = await res.text();
    return new NextResponse(html, {
      status: res.status,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (err) {
    return new NextResponse(
      `Could not reach QR Bridge: ${err instanceof Error ? err.message : String(err)}`,
      { status: 502 }
    );
  }
}
