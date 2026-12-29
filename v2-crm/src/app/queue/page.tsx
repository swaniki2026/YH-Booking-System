"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";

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

  return (
    <V2PageShell
      title="Work Queue"
      subtitle="Role-focused action queues across Accounts Hard Gate, Pending/Blurry Docs, Tax/Vahan, and HSRP."
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          { key: "accounts" as const, label: `Accounts Gate Pending (${buckets.accounts.length})` },
          { key: "docs" as const, label: `Missing / Blurry Docs (${buckets.docs.length})` },
          { key: "vahan" as const, label: `Tax & Vahan Ready (${buckets.vahan.length})` },
          { key: "hsrp" as const, label: `HSRP Pending (${buckets.hsrp.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`btn-modal ${tab === t.key ? "save" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="v2-card">
        {activeList.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)", fontWeight: 600 }}>
            No bookings pending in this queue.
          </div>
        ) : (
          <table className="modal-table">
            <thead>
              <tr>
                <th>Booking No.</th>
                <th>Customer</th>
                <th>Branch &amp; Exec</th>
                <th>Model</th>
                <th>Blocker / Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {activeList.map((b) => {
                const idx = bookings.findIndex((x) => x.bookingNo === b.bookingNo);
                const missingCount = b.docs.filter((d) => !d.uploaded).length;
                return (
                  <tr key={b.bookingNo}>
                    <td className="tabular"><strong>{b.bookingNo}</strong></td>
                    <td>{b.name} {b.lastName} · {b.phone}</td>
                    <td>{b.branch} · {b.salesExec}</td>
                    <td>{b.model} · #{b.chassisNo}</td>
                    <td>
                      <span className="stage-pill current">
                        {tab === "accounts" && "Needs Accounts OK for Passing"}
                        {tab === "docs" && `${missingCount} docs pending`}
                        {tab === "vahan" && "Accounts OK — Ready for Tax / Vahan"}
                        {tab === "hsrp" && (b.approvals.hsrpOrdered ? "HSRP Ordered — Awaiting Recd" : "HSRP Order Pending")}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="btn-modal save"
                        style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                        onClick={() => {
                          setActiveIdx(idx >= 0 ? idx : 0);
                          router.push("/");
                        }}
                      >
                        Process in Cockpit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </V2PageShell>
  );
}
