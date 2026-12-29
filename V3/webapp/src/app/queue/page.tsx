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

type QueueTab = "accounts" | "docs" | "vahan" | "hsrp";

export default function WorkQueuePage() {
  const { bookings, setActiveIdx } = useV2Store();
  const [tab, setTab] = useState<QueueTab>("accounts");
  const router = useRouter();

  const buckets: Record<QueueTab, typeof bookings> = {
    accounts: bookings.filter((b) => !b.approvals.accountsOk),
    docs: bookings.filter((b) => b.docs.some((d) => !d.uploaded || d.lowQuality)),
    vahan: bookings.filter((b) => b.approvals.accountsOk && !b.approvals.taxPaid),
    hsrp: bookings.filter((b) => b.approvals.accountsOk && !b.approvals.hsrpRecdDate),
  };

  const activeList = buckets[tab];

  const tabs: { key: QueueTab; label: string; count: number }[] = [
    { key: "accounts", label: "Accounts Gate Pending", count: buckets.accounts.length },
    { key: "docs", label: "Missing / Blurry Docs", count: buckets.docs.length },
    { key: "vahan", label: "Tax & Vahan Ready", count: buckets.vahan.length },
    { key: "hsrp", label: "HSRP Pending", count: buckets.hsrp.length },
  ];

  return (
    <V2PageShell title="Work Queue">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              style={{
                height: 36,
                padding: "0 14px",
                borderRadius: 99,
                border: `1px solid ${active ? "var(--yh-brand)" : "var(--yh-border)"}`,
                background: active ? "var(--yh-brand)" : "#fff",
                color: active ? "#fff" : "var(--yh-ink-2)",
                fontFamily: "var(--yh-font)",
                fontSize: "calc(12.5px * var(--yh-scale))",
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
              }}
            >
              {t.label}
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: 600,
                  background: active ? "rgba(255,255,255,0.22)" : "var(--yh-canvas)",
                  color: active ? "#fff" : "var(--yh-ink-2)",
                }}
              >
                {t.count}
              </span>
            </button>
          );
        })}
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
          <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>
            {tabs.find((t) => t.key === tab)?.label}
          </strong>
          <span style={{ fontSize: 11.5, color: "var(--yh-muted)" }}>Click any row to open Cockpit</span>
        </div>

        {activeList.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--yh-muted)", fontWeight: 500 }}>
            No bookings pending in this queue.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="v2-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={tableHeadCellStyle}>Booking No.</th>
                  <th style={tableHeadCellStyle}>Customer</th>
                  <th style={tableHeadCellStyle}>Model &amp; Chassis</th>
                  <th style={tableHeadCellStyle}>Branch</th>
                  <th style={{ ...tableHeadCellStyle, textAlign: "center" }}>AGEING</th>
                  <th style={tableHeadCellStyle}>Blocker / Status</th>
                  <th style={{ ...tableHeadCellStyle, textAlign: "right" }}>Collected</th>
                </tr>
              </thead>
              <tbody>
                {activeList.map((b) => {
                  const idx = bookings.findIndex((x) => x.bookingNo === b.bookingNo);
                  const missingCount = b.docs.filter((d) => !d.uploaded).length;
                  const paid = b.receipts.reduce((s, r) => s + r.amount, 0);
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
                          {b.name} {b.lastName}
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
                        {tab === "accounts" && <StatusPill tone="warn">Pending Accounts OK</StatusPill>}
                        {tab === "docs" && <StatusPill tone="bad">{missingCount} docs pending</StatusPill>}
                        {tab === "vahan" && <StatusPill tone="ok">Ready for Tax / Vahan</StatusPill>}
                        {tab === "hsrp" && (
                          <StatusPill tone={b.approvals.hsrpOrdered ? "ok" : "warn"}>
                            {b.approvals.hsrpOrdered ? "HSRP Ordered" : "HSRP Pending"}
                          </StatusPill>
                        )}
                      </td>
                      <td className="tabular" style={{ ...tableCellStyle, textAlign: "right", fontWeight: 600 }}>
                        {fmtINR(paid)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </V2PageShell>
  );
}
