"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { useV2Store } from "@/lib/v2-store";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export default function BookingsDirectoryPage() {
  const { bookings, setActiveIdx } = useV2Store();
  const [q, setQ] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const router = useRouter();

  const branches = Array.from(new Set(bookings.map((b) => b.branch)));
  const filtered = bookings.filter((b) => {
    const matchBranch = branchFilter === "ALL" || b.branch === branchFilter;
    const s = q.trim().toLowerCase();
    const matchQ =
      !s ||
      `${b.name} ${b.middleName} ${b.lastName}`.toLowerCase().includes(s) ||
      b.phone.includes(s) ||
      b.bookingNo.toLowerCase().includes(s) ||
      b.model.toLowerCase().includes(s);
    return matchBranch && matchQ;
  });

  return (
    <V2PageShell
      title="Bookings Directory"
      subtitle="Search and filter all customer bookings across branches."
      actions={
        <Link href="/bookings/new" className="btn-modal save" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
          + New Booking
        </Link>
      }
    >
      <div className="v2-card" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input
          type="text"
          autoComplete="off"
          data-lpignore="true"
          className="form-input"
          style={{ maxWidth: 360 }}
          placeholder="Search by Name, Phone, Booking No., Model..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="form-input"
          style={{ maxWidth: 200 }}
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        >
          <option value="ALL">All Branches</option>
          {branches.map((br) => (
            <option key={br} value={br}>{br}</option>
          ))}
        </select>
        <span className="panel-tag">{filtered.length} Bookings</span>
      </div>

      <div className="v2-card">
        <table className="modal-table">
          <thead>
            <tr>
              <th>Booking No.</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Branch</th>
              <th>Vehicle</th>
              <th>Accounts Gate</th>
              <th style={{ textAlign: "right" }}>Balance</th>
              <th style={{ textAlign: "right" }}>Open</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((b) => {
              const idx = bookings.findIndex((x) => x.bookingNo === b.bookingNo);
              const due = b.pricing.reduce((s, p) => s + p.val, 0);
              const paid = b.receipts.reduce((s, r) => s + r.amount, 0);
              const bal = Math.max(0, due - paid);
              return (
                <tr key={b.bookingNo}>
                  <td className="tabular"><strong>{b.bookingNo}</strong></td>
                  <td className="tabular">{b.bookingDate}</td>
                  <td>{b.name} {b.middleName} {b.lastName} · {b.phone}</td>
                  <td>{b.branch}</td>
                  <td>{b.model} ({b.color}) · #{b.chassisNo}</td>
                  <td>
                    <span className={`stage-pill ${b.approvals.accountsOk ? "done" : "current"}`}>
                      {b.approvals.accountsOk ? "Approved" : "Pending"}
                    </span>
                  </td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(bal)}</td>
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
