"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import type { UserRole } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

export default function LoginPage() {
  const { setRole } = useV2Store();
  const [email, setEmail] = useState("manager@yashhonda.in");
  const [password, setPassword] = useState("••••••••");
  const [selectedRole, setSelectedRole] = useState<UserRole>("Manager");
  const router = useRouter();

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const derivedName = (email.split("@")[0] || "Staff")
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    try {
      window.localStorage.setItem("yh_v2_logged_in_user_v1", derivedName);
    } catch {
      // Ignore storage errors
    }
    setRole(selectedRole);
    router.push("/");
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", padding: 20 }}>
      <form onSubmit={handleLogin} className="modal-card" style={{ width: "min(440px, 95vw)" }}>
        <div className="modal-head">
          <div className="modal-title">YH Booking system · Sign In</div>
        </div>
        <div className="modal-body single-col">
          <div className="form-field">
            <label className="form-label">Dealership Email</label>
            <input className="form-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">Session Role</label>
            <select className="form-input" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value as UserRole)}>
              <option value="Manager">Manager</option>
              <option value="Accounts">Accounts (Accounts ID Only)</option>
              <option value="Admin">Admin</option>
              <option value="Staff">Staff</option>
            </select>
          </div>
        </div>
        <div className="modal-foot" style={{ justifyContent: "flex-end" }}>
          <button type="submit" className="btn-modal save" style={{ width: "100%" }}>
            Sign In to YH Booking system
          </button>
        </div>
      </form>
    </div>
  );
}
