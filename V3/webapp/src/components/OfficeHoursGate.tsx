"use client";

import React, { useEffect, useState } from "react";
import type { OfficeHoursSettings } from "@/lib/admin-settings";
import { useV2Store } from "@/lib/v2-store";

function currentIstHHMM(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const h = parts.find((p) => p.type === "hour")?.value || "00";
    const m = parts.find((p) => p.type === "minute")?.value || "00";
    return `${h}:${m}`;
  } catch {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
}

export function OfficeHoursGate({ children }: { children: React.ReactNode }) {
  const { role } = useV2Store();
  const [hours, setHours] = useState<OfficeHoursSettings | null>(null);
  const [nowHHMM, setNowHHMM] = useState<string>(() => currentIstHHMM());

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v2/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { settings?: { officeHours?: OfficeHoursSettings } }) => {
        if (!cancelled && d.settings?.officeHours) {
          setHours(d.settings.officeHours);
        }
      })
      .catch(() => {});
    const id = setInterval(() => setNowHHMM(currentIstHHMM()), 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (!hours || !hours.enabled) return <>{children}</>;

  // Admin & Owner are always exempt from office-hours lock
  let loggedUser = "";
  try {
    loggedUser = (window.localStorage.getItem("yh_v2_logged_in_user_v1") || "").toLowerCase();
  } catch {
    loggedUser = "";
  }
  const isExempt = role === "Admin" || loggedUser.includes("owner") || loggedUser.includes("admin");
  if (isExempt) return <>{children}</>;

  const withinHours = nowHHMM >= hours.startTime && nowHHMM <= hours.endTime;
  if (withinHours) return <>{children}</>;

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f4f5f7",
        padding: 24,
      }}
    >
      <div
        style={{
          maxWidth: 440,
          width: "100%",
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderTop: "4px solid #c80025",
          borderRadius: 16,
          padding: 28,
          textAlign: "center",
          boxShadow: "0 14px 36px rgba(15,23,42,0.08)",
        }}
      >
        <div style={{ fontSize: "calc(38px * var(--yh-scale))", marginBottom: 8 }}>🕒</div>
        <h1 style={{ margin: "0 0 8px", fontSize: "calc(20px * var(--yh-scale))", fontWeight: 700, color: "#0f172a" }}>
          Outside Office Hours
        </h1>
        <p style={{ margin: "0 0 16px", fontSize: "calc(13.5px * var(--yh-scale))", color: "#475569", lineHeight: 1.55 }}>
          Yash Honda Booking System is currently closed for staff access.
          <br />
          Allowed hours: <strong>{hours.startTime} – {hours.endTime} IST</strong> (Now: <strong>{nowHHMM} IST</strong>)
        </p>
        <p style={{ margin: "0 0 18px", fontSize: "calc(12px * var(--yh-scale))", color: "#64748b" }}>
          Only <strong>Admin</strong> and <strong>Owner</strong> accounts can access the system outside office hours.
        </p>
        <button
          type="button"
          onClick={() => setNowHHMM(currentIstHHMM())}
          style={{
            height: 38,
            padding: "0 18px",
            borderRadius: 9,
            border: "none",
            background: "#c80025",
            color: "#fff",
            fontSize: "calc(13px * var(--yh-scale))",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          ↻ Check Again
        </button>
      </div>
    </div>
  );
}
