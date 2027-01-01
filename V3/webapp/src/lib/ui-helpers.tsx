"use client";

import React from "react";

export const fmtINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

export function simpleColor(raw?: string): string {
  const s = (raw || "").toLowerCase();
  if (s.includes("black")) return "Black";
  if (s.includes("white")) return "White";
  if (s.includes("grey") || s.includes("gray") || s.includes("silver")) return "Grey";
  if (s.includes("blue")) return "Blue";
  if (s.includes("red") || s.includes("maroon")) return "Red";
  if (s.includes("green")) return "Green";
  if (s.includes("brown") || s.includes("bronze")) return "Brown";
  if (s.includes("orange")) return "Orange";
  if (s.includes("yellow") || s.includes("gold")) return "Gold";
  return raw || "—";
}

export function colorDotHex(raw?: string): string {
  const s = (raw || "").toLowerCase();
  if (s.includes("black")) return "#111827";
  if (s.includes("white")) return "#f1f5f9";
  if (s.includes("grey") || s.includes("gray") || s.includes("silver")) return "#64748b";
  if (s.includes("blue")) return "#2563eb";
  if (s.includes("red") || s.includes("maroon")) return "#dc2626";
  if (s.includes("green")) return "#16a34a";
  if (s.includes("brown") || s.includes("bronze")) return "#92400e";
  if (s.includes("orange")) return "#ea580c";
  if (s.includes("yellow") || s.includes("gold")) return "#ca8a04";
  return "#94a3b8";
}

export function calcAgeDays(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split(/[-/]/);
  let d: Date;
  if (parts.length === 3 && parts[0].length === 2) {
    d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
  } else {
    d = new Date(dateStr);
  }
  if (Number.isNaN(d.getTime())) return null;
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : 0;
}

export function calcTentativeDeliveryDate(dateStr: string, days: number): string {
  const safeDays = Math.max(0, Math.floor(Number(days) || 0));
  const parts = (dateStr || "").trim().split(/[-/]/);
  let d: Date;
  if (parts.length === 3 && parts[0].length <= 2 && parts[2].length === 4) {
    d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
  } else {
    d = new Date();
  }
  if (Number.isNaN(d.getTime())) d = new Date();
  d.setDate(d.getDate() + safeDays);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function AgePill({ dateStr }: { dateStr?: string }) {
  const age = calcAgeDays(dateStr);
  if (age === null) return <span style={{ color: "var(--yh-muted)" }}>—</span>;
  if (age >= 7) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2px 8px",
          borderRadius: 99,
          fontSize: "calc(11px * var(--yh-scale))",
          fontWeight: 600,
          background: "#fef3c7",
          color: "#92400e",
          border: "1px solid #fcd34d",
        }}
      >
        {age}d
      </span>
    );
  }
  return <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "var(--yh-ink-2)", fontWeight: 500 }}>{age}d</span>;
}

export function StatusPill({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "bad";
  children: React.ReactNode;
}) {
  const styles: Record<"ok" | "warn" | "bad", React.CSSProperties> = {
    ok: { background: "#dcfce7", color: "#166534", border: "1px solid #86efac" },
    warn: { background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a" },
    bad: { background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5" },
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 9px",
        borderRadius: 99,
        fontSize: "calc(11px * var(--yh-scale))",
        fontWeight: 600,
        whiteSpace: "nowrap",
        ...styles[tone],
      }}
    >
      {children}
    </span>
  );
}

export const tableCardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid var(--yh-border)",
  borderRadius: 14,
  overflow: "hidden",
};

export const tableHeadCellStyle: React.CSSProperties = {
  padding: "9px 12px",
  fontSize: "calc(10.5px * var(--yh-scale))",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "var(--yh-muted)",
  background: "#f8fafc",
  borderBottom: "1px solid var(--yh-border)",
  textAlign: "left",
  whiteSpace: "nowrap",
};

export const tableCellStyle: React.CSSProperties = {
  padding: "9px 12px",
  fontSize: "calc(12px * var(--yh-scale))",
  borderBottom: "1px solid var(--yh-border-subtle)",
  color: "var(--yh-ink)",
  verticalAlign: "middle",
};

export function navigateToBooking(
  bookingNo: string,
  idx: number,
  setActiveIdx: (i: number) => void,
  push: (href: string) => void
) {
  if (idx >= 0) setActiveIdx(idx);
  try {
    window.sessionStorage.setItem("yh_cockpit_open_booking", bookingNo);
  } catch {
    // ignore storage errors
  }
  push(`/?booking=${encodeURIComponent(bookingNo)}`);
}
