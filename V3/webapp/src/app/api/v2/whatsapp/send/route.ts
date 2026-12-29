import { NextRequest, NextResponse } from "next/server";
import { readWhatsAppConfig } from "@/lib/whatsapp-config";
import { appendWhatsAppLog } from "@/lib/whatsapp-log";

export const runtime = "nodejs";

function normalizePhone(raw: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function POST(req: NextRequest) {
  const { config } = await readWhatsAppConfig();
  const phoneNumberId = config.phoneNumberId;
  const accessToken = config.accessToken;
  const templateName = config.templateName || "kyc_upload_link";
  const templateLang = config.templateLang || "en";

  let body: {
    phone?: string;
    customerName?: string;
    model?: string;
    bookingNo?: string;
    link?: string;
    mode?: "template" | "text";
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const to = normalizePhone(body.phone || "");
  if (to.length < 10) {
    return NextResponse.json({ ok: false, error: "Customer phone number is missing or invalid." }, { status: 400 });
  }

  const customerName = (body.customerName || "Customer").trim();
  const model = (body.model || "Honda").trim();
  const bookingNo = (body.bookingNo || "").trim();
  const link = (body.link || "").trim();

  // Route 1: Manual mode (always falls back cleanly to WhatsApp Web)
  if (config.provider === "manual") {
    await appendWhatsAppLog({
      bookingNo,
      customerName,
      phone: to,
      status: "fallback",
      templateName: "Manual WhatsApp Web",
    });
    return NextResponse.json(
      { ok: false, manualMode: true, error: "Manual mode active — opening WhatsApp Web." },
      { status: 503 }
    );
  }

  // Route 2: QR Bridge mode (posts free-text message to configured bridge server)
  if (config.provider === "qr_bridge") {
    if (!config.qrBridgeUrl) {
      await appendWhatsAppLog({
        bookingNo,
        customerName,
        phone: to,
        status: "failed",
        templateName: "QR Bridge",
        error: "QR Bridge URL not configured yet.",
      });
      return NextResponse.json(
        { ok: false, configured: false, error: "QR Bridge Server URL is not set in Admin → WhatsApp." },
        { status: 503 }
      );
    }
    const msgText = (config.qrFreeTextTemplate || "")
      .replace(/\{name\}/g, customerName)
      .replace(/\{model\}/g, model)
      .replace(/\{bookingNo\}/g, bookingNo)
      .replace(/\{link\}/g, link);
    try {
      const headers = {
        "Content-Type": "application/json",
        ...(config.qrBridgeSecret ? { Authorization: `Bearer ${config.qrBridgeSecret}` } : {}),
      };
      const payload = JSON.stringify({ to, phone: to, text: msgText, message: msgText, bookingNo });
      let bridgeRes = await fetch(`${config.qrBridgeUrl}/send-test`, { method: "POST", headers, body: payload });
      if (bridgeRes.status === 404) {
        bridgeRes = await fetch(`${config.qrBridgeUrl}/send`, { method: "POST", headers, body: payload });
      }
      const bData = (await bridgeRes.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string };
      if (!bridgeRes.ok || bData.ok === false) {
        const errMsg = bData.error || `QR Bridge returned HTTP ${bridgeRes.status}`;
        await appendWhatsAppLog({
          bookingNo,
          customerName,
          phone: to,
          status: "failed",
          templateName: "QR Bridge",
          error: errMsg,
        });
        return NextResponse.json({ ok: false, error: errMsg }, { status: 502 });
      }
      await appendWhatsAppLog({
        bookingNo,
        customerName,
        phone: to,
        status: "sent",
        templateName: "QR Bridge",
        messageId: bData.id,
      });
      return NextResponse.json({ ok: true, provider: "qr_bridge", to, messageId: bData.id || null });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Could not reach QR Bridge server.";
      await appendWhatsAppLog({
        bookingNo,
        customerName,
        phone: to,
        status: "failed",
        templateName: "QR Bridge",
        error: errMsg,
      });
      return NextResponse.json({ ok: false, error: errMsg }, { status: 502 });
    }
  }

  // Route 3: Official Meta Cloud API (default)
  if (!phoneNumberId || !accessToken) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: "WhatsApp API env vars (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN) are not set yet.",
      },
      { status: 503 }
    );
  }

  const graphUrl = `https://graph.facebook.com/v22.0/${phoneNumberId}/messages`;

  const payload =
    body.mode === "text"
      ? {
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: {
            preview_url: true,
            body: `Hi ${customerName}, please upload your KYC documents for your Honda ${model} booking (${bookingNo}) here: ${link}\n\nThis is an automated message — replies are not monitored. For further assistance, please reach out to the sales representative that assisted you.`,
          },
        }
      : {
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: templateName,
            language: { code: templateLang },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: customerName },
                  { type: "text", text: model },
                  { type: "text", text: bookingNo },
                  { type: "text", text: link },
                ],
              },
            ],
          },
        };

  try {
    const sendToGraph = async (bodyPayload: Record<string, unknown>) => {
      const r = await fetch(graphUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
      });
      const json = (await r.json()) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string; code?: number; error_subcode?: number };
      };
      return { res: r, data: json };
    };

    let { res, data } = await sendToGraph(payload);

    // If Meta says template language mismatch (132001), auto-retry between "en" and "en_US"
    if (!res.ok && body.mode !== "text" && data.error?.code === 132001) {
      const altLang = templateLang === "en" ? "en_US" : "en";
      const altPayload = {
        ...payload,
        template: {
          ...(payload as { template: Record<string, unknown> }).template,
          language: { code: altLang },
        },
      };
      ({ res, data } = await sendToGraph(altPayload));
    }

    if (!res.ok) {
      const errMsg = data.error?.message || "Meta WhatsApp API returned an error.";
      await appendWhatsAppLog({
        bookingNo,
        customerName,
        phone: to,
        status: "failed",
        templateName,
        error: errMsg,
      });
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          status: res.status,
          errorCode: data.error?.code,
          error: errMsg,
        },
        { status: res.status }
      );
    }

    const messageId = data.messages?.[0]?.id || undefined;
    await appendWhatsAppLog({
      bookingNo,
      customerName,
      phone: to,
      status: "sent",
      templateName,
      messageId,
    });

    return NextResponse.json({
      ok: true,
      configured: true,
      to,
      templateName,
      messageId: messageId || null,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Failed to reach Meta WhatsApp API.";
    await appendWhatsAppLog({
      bookingNo,
      customerName,
      phone: to,
      status: "failed",
      templateName,
      error: errMsg,
    });
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        error: errMsg,
      },
      { status: 502 }
    );
  }
}
