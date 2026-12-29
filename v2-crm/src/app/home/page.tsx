"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export default function HomeDashboardPage() {
  const { bookings, setActiveIdx } = useV2Store();
  const router = useRouter();

  const totalDue = bookings.reduce((s, b) => s + b.pricing.reduce((ps, p) => ps + p.val, 0), 0);
  const totalPaid = bookings.reduce((s, b) => s + b.receipts.reduce((rs, r) => rs + r.amount, 0), 0);
  const accountsPending = bookings.filter((b) => !b.approvals.accountsOk).length;
  const vahanReady = bookings.filter((b) => b.approvals.accountsOk && b.docs.filter((d) => d.uploaded).length >= 8).length;

  function openInCockpit(idx: number) {
    setActiveIdx(idx);
    router.push("/");
  }

  return (
    <V2PageShell
      title="Dealership Home"
      subtitle="Live overview of bookings, Accounts 'OK for Passing' gates, and Vahan readiness."
      actions={
        <>
          <Link href="/queue" className="btn-modal" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
            Open Work Queue
          </Link>
          <Link href="/bookings/new" className="btn-modal save" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
            + New Booking
          </Link>
        </>
      }
    >
      <div className="v2-grid-4">
        <div className="v2-card" style={{ borderTop: "3px solid var(--honda-red)" }}>
          <div className="form-label">Active Bookings</div>
          <div className="v2-kpi-num tabular">{bookings.length}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Across all branches</div>
        </div>
        <div className="v2-card" style={{ borderTop: "3px solid #D97706" }}>
          <div className="form-label">Pending Accounts Gate</div>
          <div className="v2-kpi-num tabular" style={{ color: "#B45309" }}>{accountsPending}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Mandatory before Tax / Vahan</div>
        </div>
        <div className="v2-card" style={{ borderTop: "3px solid #15803D" }}>
          <div className="form-label">Vahan Ready</div>
          <div className="v2-kpi-num tabular" style={{ color: "#15803D" }}>{vahanReady}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Accounts OK + 8+ docs</div>
        </div>
        <div className="v2-card" style={{ borderTop: "3px solid #1D4ED8" }}>
          <div className="form-label">Total Collected</div>
          <div className="v2-kpi-num tabular">{fmtINR(totalPaid)}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Of {fmtINR(totalDue)} On-Road</div>
        </div>
      </div>

      <div className="v2-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800 }}>Recent Bookings (Click to open in Cockpit)</h2>
          <Link href="/bookings" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--honda-red)", textDecoration: "none" }}>
            View All Bookings →
          </Link>
        </div>
        <table className="modal-table">
          <thead>
            <tr>
              <th>Booking No.</th>
              <th>Customer</th>
              <th>Model &amp; Chassis</th>
              <th>Docs</th>
              <th>Accounts Gate</th>
              <th style={{ textAlign: "right" }}>Collected</th>
              <th style={{ textAlign: "right" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b, idx) => {
              const paid = b.receipts.reduce((s, r) => s + r.amount, 0);
              const uploaded = b.docs.filter((d) => d.uploaded).length;
              return (
                <tr key={b.bookingNo}>
                  <td className="tabular"><strong>{b.bookingNo}</strong></td>
                  <td>{b.name} {b.middleName} {b.lastName} · <span style={{ color: "var(--text-muted)" }}>{b.phone}</span></td>
                  <td>{b.model} ({b.color}) · #{b.chassisNo}</td>
                  <td className="tabular">{uploaded} / {b.docs.length}</td>
                  <td>
                    <span className={`stage-pill ${b.approvals.accountsOk ? "done" : "current"}`}>
                      {b.approvals.accountsOk ? "Approved" : "Pending Accounts"}
                    </span>
                  </td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(paid)}</td>
                  <td style={{ textAlign: "right" }}>
                    <button type="button" className="btn-modal save" style={{ height: 28, fontSize: 12, padding: "0 10px" }} onClick={() => openInCockpit(idx)}>
                      Open Cockpit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </V2PageShell>
  );
}
