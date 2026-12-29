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
  const { bookings, setActiveIdx } = useV2Store();
  const router = useRouter();

  const totalDue = bookings.reduce(
    (s, b) => s + b.pricing.reduce((ps, p) => (p.key === "disc" ? ps - p.val : ps + p.val), 0),
    0
  );
  const totalPaid = bookings.reduce((s, b) => s + b.receipts.reduce((rs, r) => rs + r.amount, 0), 0);
  const accountsPending = bookings.filter((b) => !b.approvals.accountsOk).length;
  const vahanReady = bookings.filter((b) => b.approvals.accountsOk && b.docs.filter((d) => d.uploaded).length >= 8).length;
  const pctCollected = totalDue > 0 ? Math.min(100, Math.round((totalPaid / totalDue) * 100)) : 0;

  function openInCockpit(idx: number) {
    const picked = bookings[idx];
    setActiveIdx(idx);
    if (picked) {
      try {
        window.sessionStorage.setItem("yh_cockpit_open_booking", picked.bookingNo);
      } catch {
        // ignore
      }
      router.push(`/?booking=${encodeURIComponent(picked.bookingNo)}`);
      return;
    }
    router.push("/");
  }

  const recentSorted = bookings
    .map((b, idx) => ({ b, idx }))
    .sort((a, b) => (Number(b.b.id) || 0) - (Number(a.b.id) || 0));

  return (
    <V2PageShell title="Dealership Home">
      <div
        className="v2-grid-4"
        style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12, marginBottom: 14 }}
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
          <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.88, textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Active Bookings
          </div>
          <div className="tabular" style={{ fontSize: "calc(28px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.1 }}>
            {bookings.length}
          </div>
          <div style={{ fontSize: 11.5, opacity: 0.82, marginTop: 4 }}>Across all branches</div>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid var(--yh-border)",
            borderRadius: 14,
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Pending Accounts Gate
          </div>
          <div className="tabular" style={{ fontSize: "calc(28px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.1, color: "var(--yh-warn)" }}>
            {accountsPending}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--yh-muted)", marginTop: 4 }}>Mandatory before Tax / Vahan</div>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid var(--yh-border)",
            borderRadius: 14,
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Vahan Ready
          </div>
          <div className="tabular" style={{ fontSize: "calc(28px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.1, color: "var(--yh-ok)" }}>
            {vahanReady}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--yh-muted)", marginTop: 4 }}>Accounts OK + 8+ docs</div>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid var(--yh-border)",
            borderRadius: 14,
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--yh-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Total Collected
          </div>
          <div className="tabular" style={{ fontSize: "calc(24px * var(--yh-scale))", fontWeight: 700, marginTop: 4, lineHeight: 1.2, color: "var(--yh-ink)" }}>
            {fmtINR(totalPaid)}
          </div>
          <div style={{ marginTop: 6, height: 5, borderRadius: 99, background: "#f1f5f9", overflow: "hidden" }}>
            <div style={{ width: `${pctCollected}%`, height: "100%", background: "#166534", borderRadius: 99 }} />
          </div>
          <div style={{ fontSize: 11, color: "var(--yh-muted)", marginTop: 4 }}>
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
          <Link href="/bookings" style={{ fontSize: 12, fontWeight: 600, color: "var(--yh-brand)", textDecoration: "none" }}>
            View All Bookings →
          </Link>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="modal-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Booking No.</th>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Customer</th>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Model &amp; Chassis</th>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)", textAlign: "center" }}>AGEING</th>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Docs</th>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)" }}>Accounts Gate</th>
                <th style={{ padding: "8px 12px", fontSize: 10.5, letterSpacing: "0.04em", color: "var(--yh-muted)", textAlign: "right" }}>Collected</th>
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
                                  fontSize: 11,
                                  fontWeight: 600,
                                  background: "#fef3c7",
                                  color: "#92400e",
                                  border: "1px solid #fcd34d",
                                }
                              : { fontSize: 12, color: "var(--yh-ink-2)", fontWeight: 500 }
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
                          fontSize: 11,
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
