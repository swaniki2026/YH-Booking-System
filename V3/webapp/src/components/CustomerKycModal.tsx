"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { BookingRecord } from "@/lib/types";

interface Props {
  open: boolean;
  booking: BookingRecord;
  waState: "checking" | "connected" | "scan_qr" | "offline" | "manual";
  waLabel: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function CustomerKycModal({ open, booking, waState, waLabel, onClose, onToast }: Props) {
  const [kycUrl, setKycUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [sendingWa, setSendingWa] = useState(false);

  const customerName = [booking.name, booking.middleName, booking.lastName].filter(Boolean).join(" ").trim();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const base = typeof window !== "undefined" ? window.location.origin : "https://yhbs.swaniki.com";
    const url = `${base}/k/${encodeURIComponent(booking.bookingNo)}`;
    setKycUrl(url);
    QRCode.toDataURL(url, { width: 180, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
      .then((qr) => {
        if (!cancelled) setQrDataUrl(qr);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, booking.bookingNo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleCopy() {
    if (!kycUrl) return;
    await navigator.clipboard?.writeText(kycUrl).catch(() => {});
    onToast("Customer KYC link copied to clipboard!");
  }

  async function handleSendWhatsApp() {
    if (sendingWa || !kycUrl) return;
    setSendingWa(true);
    if (typeof document !== "undefined") document.body.style.cursor = "wait";
    try {
      await navigator.clipboard?.writeText(kycUrl).catch(() => {});
      const cleanPhone = (booking.phone || "").replace(/\D/g, "");
      const msg = `Hi ${booking.name}, please upload your KYC documents for your Honda ${booking.model || ""} booking (${booking.bookingNo}) here: ${kycUrl}\n\nThis is an automated message — replies are not monitored. For further assistance, please reach out to the sales representative that assisted you.`;

      const waRes = await fetch("/api/v2/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: booking.phone,
          customerName: booking.name || "Customer",
          model: booking.model || "Honda",
          bookingNo: booking.bookingNo,
          link: kycUrl,
          mode: "template",
        }),
      }).catch(() => null);

      if (waRes && waRes.ok) {
        onToast(`KYC link sent via WhatsApp to ${booking.phone}!`);
        return;
      }

      const waErr = waRes ? ((await waRes.json().catch(() => ({}))) as { error?: string }) : {};
      if (cleanPhone.length >= 10) {
        const wa = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
        window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
      }
      onToast(
        waErr.error
          ? `API fallback (${waErr.error}) — opened WhatsApp Web instead.`
          : "Customer KYC link copied! Opening WhatsApp."
      );
    } catch {
      onToast("Could not send WhatsApp KYC link.");
    } finally {
      setSendingWa(false);
      if (typeof document !== "undefined") document.body.style.cursor = "";
    }
  }

  const dotColor =
    waState === "connected" || waState === "manual"
      ? "#4ade80"
      : waState === "scan_qr"
        ? "#facc15"
        : "#fca5a5";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 80,
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          width: 390,
          maxWidth: "92vw",
          background: "#fff",
          borderRadius: 14,
          border: "1px solid #e2e8f0",
          boxShadow: "0 20px 50px rgba(15,23,42,0.22)",
          overflow: "hidden",
          fontFamily: "var(--yh-font, inherit)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: "12px 16px",
            background: "#b91c1c",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ fontSize: "calc(14px * var(--yh-scale))", fontWeight: 700 }}>Customer KYC Upload</div>
            <div style={{ fontSize: "calc(11px * var(--yh-scale))", opacity: 0.9 }}>
              {customerName || "Customer"} · {booking.bookingNo}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 26,
              height: 26,
              borderRadius: "50%",
              border: "none",
              background: "rgba(255,255,255,0.2)",
              color: "#fff",
              fontSize: "calc(16px * var(--yh-scale))",
              cursor: "pointer",
              lineHeight: 1,
            }}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div style={{ padding: 16, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#475569", textAlign: "center" }}>
            Customer scans this QR or opens the WhatsApp link to upload their KYC documents directly.
          </div>

          <div
            style={{
              padding: 10,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 200,
              minHeight: 200,
            }}
          >
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Customer KYC QR Code" width={180} height={180} />
            ) : (
              <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#94a3b8" }}>Generating QR…</span>
            )}
          </div>

          <div
            style={{
              width: "100%",
              display: "flex",
              gap: 6,
              alignItems: "center",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: "6px 8px",
            }}
          >
            <span
              style={{
                flex: 1,
                fontSize: "calc(11.5px * var(--yh-scale))",
                color: "#0f172a",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={kycUrl}
            >
              {kycUrl}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              style={{
                padding: "4px 10px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                background: "#fff",
                color: "#0f172a",
                fontSize: "calc(11px * var(--yh-scale))",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Copy
            </button>
          </div>

          <button
            type="button"
            disabled={sendingWa}
            onClick={() => void handleSendWhatsApp()}
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: 9,
              border: "none",
              background: sendingWa ? "#15803d" : "#16a34a",
              color: "#fff",
              fontSize: "calc(13px * var(--yh-scale))",
              fontWeight: 700,
              cursor: sendingWa ? "wait" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: sendingWa ? 0.85 : 1,
            }}
            title={`Send Customer KYC link via WhatsApp · ${waLabel}`}
          >
            {sendingWa ? (
              <>
                <span className="yh-spin" /> Sending WhatsApp KYC…
              </>
            ) : (
              <>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: dotColor }} />
                Send WhatsApp KYC ({booking.phone || "No Phone"})
              </>
            )}
          </button>

          <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#64748b", textAlign: "center" }}>{waLabel}</div>
        </div>
      </div>
    </div>
  );
}
