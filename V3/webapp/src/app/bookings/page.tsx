"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";
import {
  AgePill,
  colorDotHex,
  fmtINR,
  navigateToBooking,
  simpleColor,
  StatusPill,
  tableCardStyle,
  tableCellStyle,
  tableHeadCellStyle,
} from "@/lib/ui-helpers";

export default function BookingsDirectoryPage() {
  const { bookings, setActiveIdx } = useV2Store();
  const [q, setQ] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const router = useRouter();

  const branches = Array.from(new Set(bookings.map((b) => b.branch)));
  const filtered = bookings
    .filter((b) => {
      const matchBranch = branchFilter === "ALL" || b.branch === branchFilter;
      const s = q.trim().toLowerCase().replace(/^#/, "");
      const ch = (b.chassisNo || "").toLowerCase();
      const matchQ =
        !s ||
        `${b.name} ${b.middleName} ${b.lastName}`.toLowerCase().includes(s) ||
        b.phone.includes(s) ||
        b.bookingNo.toLowerCase().includes(s) ||
        ch.includes(s) ||
        ch.slice(-4).includes(s) ||
        b.model.toLowerCase().includes(s);
      return matchBranch && matchQ;
    })
    .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

  return (
    <V2PageShell title="All Bookings">
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 14,
        }}
      >
        <input
          type="text"
          autoComplete="off"
          data-lpignore="true"
          style={{
            height: 36,
            minWidth: 260,
            maxWidth: 360,
            flex: 1,
            border: "1px solid var(--yh-border)",
            borderRadius: 9,
            padding: "0 12px",
            background: "#fff",
            fontFamily: "var(--yh-font)",
            fontSize: "calc(12.5px * var(--yh-scale))",
            color: "var(--yh-ink)",
            outline: "none",
          }}
          placeholder="Filter by name, phone, booking # or chassis…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          style={{
            height: 36,
            border: "1px solid var(--yh-border)",
            borderRadius: 9,
            padding: "0 12px",
            background: "#fff",
            fontFamily: "var(--yh-font)",
            fontSize: "calc(12.5px * var(--yh-scale))",
            color: "var(--yh-ink-2)",
          }}
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        >
          <option value="ALL">All Branches</option>
          {branches.map((br) => (
            <option key={br} value={br}>
              {br}
            </option>
          ))}
        </select>
        <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--yh-muted)" }}>
          Showing <strong>{filtered.length}</strong> bookings
        </span>
      </div>

      <div style={tableCardStyle}>
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid var(--yh-border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>All Bookings</strong>
          <span style={{ fontSize: 11.5, color: "var(--yh-muted)" }}>Click any row to open Cockpit</span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="v2-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={tableHeadCellStyle}>Booking No.</th>
                <th style={tableHeadCellStyle}>Customer</th>
                <th style={tableHeadCellStyle}>Model &amp; Chassis</th>
                <th style={tableHeadCellStyle}>Branch</th>
                <th style={{ ...tableHeadCellStyle, textAlign: "center" }}>AGEING</th>
                <th style={tableHeadCellStyle}>Accounts Gate</th>
                <th style={{ ...tableHeadCellStyle, textAlign: "right" }}>Balance</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => {
                const idx = bookings.findIndex((x) => x.bookingNo === b.bookingNo);
                const due = b.pricing.reduce((s, p) => (p.key === "disc" ? s - p.val : s + p.val), 0);
                const paid = b.receipts.reduce((s, r) => s + r.amount, 0);
                const bal = Math.max(0, due - paid);
                const ch4 = (b.chassisNo || "").slice(-4);
                return (
                  <tr
                    key={b.bookingNo}
                    style={{ cursor: "pointer", transition: "background 0.12s" }}
                    onClick={() => navigateToBooking(b.bookingNo, idx, setActiveIdx, (href) => router.push(href))}
                    title="Click anywhere on this row to open in Cockpit"
                  >
                    <td className="tabular" style={tableCellStyle}>
                      <strong>{b.bookingNo}</strong>
                    </td>
                    <td style={tableCellStyle}>
                      <strong style={{ fontWeight: 600 }}>
                        {b.name} {b.middleName} {b.lastName}
                      </strong>{" "}
                      <span style={{ color: "var(--yh-muted)" }}>· {b.phone}</span>
                    </td>
                    <td style={tableCellStyle}>
                      {b.model} ·{" "}
                      <span style={{ color: "var(--yh-muted)" }}>
                        <span
                          style={{
                            display: "inline-block",
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: colorDotHex(b.color),
                            border: "1px solid rgba(0,0,0,0.15)",
                            marginRight: 4,
                            verticalAlign: "middle",
                          }}
                        />
                        {simpleColor(b.color)} · #{ch4 || "—"}
                      </span>
                    </td>
                    <td style={tableCellStyle}>{b.branch}</td>
                    <td className="tabular" style={{ ...tableCellStyle, textAlign: "center" }}>
                      <AgePill dateStr={b.bookingDate} />
                    </td>
                    <td style={tableCellStyle}>
                      <StatusPill tone={b.approvals.accountsOk ? "ok" : "warn"}>
                        {b.approvals.accountsOk ? "Approved" : "Pending"}
                      </StatusPill>
                    </td>
                    <td
                      className="tabular"
                      style={{
                        ...tableCellStyle,
                        textAlign: "right",
                        fontWeight: 600,
                        color: bal > 0 ? "var(--yh-bad)" : "var(--yh-ok)",
                      }}
                    >
                      {bal > 0 ? fmtINR(bal) : "Paid"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </V2PageShell>
  );
}
