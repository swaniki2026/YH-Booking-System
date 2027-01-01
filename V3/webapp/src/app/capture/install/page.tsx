"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function CaptureInstallPage() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [qrUrl, setQrUrl] = useState("");
  const [pageUrl, setPageUrl] = useState("https://yhbs.swaniki.com/capture/install");
  const [copied, setCopied] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://yhbs.swaniki.com";
    const full = `${origin}/capture/install`;
    setPageUrl(full);

    QRCode.toDataURL(full, { width: 180, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
      .then((d) => setQrUrl(d))
      .catch(() => {});

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === "accepted") {
      setInstalled(true);
      setInstallPrompt(null);
    }
  }

  async function handleCopy() {
    await navigator.clipboard?.writeText(pageUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "#f6f7f9",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 16px 40px",
        fontFamily: "var(--yh-font, system-ui, sans-serif)",
        color: "#0f172a",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 18,
          boxShadow: "0 14px 38px rgba(15,23,42,0.08)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            background: "linear-gradient(135deg, #c80025 0%, #991b1b 100%)",
            color: "#fff",
            padding: "20px 20px 18px",
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <img
            src="/icons/yh-assist-300.png"
            alt="Yash Honda Staff Assist"
            width={52}
            height={52}
            style={{ borderRadius: 12, background: "#fff", padding: 3, flexShrink: 0 }}
          />
          <div>
            <div style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.9 }}>
              Employees Only · Staff PIN Required
            </div>
            <h1 style={{ fontSize: "calc(19px * var(--yh-scale))", fontWeight: 700, margin: "2px 0 0", lineHeight: 1.2 }}>
              Yash Honda Staff Assist
            </h1>
            <div style={{ fontSize: "calc(12px * var(--yh-scale))", opacity: 0.9, marginTop: 2 }}>
              Install on Android or iPhone home screen
            </div>
          </div>
        </div>

        <div style={{ padding: "18px 20px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
          {installed ? (
            <div
              style={{
                background: "#dcfce7",
                border: "1px solid #86efac",
                color: "#166534",
                borderRadius: 10,
                padding: "10px 12px",
                fontSize: "calc(13px * var(--yh-scale))",
                fontWeight: 600,
                textAlign: "center",
              }}
            >
              App installed! Look for <strong>YH Assist</strong> on your home screen.
            </div>
          ) : installPrompt ? (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              style={{
                height: 44,
                borderRadius: 10,
                border: "none",
                background: "#c80025",
                color: "#fff",
                fontSize: "calc(14px * var(--yh-scale))",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Install YH Assist App
            </button>
          ) : (
            <Link
              href="/capture"
              style={{
                height: 44,
                borderRadius: 10,
                background: "#c80025",
                color: "#fff",
                fontSize: "calc(14px * var(--yh-scale))",
                fontWeight: 700,
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              Open Staff Assist App →
            </Link>
          )}

          {/* Share / Scan QR */}
          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: 14,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700, color: "#334155", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Scan on Employee Phone
            </div>
            {qrUrl ? (
              <img src={qrUrl} alt="Install YH Assist QR Code" width={160} height={160} style={{ borderRadius: 8, background: "#fff", padding: 6, border: "1px solid #e2e8f0" }} />
            ) : (
              <div style={{ width: 160, height: 160, display: "grid", placeItems: "center", color: "#94a3b8", fontSize: "calc(12px * var(--yh-scale))" }}>
                Generating QR…
              </div>
            )}
            <div style={{ width: "100%", display: "flex", gap: 6, alignItems: "center" }}>
              <input
                readOnly
                value={pageUrl}
                style={{
                  flex: 1,
                  height: 34,
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  padding: "0 9px",
                  fontSize: "calc(11.5px * var(--yh-scale))",
                  color: "#334155",
                  background: "#fff",
                }}
              />
              <button
                type="button"
                onClick={() => void handleCopy()}
                style={{
                  height: 34,
                  padding: "0 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: copied ? "#dcfce7" : "#fff",
                  color: copied ? "#166534" : "#0f172a",
                  fontSize: "calc(12px * var(--yh-scale))",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {copied ? "Copied ✓" : "Copy"}
              </button>
            </div>
          </div>

          {/* 3-Step Install Instructions */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 11px", fontSize: "calc(11.5px * var(--yh-scale))", color: "#334155" }}>
              <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>Android (Chrome / Firefox)</div>
              <ol style={{ margin: 0, paddingLeft: 16, lineHeight: 1.5 }}>
                <li>Open the link above</li>
                <li>Tap <strong>⋮ Menu</strong></li>
                <li>Tap <strong>Add to Home screen / Install app</strong></li>
              </ol>
            </div>
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 11px", fontSize: "calc(11.5px * var(--yh-scale))", color: "#334155" }}>
              <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>iPhone (Safari)</div>
              <ol style={{ margin: 0, paddingLeft: 16, lineHeight: 1.5 }}>
                <li>Open in <strong>Safari</strong></li>
                <li>Tap <strong>Share (□↑)</strong></li>
                <li>Tap <strong>Add to Home Screen</strong></li>
              </ol>
            </div>
          </div>

          <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "#64748b", textAlign: "center", lineHeight: 1.45 }}>
            Customers should <strong>not</strong> use this link — use the <strong>Customer KYC</strong> button inside a booking to send them their private upload link.
          </div>
        </div>
      </div>
    </div>
  );
}
