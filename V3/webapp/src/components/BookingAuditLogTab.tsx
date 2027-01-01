"use client";

import React from "react";
import type { BookingAuditEntry, BookingRecord } from "@/lib/types";

const SRC_STYLE: Record<BookingAuditEntry["source"], { bg: string; color: string }> = {
  "BS Desk": { bg: "#e2e8f0", color: "#0f172a" },
  "BS Mobile": { bg: "#dcfce7", color: "#166534" },
  "BS Extn": { bg: "#dbeafe", color: "#1e40af" },
  "KYC Link": { bg: "#d1fae5", color: "#065f46" },
  "AI Check": { bg: "#fee2e2", color: "#991b1b" },
};

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export function BookingAuditLogTab({ booking }: { booking: BookingRecord }) {
  const entries: BookingAuditEntry[] =
    booking.auditLog && booking.auditLog.length > 0
      ? [...booking.auditLog].sort((a, b) => (b.at || "").localeCompare(a.at || ""))
      : [
          {
            id: "init",
            at: new Date().toISOString(),
            user: booking.salesExec || "Staff",
            source: "BS Desk",
            action: "Booking Record",
            detail: booking.stageHistory || `Created ${booking.bookingDate} · ${booking.model}`,
          },
        ];

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 260,
        fontFamily: "var(--yh-font, inherit)",
      }}
    >
      <div
        style={{
          padding: "8px 14px",
          borderBottom: "1px solid #e2e8f0",
          background: "#f8fafc",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "calc(12px * var(--yh-scale))",
          fontWeight: 700,
          color: "#0f172a",
        }}
      >
        <span>Audit Log · {booking.bookingNo}</span>
        <span style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, color: "#64748b" }}>
          {entries.length} {entries.length === 1 ? "event" : "events"} · Read-only
        </span>
      </div>
      <div style={{ flex: 1, overflowY: "auto", overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            tableLayout: "fixed",
            fontSize: "calc(11.5px * var(--yh-scale))",
          }}
        >
          <thead>
            <tr>
              {[
                { label: "Timestamp", width: "136px" },
                { label: "User", width: "110px" },
                { label: "Source", width: "86px" },
                { label: "Action", width: "175px" },
                { label: "Change / Details", width: "auto" },
              ].map((h) => (
                <th
                  key={h.label}
                  style={{
                    width: h.width,
                    textAlign: "left",
                    padding: "7px 10px",
                    fontSize: "calc(10px * var(--yh-scale))",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#64748b",
                    background: "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                    whiteSpace: "nowrap",
                    position: "sticky",
                    top: 0,
                    zIndex: 1,
                  }}
                >
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((row) => {
              const st = SRC_STYLE[row.source] || SRC_STYLE["BS Desk"];
              return (
                <tr key={row.id} className="yh-log-row">
                  <td style={tdStyle} title={row.at}>
                    <span style={{ color: "#64748b", fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                      {fmtTime(row.at)}
                    </span>
                  </td>
                  <td style={tdStyle} title={row.user}>
                    <strong style={{ color: "#0f172a" }}>{row.user}</strong>
                  </td>
                  <td style={tdStyle}>
                    <span
                      style={{
                        display: "inline-block",
                        fontSize: "calc(9.5px * var(--yh-scale))",
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: 99,
                        background: st.bg,
                        color: st.color,
                      }}
                    >
                      {row.source}
                    </span>
                  </td>
                  <td style={tdStyle} title={row.action}>
                    <strong style={{ color: "#1e293b" }}>{row.action}</strong>
                  </td>
                  <td style={tdStyle} title={`${row.from ? `${row.from} → ` : ""}${row.to || row.detail}`}>
                    {row.from || row.to ? (
                      <>
                        {row.from && (
                          <span
                            style={{
                              background: "#fee2e2",
                              color: "#991b1b",
                              padding: "1px 5px",
                              borderRadius: 4,
                              textDecoration: "line-through",
                              fontSize: "calc(10.5px * var(--yh-scale))",
                            }}
                          >
                            {row.from}
                          </span>
                        )}
                        {row.from && row.to && <span style={{ margin: "0 5px", color: "#64748b" }}>→</span>}
                        {row.to && (
                          <span
                            style={{
                              background: "#dcfce7",
                              color: "#166534",
                              padding: "1px 5px",
                              borderRadius: 4,
                              fontWeight: 700,
                              fontSize: "calc(10.5px * var(--yh-scale))",
                            }}
                          >
                            {row.to}
                          </span>
                        )}
                      </>
                    ) : (
                      row.detail
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const tdStyle: React.CSSProperties = {
  padding: "6px 10px",
  borderBottom: "1px solid #f1f5f9",
  color: "#1e293b",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  verticalAlign: "middle",
};
