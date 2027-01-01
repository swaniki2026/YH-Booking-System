"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

function simpleColor(raw?: string): string {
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

function calcAgeDays(dateStr?: string): number | null {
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

export default function HomeDashboardPage() {
  const {
    bookings: allBookings,
    filteredBookings: bookings,
    branches,
    allowedBranches,
    selectedBranches,
    setSelectedBranches,
    setActiveIdx,
  } = useV2Store();
  const router = useRouter();

  const branchSegMap = new Map<string, string>();
  Object.values(branches).forEach((br) => {
    if (br?.name) branchSegMap.set(br.name.trim().toLowerCase(), br.segment || "RedWing");
  });

  function toggleCardLoc(loc: string) {
    if (allowedBranches.length <= 1) return;
    if (selectedBranches.includes(loc)) {
      setSelectedBranches(selectedBranches.filter((b) => b !== loc));
    } else if (selectedBranches.length === 0) {
      setSelectedBranches([loc]);
    } else {
      setSelectedBranches([...selectedBranches, loc]);
    }
  }

  const totalDue = bookings.reduce(
    (s, b) => s + b.pricing.reduce((ps, p) => (p.key === "disc" ? ps - p.val : ps + p.val), 0),
    0
  );
  const totalPaid = bookings.reduce((s, b) => s + b.receipts.reduce((rs, r) => rs + r.amount, 0), 0);
  const accountsPending = bookings.filter((b) => !b.approvals.accountsOk).length;
  const vahanReady = bookings.filter((b) => b.approvals.accountsOk && b.docs.filter((d) => d.uploaded).length >= 8).length;
  const pctCollected = totalDue > 0 ? Math.min(100, Math.round((totalPaid / totalDue) * 100)) : 0;

  function openInCockpit(idx: number) {
    const picked = allBookings[idx];
    setActiveIdx(idx);
    if (picked) {
      try {
        window.sessionStorage.setItem("yh_cockpit_open_booking", picked.bookingNo);
      } catch {
        // ignore
      }
      router.push(`/cockpit?booking=${encodeURIComponent(picked.bookingNo)}`);
      return;
    }
    router.push("/cockpit");
  }

  const recentSorted = bookings
    .map((b) => ({ b, idx: allBookings.findIndex((ab) => ab.bookingNo === b.bookingNo) }))
    .sort((a, b) => (Number(b.b.id) || 0) - (Number(a.b.id) || 0));

  return (
    <V2PageShell title="Dealership Home">
      {/* Compact Option 1: Studio Metric Tiles for EVERY branch */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
          gap: 9,
          marginBottom: 12,
        }}
      >
        {allowedBranches.map((loc) => {
          const rows = allBookings.filter(
            (b) => String(b.branch || "").trim().toLowerCase() === loc.toLowerCase()
          );
          const del = rows.filter((b) => Boolean(b.approvals.hsrpRecdDate)).length;
          const open = rows.length - del;
          const ages = rows.map((b) => calcAgeDays(b.bookingDate)).filter((a): a is number => a !== null);
          const avg = ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : 0;
          const pct = rows.length ? Math.round((del / rows.length) * 100) : 0;
          const isBw = (branchSegMap.get(loc.toLowerCase()) || loc).toLowerCase().includes("big");
          const isSel = selectedBranches.includes(loc);
          return (
            <button
              key={loc}
              type="button"
              onClick={() => toggleCardLoc(loc)}
              title={`Click to filter by ${loc}`}
              style={{
                textAlign: "left",
                background: "#ffffff",
                border: `1px solid ${isSel ? (isBw ? "#1d4ed8" : "#c80025") : "#e2e8f0"}`,
                borderLeft: `3px solid ${isBw ? "#1d4ed8" : "#c80025"}`,
                borderRadius: 11,
                padding: "8px 11px 7px 11px",
                cursor: allowedBranches.length > 1 ? "pointer" : "default",
                boxShadow: isSel
                  ? `0 0 0 2px ${isBw ? "rgba(29,78,216,0.12)" : "rgba(200,0,37,0.12)"}`
                  : "0 1px 4px rgba(15,23,42,0.03)",
                fontFamily: "var(--yh-font)",
                display: "grid",
                gap: 5,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: "calc(12px * var(--yh-scale))", fontWeight: 600, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {loc}
                </span>
                <span
                  style={{
                    fontSize: "calc(9px * var(--yh-scale))",
                    fontWeight: 600,
                    padding: "1px 6px",
                    borderRadius: 99,
                    textTransform: "uppercase",
                    background: isBw ? "#f0f6ff" : "#fff4f5",
                    color: isBw ? "#1d4ed8" : "#c80025",
                    border: `1px solid ${isBw ? "#c7ddfb" : "#f7c7cf"}`,
                    flexShrink: 0,
                  }}
                >
                  {isBw ? "BigWing" : "RedWing"}
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  borderTop: "1px solid #f1f5f9",
                  borderBottom: "1px solid #f1f5f9",
                  padding: "4px 0",
                }}
              >
                <div style={{ borderRight: "1px solid #f1f5f9", paddingRight: 5 }}>
                  <div style={{ fontSize: "calc(9px * var(--yh-scale))", color: "#64748b", textTransform: "uppercase", fontWeight: 500 }}>Total</div>
                  <div className="tabular" style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 600, color: "#0f172a", lineHeight: 1.15 }}>{rows.length}</div>
                </div>
                <div style={{ borderRight: "1px solid #f1f5f9", padding: "0 6px" }}>
                  <div style={{ fontSize: "calc(9px * var(--yh-scale))", color: "#64748b", textTransform: "uppercase", fontWeight: 500 }}>Open</div>
                  <div className="tabular" style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 600, color: "#b45309", lineHeight: 1.15 }}>{open}</div>
                </div>
                <div style={{ paddingLeft: 6 }}>
                  <div style={{ fontSize: "calc(9px * var(--yh-scale))", color: "#64748b", textTransform: "uppercase", fontWeight: 500 }}>Done</div>
                  <div className="tabular" style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 600, color: "#15803d", lineHeight: 1.15 }}>{del}</div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ flex: 1, height: 4, borderRadius: 99, background: "#fef3c7", overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: "#16a34a", borderRadius: 99 }} />
                </div>
                <span className="tabular" style={{ fontSize: "calc(10px * var(--yh-scale))", fontWeight: 500, color: "#475569", whiteSpace: "nowrap" }}>
                  {avg}d avg
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div
        className="v2-grid-4"
        style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginBottom: 12 }}
      >
        <div
          style={{
            background: "var(--yh-brand)",
            border: "1px solid var(--yh-brand)",
            borderRadius: 14,
            padding: "14px 16px",
            color: "#fff",
          }}
        >
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, opacity: 0.88, textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Active Bookings
          </div>
          <div className="tabular" style={{ fontSize: "calc(28px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.1 }}>
            {bookings.length}
          </div>
          <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", opacity: 0.82, marginTop: 4 }}>Across all branches</div>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid var(--yh-border)",
            borderRadius: 14,
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Pending Accounts Gate
          </div>
          <div className="tabular" style={{ fontSize: "calc(28px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.1, color: "var(--yh-warn)" }}>
            {accountsPending}
          </div>
          <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "var(--yh-muted)", marginTop: 4 }}>Mandatory before Tax / Vahan</div>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid var(--yh-border)",
            borderRadius: 14,
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Vahan Ready
          </div>
          <div className="tabular" style={{ fontSize: "calc(28px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.1, color: "var(--yh-ok)" }}>
            {vahanReady}
          </div>
          <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "var(--yh-muted)", marginTop: 4 }}>Accounts OK + 8+ docs</div>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid var(--yh-border)",
            borderRadius: 14,
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Total Collected
          </div>
          <div className="tabular" style={{ fontSize: "calc(24px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.2, color: "var(--yh-ink)" }}>
            {fmtINR(totalPaid)}
          </div>
          <div style={{ marginTop: 6, height: 5, borderRadius: 99, background: "#f1f5f9", overflow: "hidden" }}>
            <div style={{ width: `${pctCollected}%`, height: "100%", background: "#166534", borderRadius: 99 }} />
          </div>
          <div style={{ fontSize: "calc(11px * var(--yh-scale))", color: "var(--yh-muted)", marginTop: 4 }}>
            {pctCollected}% of {fmtINR(totalDue)} On-Road
          </div>
        </div>
      </div>

      <div
        style={{
          background: "#fff",
          border: "1px solid var(--yh-border)",
          borderRadius: 14,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid var(--yh-border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ fontSize: "calc(14px * var(--yh-scale))", fontWeight: 600, margin: 0, color: "var(--yh-ink)" }}>
            Recent Bookings
          </h2>
          <Link href="/bookings" style={{ fontSize: "calc(12px * var(--yh-scale))", fontWeight: 600, color: "var(--yh-brand)", textDecoration: "none" }}>
            View All Bookings →
          </Link>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="modal-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Booking No.</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Customer</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Location</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Model &amp; Chassis</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)", textAlign: "center" }}>AGEING</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Docs</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Accounts Gate</th>
                <th style={{ padding: "8px 12px", fontSize: "calc(10.5px * var(--yh-scale))", letterSpacing: "0.04em", color: "var(--yh-muted)", textAlign: "right" }}>Collected</th>
              </tr>
            </thead>
            <tbody>
              {recentSorted.map(({ b, idx }) => {
                const paid = b.receipts.reduce((s, r) => s + r.amount, 0);
                const uploaded = b.docs.filter((d) => d.uploaded).length;
                const ch4 = (b.chassisNo || "").slice(-4);
                const age = calcAgeDays(b.bookingDate);
                const ageWarn = age !== null && age >= 7;
                return (
                  <tr
                    key={b.bookingNo}
                    onClick={() => openInCockpit(idx)}
                    style={{ cursor: "pointer", transition: "background 0.12s" }}
                    title="Click anywhere on this row to open in Cockpit"
                  >
                    <td className="tabular" style={{ padding: "8px 12px", fontSize: "calc(12px * var(--yh-scale))" }}>
                      <strong>{b.bookingNo}</strong>
                    </td>
                    <td style={{ padding: "8px 12px", fontSize: "calc(12px * var(--yh-scale))" }}>
                      <strong style={{ fontWeight: 600 }}>{b.name} {b.middleName} {b.lastName}</strong>{" "}
                      <span style={{ color: "var(--yh-muted)" }}>· {b.phone}</span>
                    </td>
                    <td style={{ padding: "8px 12px" }}>
                      <span
                        style={{
                          fontSize: "calc(10.5px * var(--yh-scale))",
                          fontWeight: 500,
                          padding: "2px 8px",
                          borderRadius: 99,
                          background: (b.branch || "").toLowerCase().includes("bw") ? "#eff6ff" : "#f1f5f9",
                          color: (b.branch || "").toLowerCase().includes("bw") ? "#1d4ed8" : "#334155",
                          border: `1px solid ${(b.branch || "").toLowerCase().includes("bw") ? "#bfdbfe" : "#cbd5e1"}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {b.branch || "—"}
                      </span>
                    </td>
                    <td style={{ padding: "8px 12px", fontSize: "calc(12px * var(--yh-scale))" }}>
                      {b.model} · <span style={{ color: "var(--yh-muted)" }}>{simpleColor(b.color)} · #{ch4 || "—"}</span>
                    </td>
                    <td className="tabular" style={{ padding: "8px 12px", textAlign: "center" }}>
                      {age === null ? (
                        <span style={{ color: "var(--yh-muted)" }}>—</span>
                      ) : (
                        <span
                          style={
                            ageWarn
                              ? {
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
                                }
                              : { fontSize: "calc(12px * var(--yh-scale))", color: "var(--yh-ink-2)", fontWeight: 500 }
                          }
                        >
                          {age}d
                        </span>
                      )}
                    </td>
                    <td className="tabular" style={{ padding: "8px 12px", fontSize: "calc(12px * var(--yh-scale))" }}>
                      {uploaded} / {b.docs.length}
                    </td>
                    <td style={{ padding: "8px 12px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          padding: "3px 9px",
                          borderRadius: 99,
                          fontSize: "calc(11px * var(--yh-scale))",
                          fontWeight: 600,
                          background: b.approvals.accountsOk ? "#dcfce7" : "#fffbeb",
                          color: b.approvals.accountsOk ? "#166534" : "#b45309",
                          border: `1px solid ${b.approvals.accountsOk ? "#86efac" : "#fde68a"}`,
                        }}
                      >
                        {b.approvals.accountsOk ? "Approved" : "Pending Accounts"}
                      </span>
                    </td>
                    <td className="tabular" style={{ padding: "8px 12px", fontSize: "calc(12px * var(--yh-scale))", textAlign: "right", fontWeight: 600 }}>
                      {fmtINR(paid)}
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
