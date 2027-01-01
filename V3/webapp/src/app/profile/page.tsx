"use client";

import React, { useEffect, useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import type { UserRole } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function ProfilePage() {
  const { role, setRole } = useV2Store();
  const [perm, setPerm] = useState<"checking" | "unsupported" | "default" | "granted" | "denied">("checking");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [pwPhone, setPwPhone] = useState("");
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg("");
    if (pwNew.length < 6) {
      setPwMsg("New password must be at least 6 characters.");
      return;
    }
    if (pwNew !== pwConfirm) {
      setPwMsg("New password and confirm password do not match.");
      return;
    }
    setPwBusy(true);
    try {
      const res = await fetch("/api/v2/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: pwPhone,
          currentPassword: pwCurrent,
          newPassword: pwNew,
        }),
      });
      const d = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !d.ok) {
        setPwMsg(d.error || "Could not update password.");
        return;
      }
      setPwCurrent("");
      setPwNew("");
      setPwConfirm("");
      setPwMsg("Password updated successfully!");
    } catch {
      setPwMsg("Network error. Please try again.");
    } finally {
      setPwBusy(false);
    }
  }

  function refreshStatus() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPerm("unsupported");
      return;
    }
    setPerm(Notification.permission);
  }

  useEffect(() => {
    refreshStatus();
  }, []);

  async function enableAndSync() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPerm("unsupported");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const next = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setPerm(next);
      if (next !== "granted") {
        setMsg(
          next === "denied"
            ? "Notifications are blocked in your browser settings. Follow the steps below to allow them."
            : "Permission dismissed. Click Enable Notifications anytime to turn alerts on."
        );
        return;
      }
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const cfgRes = await fetch("/api/v2/push/subscribe", { cache: "no-store" });
        const cfg = (await cfgRes.json()) as { vapidPublicKey?: string };
        if (cfg.vapidPublicKey && reg.pushManager) {
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(cfg.vapidPublicKey),
            });
          }
          const user = (() => {
            try {
              return window.localStorage.getItem("yh_v2_logged_in_user_v1") || role;
            } catch {
              return role;
            }
          })();
          await fetch("/api/v2/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user, role, subscription: sub.toJSON() }),
          });
        }
      }
      setMsg("Notifications are ON and synced for this device!");
    } catch {
      setMsg("Could not sync notification subscription. Please refresh and try again.");
    } finally {
      setBusy(false);
    }
  }

  const badge =
    perm === "granted"
      ? { text: "Enabled ✓", bg: "#dcfce7", fg: "#166534", bd: "#86efac" }
      : perm === "denied"
        ? { text: "Blocked", bg: "#fee2e2", fg: "#dc2626", bd: "#fca5a5" }
        : perm === "unsupported"
          ? { text: "Not Supported", bg: "#f1f5f9", fg: "#475569", bd: "#cbd5e1" }
          : { text: perm === "checking" ? "Checking…" : "Not Enabled", bg: "#fef3c7", fg: "#92400e", bd: "#fcd34d" };

  return (
    <V2PageShell title="Staff Profile & Role Session" subtitle="Switch active dealership role and manage device notifications.">
      <div style={{ display: "grid", gap: 14, maxWidth: 620 }}>
        <div className="v2-card" style={{ display: "grid", gap: 12 }}>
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

        <div className="v2-card" style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div>
              <strong style={{ fontSize: "calc(15px * var(--yh-scale))" }}>Notifications Status</strong>
              <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", color: "#64748b", marginTop: 2 }}>
                Receive alerts for your bookings (New Booking, Accounts OK, HSRP Received, KYC Upload &amp; AI Flags).
              </div>
            </div>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 99,
                fontSize: "calc(12px * var(--yh-scale))",
                fontWeight: 700,
                background: badge.bg,
                color: badge.fg,
                border: `1px solid ${badge.bd}`,
                whiteSpace: "nowrap",
              }}
            >
              {badge.text}
            </span>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {perm !== "unsupported" && perm !== "denied" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void enableAndSync()}
                style={{
                  height: 36,
                  padding: "0 14px",
                  borderRadius: 9,
                  border: "none",
                  background: perm === "granted" ? "#166534" : "var(--yh-brand)",
                  color: "#fff",
                  fontSize: "calc(13px * var(--yh-scale))",
                  fontWeight: 600,
                  cursor: "pointer",
                  opacity: busy ? 0.7 : 1,
                }}
              >
                {busy ? "Syncing…" : perm === "granted" ? "↻ Re-sync This Device" : "🔔 Enable Notifications"}
              </button>
            )}
            <button
              type="button"
              onClick={refreshStatus}
              style={{
                height: 36,
                padding: "0 14px",
                borderRadius: 9,
                border: "1px solid var(--yh-border)",
                background: "#fff",
                color: "#334155",
                fontSize: "calc(13px * var(--yh-scale))",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Check Again
            </button>
          </div>

          {msg && (
            <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 600, color: perm === "granted" ? "#166534" : "#b91c1c" }}>
              {msg}
            </div>
          )}

          {perm === "denied" && (
            <div
              style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 10,
                padding: "10px 12px",
                fontSize: "calc(12.5px * var(--yh-scale))",
                color: "#7f1d1d",
                lineHeight: 1.55,
              }}
            >
              <strong>Notifications are blocked in this browser. How to re-enable:</strong>
              <ol style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                <li><strong>Chrome / Edge (PC):</strong> Click the lock/tune icon next to the address bar → set <strong>Notifications → Allow</strong> → refresh.</li>
                <li><strong>Firefox (PC):</strong> Click the shield/lock icon → click <strong>×</strong> next to Blocked Notifications → refresh.</li>
                <li><strong>Android (BS Mobile):</strong> Long-press the app icon → <strong>App info → Notifications → ON</strong>.</li>
                <li><strong>iPhone (BS Mobile):</strong> Open <strong>Settings → Notifications → BS Mobile → Allow</strong>.</li>
              </ol>
            </div>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="v2-card" style={{ display: "grid", gap: 10 }}>
          <strong style={{ fontSize: "calc(15px * var(--yh-scale))" }}>Change Password</strong>
          <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", color: "#64748b" }}>
            Your login ID is your 10-digit mobile number (default password for new accounts is also your mobile number).
          </div>
          <div className="form-field">
            <label className="form-label">10-Digit Mobile Number</label>
            <input
              className="form-input"
              maxLength={10}
              placeholder="e.g. 9876543210"
              value={pwPhone}
              onChange={(e) => setPwPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Current Password</label>
            <input
              type="password"
              className="form-input"
              placeholder="Enter current password"
              value={pwCurrent}
              onChange={(e) => setPwCurrent(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="form-label">New Password</label>
            <input
              type="password"
              className="form-input"
              placeholder="Min 6 characters"
              value={pwNew}
              onChange={(e) => setPwNew(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Confirm New Password</label>
            <input
              type="password"
              className="form-input"
              placeholder="Re-enter new password"
              value={pwConfirm}
              onChange={(e) => setPwConfirm(e.target.value)}
            />
          </div>
          {pwMsg && (
            <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 700, color: pwMsg.includes("success") ? "#166534" : "#b91c1c" }}>
              {pwMsg}
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="btn-modal save" disabled={pwBusy}>
              {pwBusy ? "Updating…" : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </V2PageShell>
  );
}
