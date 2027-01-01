"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { BookingRecord } from "@/lib/types";
import { getClientFolderName } from "@/lib/model-master";

interface Props {
  open: boolean;
  booking: BookingRecord;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function PhoneQrModal({ open, booking, onClose, onToast }: Props) {
  const [captureUrl, setCaptureUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [expiresLabel, setExpiresLabel] = useState("6 hours or 9:00 PM IST");
  const [loading, setLoading] = useState(false);

  const customerName = [booking.name, booking.middleName, booking.lastName].filter(Boolean).join(" ").trim();
  const folderName = getClientFolderName(booking);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function issueToken() {
      setLoading(true);
      try {
        const res = await fetch("/api/v2/capture/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingNo: booking.bookingNo,
            customerName,
            folderName,
          }),
        });
        const data = (await res.json()) as { ok?: boolean; token?: string; expiresAt?: string };
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const url = `${origin}/capture?t=${encodeURIComponent(data.token || booking.bookingNo)}`;
        if (cancelled) return;
        setCaptureUrl(url);
        if (data.expiresAt) {
          const dt = new Date(data.expiresAt);
          setExpiresLabel(
            `Expires ${dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST`
          );
        }
        const qr = await QRCode.toDataURL(url, { width: 180, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } });
        if (!cancelled) setQrDataUrl(qr);
      } catch {
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const url = `${origin}/capture?b=${encodeURIComponent(booking.bookingNo)}`;
        if (!cancelled) {
          setCaptureUrl(url);
          const qr = await QRCode.toDataURL(url, { width: 180, margin: 1 });
          setQrDataUrl(qr);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void issueToken();
    return () => {
      cancelled = true;
    };
  }, [open, booking.bookingNo, customerName, folderName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function handleCopy() {
    if (!captureUrl) return;
    void navigator.clipboard?.writeText(captureUrl);
    onToast("Magic Link copied to clipboard!");
  }

  function handleWhatsApp() {
    if (!captureUrl) return;
    const text = `Yash Honda Phone Assist\nCustomer: ${customerName}\nFolder: ${folderName}/\nUpload link (auto-expires): ${captureUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    onToast("Opened WhatsApp share with customer folder & magic link.");
  }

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
          background: "#ffffff",
          borderRadius: 16,
          overflow: "hidden",
          boxShadow: "0 24px 48px rgba(15,23,42,0.28)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            background: "linear-gradient(90deg, #b80d28 0%, #d41432 100%)",
            color: "#fff",
            padding: "12px 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontWeight: 700,
          }}
        >
          <span>Phone Assist QR &amp; Magic Link</span>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "none", border: "none", color: "#fff", fontSize: "calc(16px * var(--yh-scale))", cursor: "pointer" }}
          >
            ✕
          </button>
        </div>
        <div style={{ padding: 18, textAlign: "center" }}>
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
            Documents will be tagged to Customer &amp; Folder:
          </div>
          <div style={{ fontWeight: 700, fontSize: "calc(15px * var(--yh-scale))", color: "#0f172a", marginTop: 4 }}>{customerName}</div>
          <div
            style={{
              fontFamily: "ui-monospace, monospace",
              fontSize: "calc(12px * var(--yh-scale))",
              fontWeight: 700,
              background: "#e2e8f0",
              color: "#0f172a",
              padding: "4px 9px",
              borderRadius: 6,
              margin: "6px auto 14px",
              display: "inline-block",
            }}
          >
            {folderName}/
          </div>

          <div
            style={{
              padding: 12,
              border: "2px dashed #cbd5e1",
              borderRadius: 14,
              display: "inline-flex",
              flexDirection: "column",
              alignItems: "center",
              minWidth: 196,
              minHeight: 196,
              justifyContent: "center",
            }}
          >
            {loading || !qrDataUrl ? (
              <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748b" }}>Generating QR...</span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt="Phone Assist QR" width={176} height={176} />
            )}
          </div>

          <div
            style={{
              fontSize: "calc(11.5px * var(--yh-scale))",
              color: "#b45309",
              background: "#ffedd5",
              fontWeight: 600,
              margin: "10px auto 12px",
              padding: "4px 10px",
              borderRadius: 999,
              display: "inline-block",
            }}
          >
            {expiresLabel} (6h / 9:00 PM IST)
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button
              type="button"
              onClick={handleWhatsApp}
              style={{
                background: "#16a34a",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: "9px 12px",
                fontSize: "calc(12.5px * var(--yh-scale))",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Send via WhatsApp
            </button>
            <button
              type="button"
              onClick={handleCopy}
              style={{
                background: "#0f172a",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: "9px 12px",
                fontSize: "calc(12.5px * var(--yh-scale))",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Copy Link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
