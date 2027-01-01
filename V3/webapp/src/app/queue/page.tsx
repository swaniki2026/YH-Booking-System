"use client";

import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";
import { evaluateSmartKycAndRto } from "@/lib/model-master";
import { navigateToBooking, tableCardStyle, tableCellStyle, tableHeadCellStyle } from "@/lib/ui-helpers";
import type { BookingRecord } from "@/lib/types";

type TeamStage = "sales" | "smgm" | "acc" | "rto" | "pdi" | "hsrp";

interface StageMeta {
  id: TeamStage;
  team: string;
  title: string;
  bg: string;
  fg: string;
  bar: string;
}

const STAGES: StageMeta[] = [
  { id: "sales", team: "Sales Exec", title: "Details & KYC Docs", bg: "#eff6ff", fg: "#1d4ed8", bar: "#2563eb" },
  { id: "smgm", team: "SM / GM", title: "Sales Approval", bg: "#fef3c7", fg: "#92400e", bar: "#d97706" },
  { id: "acc", team: "Accounts", title: "Accounts OK", bg: "#fee2e2", fg: "#b91c1c", bar: "#dc2626" },
  { id: "rto", team: "RTO / BO", title: "Parivahan Submitted", bg: "#f3e8ff", fg: "#7e22ce", bar: "#7c3aed" },
  { id: "pdi", team: "PDI Team", title: "EW / RSA / Acc Bill", bg: "#ecfeff", fg: "#0e7490", bar: "#0891b2" },
  { id: "hsrp", team: "HSRP", title: "Tax, Disha & Plate", bg: "#dcfce7", fg: "#166534", bar: "#16a34a" },
];

function classifyBooking(b: BookingRecord): { stage: TeamStage; waitingFor: string } {
  if (b.approvals.sentBackReason) {
    return {
      stage: "sales",
      waitingFor: `↩ ${b.approvals.sentBackBy || "Sent back"}: ${b.approvals.sentBackReason}`,
    };
  }
  const kycEval = evaluateSmartKycAndRto(b);
  const docsReady =
    kycEval.requiredCount === 0 ||
    kycEval.readyCount >= kycEval.requiredCount ||
    Boolean(b.approvals.docsMergedOverrideBy);

  if (b.receipts.length === 0 || !docsReady) {
    if (b.receipts.length === 0) return { stage: "sales", waitingFor: "Receipt 1 pending" };
    return {
      stage: "sales",
      waitingFor: `${kycEval.requiredCount - kycEval.readyCount} required doc(s) missing`,
    };
  }
  if (!b.approvals.passingOk) {
    return { stage: "smgm", waitingFor: "OK for Passing - SM/GM" };
  }
  if (!b.approvals.accountsOk) {
    return { stage: "acc", waitingFor: "Accounts OK Approval" };
  }
  if (!b.approvals.parivahanSubmittedAt) {
    return { stage: "rto", waitingFor: "Parivahan Submitted ✓" };
  }
  if (!b.approvals.pdiCompletedAt) {
    return { stage: "pdi", waitingFor: "PDI Complete ✓ / Proofs" };
  }
  const hasDoc = (k: string) => Boolean(b.docs.find((d) => d.key === k)?.uploaded);
  if (!b.approvals.taxPaid) return { stage: "hsrp", waitingFor: "Tax Payment" };
  if (!hasDoc("tax")) return { stage: "hsrp", waitingFor: "Tax Receipt upload" };
  if (!b.hsrpPlateNumber?.trim()) return { stage: "hsrp", waitingFor: "Registration Number" };
  if (!hasDoc("disha_pic")) return { stage: "hsrp", waitingFor: "Disha Portal Pic" };
  if (!hasDoc("hsrp")) return { stage: "hsrp", waitingFor: "Physical HSRP Plate Pic" };
  return { stage: "hsrp", waitingFor: "Mark Delivered ✓" };
}

function calcStageAgeDays(b: BookingRecord, fallbackAge: number): number {
  const ts =
    b.approvals.stageEnteredAt ||
    b.approvals.sentBackAt ||
    b.approvals.pdiCompletedAt ||
    b.approvals.parivahanSubmittedAt ||
    b.approvals.deliveredAt;
  if (!ts) return fallbackAge;
  const ms = Date.now() - new Date(ts).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 0;
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

export default function WorkQueuePage() {
  const {
    bookings: allBookings,
    filteredBookings: bookings,
    allowedBranches,
    selectedBranches,
    setSelectedBranches,
    setActiveIdx,
  } = useV2Store();
  const [filter, setFilter] = useState<"all" | TeamStage>("all");
  const [query, setQuery] = useState("");
  const router = useRouter();

  const openItems = useMemo(() => {
    return bookings
      .map((b) => {
        const idx = allBookings.findIndex((ab) => ab.bookingNo === b.bookingNo);
        const age = Math.max(0, Number(b.ageingDays) || 0);
        const stageAge = calcStageAgeDays(b, age);
        return { b, idx: idx >= 0 ? idx : 0, ...classifyBooking(b), age, stageAge };
      })
      .filter((x) => !x.b.approvals.deliveredAt)
      .sort((a, b) => b.stageAge - a.stageAge || b.age - a.age);
  }, [bookings, allBookings]);

  const counts = useMemo(() => {
    const map: Record<TeamStage, { count: number; maxAge: number }> = {
      sales: { count: 0, maxAge: 0 },
      smgm: { count: 0, maxAge: 0 },
      acc: { count: 0, maxAge: 0 },
      rto: { count: 0, maxAge: 0 },
      pdi: { count: 0, maxAge: 0 },
      hsrp: { count: 0, maxAge: 0 },
    };
    for (const item of openItems) {
      map[item.stage].count += 1;
      if (item.age > map[item.stage].maxAge) map[item.stage].maxAge = item.age;
    }
    return map;
  }, [openItems]);

  const visibleList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return openItems.filter((x) => {
      if (filter !== "all" && x.stage !== filter) return false;
      if (q) {
        const hay = `${x.b.bookingNo} ${x.b.name} ${x.b.lastName} ${x.b.model} ${x.waitingFor} ${x.b.branch}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [openItems, filter, query]);

  return (
    <V2PageShell title="Work Queue">
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {/* V2-Inspired Stage & Team Snapshot Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
            gap: 10,
          }}
        >
          {STAGES.map((s) => {
            const st = counts[s.id];
            const pct = openItems.length > 0 ? Math.round((st.count / openItems.length) * 100) : 0;
            const active = filter === s.id;
            const hot = st.maxAge >= 5 && st.count > 0;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setFilter(active ? "all" : s.id)}
                style={{
                  background: active ? "#fff5f6" : "#ffffff",
                  border: `1.5px solid ${active ? "#c80025" : "#e2e8f0"}`,
                  borderRadius: 13,
                  padding: "11px 13px",
                  cursor: "pointer",
                  textAlign: "left",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  boxShadow: active
                    ? "0 8px 22px -10px rgba(200,0,37,0.28)"
                    : "0 4px 14px -8px rgba(15,23,42,0.08)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <span
                    style={{
                      fontSize: "calc(10px * var(--yh-scale))",
                      fontWeight: 800,
                      padding: "2px 7px",
                      borderRadius: 99,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      background: s.bg,
                      color: s.fg,
                    }}
                  >
                    {s.team}
                  </span>
                  <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: hot ? 800 : 600, color: hot ? "#dc2626" : "#64748b" }}>
                    {st.count > 0 ? `Max ${st.maxAge}d` : "Clear"}
                  </span>
                </div>
                <strong style={{ fontSize: "calc(28px * var(--yh-scale))", lineHeight: 1, color: active ? "#c80025" : "#0f172a" }}>
                  {st.count}
                </strong>
                <span style={{ fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, color: "#334155", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {s.title}
                </span>
                <div style={{ height: 5, borderRadius: 99, background: "#f1f5f9", overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", borderRadius: 99, background: s.bar }} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Single-row filtered Work Queue Table */}
        <div style={tableCardStyle}>
          <div
            style={{
              padding: "10px 14px",
              borderBottom: "1px solid var(--yh-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>
                {filter === "all"
                  ? `All Open Bookings (${visibleList.length})`
                  : `${STAGES.find((s) => s.id === filter)?.team} Queue (${visibleList.length})`}
              </strong>
              {filter !== "all" && (
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  style={{
                    height: 24,
                    padding: "0 10px",
                    borderRadius: 99,
                    border: "1px solid #cbd5e1",
                    background: "#0f172a",
                    color: "#fff",
                    fontSize: "calc(11px * var(--yh-scale))",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Show All ({openItems.length})
                </button>
              )}
              {allowedBranches.length > 1 && (
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    paddingLeft: 8,
                    borderLeft: "1px solid #e2e8f0",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedBranches([])}
                    style={{
                      height: 24,
                      padding: "0 9px",
                      borderRadius: 99,
                      border: `1px solid ${selectedBranches.length === 0 ? "#c80025" : "#cbd5e1"}`,
                      background: selectedBranches.length === 0 ? "#fff1f3" : "#ffffff",
                      color: selectedBranches.length === 0 ? "#c80025" : "#475569",
                      fontSize: "calc(11px * var(--yh-scale))",
                      fontWeight: selectedBranches.length === 0 ? 600 : 500,
                      cursor: "pointer",
                    }}
                  >
                    All Locations
                  </button>
                  {allowedBranches.map((loc) => {
                    const active = selectedBranches.includes(loc);
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setSelectedBranches(selectedBranches.filter((b) => b !== loc));
                          } else {
                            setSelectedBranches([...selectedBranches, loc]);
                          }
                        }}
                        style={{
                          height: 24,
                          padding: "0 9px",
                          borderRadius: 99,
                          border: `1px solid ${active ? "#c80025" : "#cbd5e1"}`,
                          background: active ? "#fff1f3" : "#ffffff",
                          color: active ? "#c80025" : "#475569",
                          fontSize: "calc(11px * var(--yh-scale))",
                          fontWeight: active ? 600 : 500,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {loc}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer, booking #, or model..."
              style={{
                height: 30,
                width: 260,
                border: "1.5px solid #cbd5e1",
                borderRadius: 8,
                padding: "0 10px",
                fontSize: "calc(12.5px * var(--yh-scale))",
              }}
            />
          </div>

          {visibleList.length === 0 ? (
            <div style={{ padding: 28, textAlign: "center", color: "var(--yh-muted)", fontWeight: 500 }}>
              No pending bookings in this stage.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="v2-table" style={{ width: "100%", borderCollapse: "collapse", whiteSpace: "nowrap" }}>
                <thead>
                  <tr>
                    <th style={tableHeadCellStyle}>Booking #</th>
                    <th style={tableHeadCellStyle}>Customer</th>
                    <th style={tableHeadCellStyle}>Location</th>
                    <th style={tableHeadCellStyle}>Model</th>
                    <th style={tableHeadCellStyle}>Stuck With</th>
                    <th style={tableHeadCellStyle}>Waiting For</th>
                    <th style={{ ...tableHeadCellStyle, textAlign: "center" }}>Ageing</th>
                    <th style={{ ...tableHeadCellStyle, textAlign: "center" }}>Stage Ageing</th>
                    <th style={{ ...tableHeadCellStyle, textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleList.map(({ b, idx, stage, waitingFor, age, stageAge }) => {
                    const meta = STAGES.find((s) => s.id === stage)!;
                    const hot = age >= 5;
                    const stageHot = stageAge >= 3;
                    return (
                      <tr
                        key={b.bookingNo}
                        style={{ cursor: "pointer" }}
                        onClick={() => navigateToBooking(b.bookingNo, idx, setActiveIdx, router.push)}
                      >
                        <td style={{ ...tableCellStyle, fontWeight: 700 }}>{b.bookingNo}</td>
                        <td style={{ ...tableCellStyle, fontWeight: 600 }}>
                          {`${b.name} ${b.lastName || ""}`.trim()}
                        </td>
                        <td style={tableCellStyle}>
                          <span
                            style={{
                              fontSize: "calc(10.5px * var(--yh-scale))",
                              fontWeight: 500,
                              padding: "2px 8px",
                              borderRadius: 99,
                              background: (b.branch || "").toLowerCase().includes("bw") || (b.branch || "").toLowerCase().includes("big")
                                ? "#eff6ff"
                                : "#f1f5f9",
                              color: (b.branch || "").toLowerCase().includes("bw") || (b.branch || "").toLowerCase().includes("big")
                                ? "#1d4ed8"
                                : "#334155",
                              border: `1px solid ${
                                (b.branch || "").toLowerCase().includes("bw") || (b.branch || "").toLowerCase().includes("big")
                                  ? "#bfdbfe"
                                  : "#cbd5e1"
                              }`,
                            }}
                          >
                            {b.branch || "—"}
                          </span>
                        </td>
                        <td style={tableCellStyle}>{b.model}</td>
                        <td style={tableCellStyle}>
                          <span
                            style={{
                              fontSize: "calc(10.5px * var(--yh-scale))",
                              fontWeight: 800,
                              padding: "2px 8px",
                              borderRadius: 99,
                              background: meta.bg,
                              color: meta.fg,
                            }}
                          >
                            {meta.team}
                          </span>
                        </td>
                        <td style={tableCellStyle}>{waitingFor}</td>
                        <td
                          style={{
                            ...tableCellStyle,
                            textAlign: "center",
                            fontWeight: 700,
                            color: hot ? "#dc2626" : "#475569",
                          }}
                        >
                          {age}d
                        </td>
                        <td
                          style={{
                            ...tableCellStyle,
                            textAlign: "center",
                            fontWeight: 700,
                            color: stageHot ? "#d97706" : "#334155",
                          }}
                        >
                          {stageAge}d
                        </td>
                        <td style={{ ...tableCellStyle, textAlign: "right" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              height: 24,
                              padding: "0 10px",
                              borderRadius: 7,
                              border: "1px solid #cbd5e1",
                              fontSize: "calc(11.5px * var(--yh-scale))",
                              fontWeight: 700,
                              color: "#0f172a",
                              background: "#fff",
                            }}
                          >
                            Open →
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </V2PageShell>
  );
}
