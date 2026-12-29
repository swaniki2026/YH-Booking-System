"use client";

import React from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export default function ReportsPage() {
  const { bookings } = useV2Store();

  const totalDue = bookings.reduce(
    (s, b) => s + b.pricing.reduce((ps, p) => (p.key === "disc" ? ps - p.val : ps + p.val), 0),
    0
  );
  const totalPaid = bookings.reduce((s, b) => s + b.receipts.reduce((rs, r) => rs + r.amount, 0), 0);
  const totalBal = Math.max(0, totalDue - totalPaid);
  const avgAgeing = Math.round(bookings.reduce((s, b) => s + b.ageingDays, 0) / Math.max(1, bookings.length));

  function exportCsv() {
    const header = "BookingNo,Customer,Phone,Branch,Model,AccountsOK,TaxPaid,Due,Paid,Balance\n";
    const rows = bookings
      .map((b) => {
        const d = b.pricing.reduce((s, p) => (p.key === "disc" ? s - p.val : s + p.val), 0);
        const p = b.receipts.reduce((s, r) => s + r.amount, 0);
        return `${b.bookingNo},"${b.name} ${b.lastName}",${b.phone},${b.branch},${b.model},${b.approvals.accountsOk},${b.approvals.taxPaid},${d},${p},${Math.max(0, d - p)}`;
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yash-honda-v2-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <V2PageShell
      title="Reports & Analytics"
      subtitle="Dealership collection, Accounts gate bottlenecks, and branch-level performance."
      actions={
        <button type="button" className="btn-modal save" onClick={exportCsv}>
          Export CSV
        </button>
      }
    >
      <div className="v2-grid-4">
        <div className="v2-card">
          <div className="form-label">Total On-Road Value</div>
          <div className="v2-kpi-num tabular">{fmtINR(totalDue)}</div>
        </div>
        <div className="v2-card">
          <div className="form-label">Total Collected</div>
          <div className="v2-kpi-num tabular" style={{ color: "#15803D" }}>{fmtINR(totalPaid)}</div>
        </div>
        <div className="v2-card">
          <div className="form-label">Pending Balance</div>
          <div className="v2-kpi-num tabular" style={{ color: "#B45309" }}>{fmtINR(totalBal)}</div>
        </div>
        <div className="v2-card">
          <div className="form-label">Avg Booking Ageing</div>
          <div className="v2-kpi-num tabular">{avgAgeing} days</div>
        </div>
      </div>

      <div className="v2-card">
        <h2 style={{ fontSize: 15, fontWeight: 800, marginBottom: 10 }}>Booking-Wise Financial &amp; Gate Summary</h2>
        <table className="modal-table">
          <thead>
            <tr>
              <th>Booking No.</th>
              <th>Customer</th>
              <th>Branch</th>
              <th>Model</th>
              <th>Accounts Gate</th>
              <th style={{ textAlign: "right" }}>Due</th>
              <th style={{ textAlign: "right" }}>Paid</th>
              <th style={{ textAlign: "right" }}>Balance</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => {
              const d = b.pricing.reduce((s, p) => (p.key === "disc" ? s - p.val : s + p.val), 0);
              const p = b.receipts.reduce((s, r) => s + r.amount, 0);
              const bal = Math.max(0, d - p);
              return (
                <tr key={b.bookingNo}>
                  <td className="tabular"><strong>{b.bookingNo}</strong></td>
                  <td>{b.name} {b.lastName}</td>
                  <td>{b.branch}</td>
                  <td>{b.model}</td>
                  <td>{b.approvals.accountsOk ? "Approved" : "Pending"}</td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(d)}</td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(p)}</td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(bal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </V2PageShell>
  );
}
