"use client";

import React, { useCallback, useEffect, useState } from "react";

interface WaStatus {
  connected: boolean;
  state: "connected" | "scan_qr" | "connecting" | "offline" | "manual";
  label: string;
  bridgeStatus?: string;
}

export function WhatsAppStatusBadge() {
  const [status, setStatus] = useState<WaStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/v2/whatsapp/status", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as WaStatus;
        setStatus(d);
      } else {
        setStatus({ connected: false, state: "offline", label: "Status check failed" });
      }
    } catch {
      setStatus({ connected: false, state: "offline", label: "Could not reach server" });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const tone =
    !status
      ? { bg: "#f1f5f9", color: "#475569", border: "#cbd5e1", dot: "#94a3b8" }
      : status.state === "connected" || status.state === "manual"
        ? { bg: "#dcfce7", color: "#166534", border: "#86efac", dot: "#16a34a" }
        : status.state === "scan_qr" || status.state === "connecting"
          ? { bg: "#fffbeb", color: "#b45309", border: "#fde68a", dot: "#d97706" }
          : { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5", dot: "#dc2626" };

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "4px 10px",
          borderRadius: 99,
          fontSize: "calc(11.5px * var(--yh-scale))",
          fontWeight: 600,
          background: tone.bg,
          color: tone.color,
          border: `1px solid ${tone.border}`,
        }}
      >
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: tone.dot }} />
        {checking ? "Checking…" : status?.label || "Checking…"}
      </span>
      <button
        type="button"
        disabled={checking}
        onClick={() => void check()}
        style={{
          height: 24,
          padding: "0 8px",
          borderRadius: 99,
          border: "1px solid #cbd5e1",
          background: "#fff",
          color: "#334155",
          fontSize: "calc(11px * var(--yh-scale))",
          fontWeight: 600,
          cursor: checking ? "wait" : "pointer",
        }}
        title="Check live WhatsApp connection status"
      >
        ↻ Check
      </button>
    </div>
  );
}
