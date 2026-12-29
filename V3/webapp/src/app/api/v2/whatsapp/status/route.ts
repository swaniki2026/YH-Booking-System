import { NextResponse } from "next/server";
import { readWhatsAppConfig } from "@/lib/whatsapp-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { config } = await readWhatsAppConfig();

  if (config.provider === "manual") {
    return NextResponse.json({
      ok: true,
      provider: "manual",
      connected: true,
      state: "manual",
      label: "Manual Mode (WhatsApp Web)",
    });
  }

  if (config.provider === "meta") {
    const ready = Boolean(config.phoneNumberId && config.accessToken);
    return NextResponse.json({
      ok: true,
      provider: "meta",
      connected: ready,
      state: ready ? "connected" : "offline",
      label: ready ? "Meta Cloud API Configured" : "Meta API Credentials Missing",
    });
  }

  // QR Bridge live health check
  if (!config.qrBridgeUrl) {
    return NextResponse.json({
      ok: true,
      provider: "qr_bridge",
      connected: false,
      state: "offline",
      label: "QR Bridge URL Not Set",
    });
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${config.qrBridgeUrl}/health`, {
      cache: "no-store",
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      return NextResponse.json({
        ok: true,
        provider: "qr_bridge",
        connected: false,
        state: "offline",
        label: `Bridge Offline (HTTP ${res.status})`,
      });
    }

    const data = (await res.json().catch(() => ({}))) as {
      status?: string;
      qrAvailable?: boolean;
      phone?: string;
      user?: { id?: string; name?: string };
      uptime?: number;
    };

    const st = String(data.status || "").toUpperCase();
    const isConnected = st === "CONNECTED" || st === "READY" || st === "OPEN" || st === "WORKING";
    const needsQr = st === "SCAN_QR_CODE" || Boolean(data.qrAvailable);

    return NextResponse.json({
      ok: true,
      provider: "qr_bridge",
      connected: isConnected,
      state: isConnected ? "connected" : needsQr ? "scan_qr" : "connecting",
      label: isConnected
        ? `WhatsApp Connected${data.phone ? ` (${data.phone})` : ""}`
        : needsQr
          ? "Scan QR Code Required"
          : `Bridge Status: ${st || "Starting…"}`,
      bridgeStatus: st || "UNKNOWN",
      uptime: data.uptime ?? null,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      provider: "qr_bridge",
      connected: false,
      state: "offline",
      label: "Bridge Unreachable / Sleeping",
    });
  }
}
