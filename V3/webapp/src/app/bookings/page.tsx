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

import type { BookingRecord } from "@/lib/types";
import { isCashBooking } from "@/lib/booking-utils";

function bookingStageKey(b: BookingRecord): string {
  if (b.approvals.deliveredAt || b.approvals.hsrpRecdDate) return "delivered";
  if (!b.model || !(b.name || "").trim()) return "sales";
  if (!b.approvals.passingOk) return "smgm";
  if (!b.approvals.accountsOk) return "acc";
  if (!b.approvals.parivahanSubmittedAt) return "rto";
  if (!b.approvals.pdiCompletedAt) return "pdi";
  return "hsrp";
}

function bookingDivision(b: BookingRecord): "RedWing" | "BigWing" {
  const hay = `${b.businessLine || ""} ${b.branch || ""}`.toLowerCase();
  return hay.includes("big") || hay.includes("bw") ? "BigWing" : "RedWing";
}

const selStyle: React.CSSProperties = {
  height: 34,
  border: "1px solid var(--yh-border)",
  borderRadius: 9,
  padding: "0 10px",
  background: "#fff",
  fontFamily: "var(--yh-font)",
  fontSize: "calc(12px * var(--yh-scale))",
  fontWeight: 500,
  color: "var(--yh-ink)",
  outline: "none",
  cursor: "pointer",
};

export default function BookingsDirectoryPage() {
  const {
    bookings: allBookings,
    filteredBookings: bookings,
    allowedBranches,
    selectedBranches,
    setSelectedBranches,
    setActiveIdx,
  } = useV2Store();
  const [q, setQ] = useState("");
  const [divFilter, setDivFilter] = useState<"ALL" | "RedWing" | "BigWing">("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [payFilter, setPayFilter] = useState<"ALL" | "Cash" | "Finance">("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const router = useRouter();

  const hasExtraFilter =
    Boolean(q.trim()) ||
    selectedBranches.length > 0 ||
    divFilter !== "ALL" ||
    stageFilter !== "ALL" ||
    payFilter !== "ALL" ||
    typeFilter !== "ALL";

  const filtered = bookings
    .filter((b) => {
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
      if (!matchQ) return false;
      if (divFilter !== "ALL" && bookingDivision(b) !== divFilter) return false;
      if (stageFilter !== "ALL" && bookingStageKey(b) !== stageFilter) return false;
      if (payFilter !== "ALL") {
        const cash = isCashBooking(b.financier || b.mode);
        if (payFilter === "Cash" && !cash) return false;
        if (payFilter === "Finance" && cash) return false;
      }
      if (typeFilter !== "ALL" && (b.bookingType || "Normal") !== typeFilter) return false;
      return true;
    })
    .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

  return (
    <V2PageShell title="All Bookings">
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 12,
          padding: "10px 12px",
          background: "#fff",
          border: "1px solid var(--yh-border)",
          borderRadius: 12,
        }}
      >
        <input
          type="text"
          autoComplete="off"
          data-lpignore="true"
          style={{
            height: 34,
            minWidth: 210,
            maxWidth: 280,
            flex: 1,
            border: "1px solid var(--yh-border)",
            borderRadius: 9,
            padding: "0 11px",
            background: "#f8fafc",
            fontFamily: "var(--yh-font)",
            fontSize: "calc(12px * var(--yh-scale))",
            color: "var(--yh-ink)",
            outline: "none",
          }}
          placeholder="Search name, phone, booking #, chassis…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <select
          style={selStyle}
          value={selectedBranches.length === 1 ? selectedBranches[0] : selectedBranches.length > 1 ? "__MULTI__" : "ALL"}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "ALL") setSelectedBranches([]);
            else if (v !== "__MULTI__") setSelectedBranches([v]);
          }}
          aria-label="Filter by Location"
        >
          <option value="ALL">All Locations</option>
          {selectedBranches.length > 1 && (
            <option value="__MULTI__">{selectedBranches.length} Locations Selected</option>
          )}
          {allowedBranches.map((loc) => (
            <option key={loc} value={loc}>{loc}</option>
          ))}
        </select>

        <select
          style={selStyle}
          value={divFilter}
          onChange={(e) => setDivFilter(e.target.value as "ALL" | "RedWing" | "BigWing")}
          aria-label="Filter by Division"
        >
          <option value="ALL">RedWing + BigWing</option>
          <option value="RedWing">RedWing</option>
          <option value="BigWing">BigWing</option>
        </select>

        <select
          style={selStyle}
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          aria-label="Filter by Stage"
        >
          <option value="ALL">All Stages</option>
          <option value="sales">Sales Exec</option>
          <option value="smgm">SM / GM Approval</option>
          <option value="acc">Accounts Gate</option>
          <option value="rto">RTO / Parivahan</option>
          <option value="pdi">PDI Team</option>
          <option value="hsrp">HSRP</option>
          <option value="delivered">Delivered</option>
        </select>

        <select
          style={selStyle}
          value={payFilter}
          onChange={(e) => setPayFilter(e.target.value as "ALL" | "Cash" | "Finance")}
          aria-label="Filter by Payment Mode"
        >
          <option value="ALL">Cash + Finance</option>
          <option value="Cash">Cash Only</option>
          <option value="Finance">Finance Only</option>
        </select>

        <select
          style={selStyle}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by Purchase Type"
        >
          <option value="ALL">All Types</option>
          <option value="Normal">Normal</option>
          <option value="CSD">CSD</option>
          <option value="Corporate">Corporate</option>
          <option value="BH">BH Series</option>
        </select>

        {hasExtraFilter && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setSelectedBranches([]);
              setDivFilter("ALL");
              setStageFilter("ALL");
              setPayFilter("ALL");
              setTypeFilter("ALL");
            }}
            style={{
              height: 30,
              padding: "0 10px",
              borderRadius: 99,
              border: "1px solid #f3a6b4",
              background: "#fff1f3",
              color: "#c80025",
              fontSize: "calc(11.5px * var(--yh-scale))",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        )}

        <span style={{ marginLeft: "auto", fontSize: "calc(12px * var(--yh-scale))", color: "var(--yh-muted)", whiteSpace: "nowrap" }}>
          Showing <strong>{filtered.length}</strong> of {allBookings.length}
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
          <span style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "var(--yh-muted)" }}>Click any row to open Cockpit</span>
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
                const idx = allBookings.findIndex((x) => x.bookingNo === b.bookingNo);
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
