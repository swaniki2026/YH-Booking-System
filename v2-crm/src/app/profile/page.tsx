"use client";

import React from "react";
import { V2PageShell } from "@/components/V2Nav";
import type { UserRole } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

export default function ProfilePage() {
  const { role, setRole } = useV2Store();

  return (
    <V2PageShell title="Staff Profile & Role Session" subtitle="Switch active dealership role to test permissions and Accounts Hard Gate.">
      <div className="v2-card" style={{ maxWidth: 540, display: "grid", gap: 12 }}>
        <div className="form-field">
          <label className="form-label">Active Dealership Role</label>
          <select className="form-input" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
            <option value="Manager">Manager (Can override missing docs, cannot skip Accounts Gate)</option>
            <option value="Accounts">Accounts (Approves mandatory OK for Passing)</option>
            <option value="Admin">Admin (Full access across Master & Cockpit)</option>
            <option value="Staff">Staff (Bookings & Document Uploads)</option>
          </select>
        </div>
        <div className="form-field">
          <label className="form-label">Primary Branch</label>
          <input className="form-input" value="Wakad Main · Pune (MH-12)" disabled />
        </div>
      </div>
    </V2PageShell>
  );
}
