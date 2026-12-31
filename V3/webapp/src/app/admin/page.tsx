"use client";

import React, { useEffect, useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import { ModelMasterConsole } from "@/components/ModelMasterConsole";
import { AdminAccessConsole } from "@/components/AdminAccessConsole";
import { WhatsAppStatusBadge } from "@/components/WhatsAppStatusBadge";
import type { BranchEntry, FinancierEntry, UserRole } from "@/lib/types";
import { DEFAULT_ADMIN_SETTINGS, fillWhatsAppTemplate, type AdminSettings } from "@/lib/admin-settings";
import { useV2Store } from "@/lib/v2-store";

type AdminTab = "masters" | "financiers" | "branches" | "users" | "whatsapp" | "parivahan";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branch: string;
  active: boolean;
}

const DEFAULT_USERS: AdminUserRow[] = [
  { id: "u1", name: "Babbe Sir", email: "accounts@yashhonda.in", role: "Accounts", branch: "Wakad Main", active: true },
  { id: "u2", name: "Sakshi Turalkar", email: "rto@yashhonda.in", role: "Manager", branch: "Wakad Main", active: true },
  { id: "u3", name: "Admin", email: "admin@yashhonda.in", role: "Admin", branch: "All Branches", active: true },
  { id: "u4", name: "Sales Executive", email: "sales@yashhonda.in", role: "Staff", branch: "Wakad Main", active: true },
];

export default function AdminConsolePage() {
  const {
    models,
    upsertModel,
    deleteModel,
    colours,
    upsertColour,
    deleteColour,
    modelGroups,
    upsertModelGroup,
    deleteModelGroup,
    accessoryMaster,
    upsertAccessoryMaster,
    deleteAccessoryMaster,
    branches,
    upsertBranch,
    deleteBranch,
    financiers,
    upsertFinancier,
    deleteFinancier,
    role,
  } = useV2Store();
  const [tab, setTab] = useState<AdminTab>("masters");
  const [editingBranch, setEditingBranch] = useState<{ entry: BranchEntry; previousCode?: string } | null>(null);
  const [editingFinancier, setEditingFinancier] = useState<{ entry: FinancierEntry; previousCode?: string } | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [staffPin, setStaffPin] = useState("2026");
  const [pinSaving, setPinSaving] = useState(false);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(DEFAULT_ADMIN_SETTINGS);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [users, setUsers] = useState<AdminUserRow[]>(DEFAULT_USERS);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);

  const [waLog, setWaLog] = useState<{
    counts: { total: number; sent: number; fallback: number; failed: number };
    entries: Array<{
      id: string;
      at: string;
      bookingNo: string;
      customerName: string;
      phone: string;
      status: "sent" | "fallback" | "failed";
      templateName: string;
      messageId?: string;
      error?: string;
    }>;
  }>({ counts: { total: 0, sent: 0, fallback: 0, failed: 0 }, entries: [] });
  const [waLogLoading, setWaLogLoading] = useState(false);
  const [waCfg, setWaCfg] = useState({
    configured: false,
    source: "none" as "admin" | "env" | "none",
    provider: "meta" as "meta" | "qr_bridge" | "manual",
    phoneNumberId: "",
    tokenMasked: "",
    templateName: "kyc_upload_link",
    templateLang: "en",
    displayLabel: "",
    qrBridgeUrl: "",
    qrSecretMasked: "",
    qrDailyCap: 50,
    qrMonthlyCap: 1000,
    qrDelaySec: 15,
    qrJitter: true,
    qrFreeTextTemplate:
      "Hi {name}, please upload your KYC documents for your Honda {model} booking ({bookingNo}) here: {link}\n\nReply directly here if you need help from our showroom team!",
  });
  const [waTokenInput, setWaTokenInput] = useState("");
  const [waQrSecretInput, setWaQrSecretInput] = useState("");
  const [waSubTab, setWaSubTab] = useState<"meta" | "qr_bridge" | "manual">("meta");
  const [waCfgSaving, setWaCfgSaving] = useState(false);
  const [waTestPhone, setWaTestPhone] = useState("");
  const [waTesting, setWaTesting] = useState(false);

  async function loadWaCfg() {
    try {
      const r = await fetch("/api/v2/whatsapp/config");
      const d = (await r.json()) as { ok?: boolean; config?: typeof waCfg };
      if (d.ok && d.config) {
        setWaCfg(d.config);
        setWaSubTab(d.config.provider || "meta");
      }
    } catch {
      // ignore
    }
  }

  async function saveWaCfg(providerOverride?: "meta" | "qr_bridge" | "manual") {
    setWaCfgSaving(true);
    try {
      const nextProvider = providerOverride || waCfg.provider;
      const r = await fetch("/api/v2/whatsapp/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: nextProvider,
          phoneNumberId: waCfg.phoneNumberId,
          accessToken: waTokenInput.trim() || undefined,
          templateName: waCfg.templateName,
          templateLang: waCfg.templateLang,
          displayLabel: waCfg.displayLabel,
          qrBridgeUrl: waCfg.qrBridgeUrl,
          qrBridgeSecret: waQrSecretInput.trim() || undefined,
          qrDailyCap: waCfg.qrDailyCap,
          qrMonthlyCap: waCfg.qrMonthlyCap,
          qrDelaySec: waCfg.qrDelaySec,
          qrJitter: waCfg.qrJitter,
          qrFreeTextTemplate: waCfg.qrFreeTextTemplate,
        }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string; config?: typeof waCfg };
      if (!r.ok || !d.ok) {
        showNotice(d.error || "Could not save WhatsApp connection.");
        return;
      }
      if (d.config) {
        setWaCfg(d.config);
        setWaSubTab(d.config.provider);
      }
      setWaTokenInput("");
      setWaQrSecretInput("");
      showNotice(
        `WhatsApp saved! Active mode: ${
          nextProvider === "meta" ? "Meta Cloud API" : nextProvider === "qr_bridge" ? "QR Bridge" : "Manual"
        }`
      );
    } catch {
      showNotice("Network error while saving WhatsApp connection.");
    } finally {
      setWaCfgSaving(false);
    }
  }

  async function clearWaLog() {
    if (!window.confirm("Clear the WhatsApp send log? This cannot be undone.")) return;
    try {
      await fetch("/api/v2/whatsapp/log", { method: "DELETE" });
      await loadWaLog();
      showNotice("WhatsApp send log cleared.");
    } catch {
      showNotice("Could not clear log.");
    }
  }

  async function sendWaTest() {
    const ph = waTestPhone.trim();
    if (!ph) {
      showNotice("Enter a mobile number to send a test message.");
      return;
    }
    setWaTesting(true);
    try {
      const r = await fetch("/api/v2/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: ph,
          customerName: "Test User",
          model: "Activa 110",
          bookingNo: "TEST-001",
          link: "https://yhbs.swaniki.com/capture",
          mode: "template",
        }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string; to?: string };
      if (r.ok && d.ok) {
        showNotice(`Test WhatsApp sent to ${d.to || ph}!`);
      } else {
        showNotice(`Test failed: ${d.error || "Check Phone Number ID / Token / Template"}`);
      }
      void loadWaLog();
    } catch {
      showNotice("Network error while sending test message.");
    } finally {
      setWaTesting(false);
    }
  }

  async function loadWaLog() {
    setWaLogLoading(true);
    try {
      const r = await fetch("/api/v2/whatsapp/log");
      const d = (await r.json()) as {
        ok?: boolean;
        counts?: { total: number; sent: number; fallback: number; failed: number };
        entries?: typeof waLog.entries;
      };
      if (d.ok) {
        setWaLog({
          counts: d.counts || { total: 0, sent: 0, fallback: 0, failed: 0 },
          entries: Array.isArray(d.entries) ? d.entries : [],
        });
      }
    } catch {
      // ignore
    } finally {
      setWaLogLoading(false);
    }
  }

  useEffect(() => {
    if (tab === "whatsapp") {
      void loadWaLog();
      void loadWaCfg();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    fetch("/api/v2/admin/settings")
      .then((r) => r.json())
      .then((d: { ok?: boolean; settings?: AdminSettings }) => {
        if (d.ok && d.settings) setAdminSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  async function saveAdminSettings(next: AdminSettings = adminSettings) {
    setSettingsSaving(true);
    try {
      const res = await fetch("/api/v2/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: next }),
      });
      const d = (await res.json()) as { ok?: boolean; error?: string; settings?: AdminSettings };
      if (!res.ok || !d.ok) {
        showNotice(d.error || "Could not save settings.");
        return;
      }
      if (d.settings) setAdminSettings(d.settings);
      showNotice("Admin settings saved live!");
    } catch {
      showNotice("Network error while saving settings.");
    } finally {
      setSettingsSaving(false);
    }
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("yh_v3_admin_users_v1");
      if (saved) {
        const parsed = JSON.parse(saved) as AdminUserRow[];
        if (Array.isArray(parsed) && parsed.length > 0) setUsers(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function persistUsers(next: AdminUserRow[]) {
    setUsers(next);
    try {
      window.localStorage.setItem("yh_v3_admin_users_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    fetch("/api/v2/capture/pin")
      .then((r) => r.json())
      .then((d: { ok?: boolean; pin?: string }) => {
        if (d.ok && d.pin) setStaffPin(d.pin);
      })
      .catch(() => {});
  }, []);

  async function handleSaveStaffPin(e: React.FormEvent) {
    e.preventDefault();
    const clean = staffPin.trim();
    if (!/^\d{4,8}$/.test(clean)) {
      showNotice("PIN must be 4 to 8 digits.");
      return;
    }
    setPinSaving(true);
    try {
      const res = await fetch("/api/v2/capture/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: clean }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; pin?: string };
      if (!res.ok || !data.ok) {
        showNotice(data.error || "Could not update Staff PIN.");
        return;
      }
      setStaffPin(data.pin || clean);
      showNotice(`Phone Assist Staff PIN updated to ${data.pin || clean}`);
    } catch {
      showNotice("Network error while saving Staff PIN.");
    } finally {
      setPinSaving(false);
    }
  }

  const modelList = Object.values(models);
  const branchList = Object.values(branches);
  const financierList = Object.values(financiers);

  function saveFinancier(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFinancier) return;
    const normalized: FinancierEntry = {
      ...editingFinancier.entry,
      code: editingFinancier.entry.code.trim().toUpperCase(),
      name: editingFinancier.entry.name.trim(),
    };
    if (!normalized.code || !normalized.name) return;
    upsertFinancier(normalized, editingFinancier.previousCode);
    showNotice(`Finance Provider saved: ${normalized.name}`);
    setEditingFinancier(null);
  }

  function showNotice(msg: string) {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 2800);
  }

  function saveBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBranch) return;
    const { entry, previousCode } = editingBranch;
    const normalized: BranchEntry = {
      ...entry,
      code: entry.code.trim().toUpperCase(),
      name: entry.name.trim(),
      city: entry.city.trim(),
      primaryRto: entry.primaryRto.trim(),
      segment: entry.segment.trim(),
    };
    if (!normalized.code || !normalized.name) return;
    if (previousCode && previousCode !== normalized.code) {
      deleteBranch(previousCode);
    }
    upsertBranch(normalized);
    setSavedBanner(`Location saved: ${normalized.name} (${normalized.code})`);
    setEditingBranch(null);
    setTimeout(() => setSavedBanner(null), 2600);
  }

  return (
    <V2PageShell
      title="Admin & Model Master Console"
      subtitle={`Active Role: ${role} · Manage Model Master (No Brochure PDF), Branches, Users, Accounts Gate, and Parivahan Rules.`}
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          { id: "masters" as const, label: `Model Master (${modelList.length})` },
          { id: "financiers" as const, label: `Finance Providers (${financierList.length})` },
          { id: "branches" as const, label: `Locations (${branchList.length})` },
          { id: "users" as const, label: `Users & Roles (${users.length})` },
          { id: "whatsapp" as const, label: "WhatsApp" },
          { id: "parivahan" as const, label: "Parivahan & AI Rules" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btn-modal ${tab === t.id ? "save" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {savedBanner && (
        <div style={{ padding: "8px 12px", borderRadius: 8, background: "#ECFDF5", border: "1px solid #86EFAC", color: "#15803D", fontWeight: 700 }}>
          {savedBanner}
        </div>
      )}

      {tab === "masters" && (
        <ModelMasterConsole
          models={models}
          colours={colours}
          modelGroups={modelGroups}
          accessoryMaster={accessoryMaster}
          upsertModel={upsertModel}
          deleteModel={deleteModel}
          upsertColour={upsertColour}
          deleteColour={deleteColour}
          upsertModelGroup={upsertModelGroup}
          deleteModelGroup={deleteModelGroup}
          upsertAccessoryMaster={upsertAccessoryMaster}
          deleteAccessoryMaster={deleteAccessoryMaster}
          onNotify={showNotice}
        />
      )}

      {tab === "financiers" && (
        <div className="v2-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 800 }}>Finance Providers Master (Dropdown List)</h2>
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
                Imported from Enquiry CRM. Active providers appear in New Booking, Payment &amp; Cockpit HP dropdowns.
              </div>
            </div>
            <button
              type="button"
              className="btn-modal save"
              style={{ height: 30, fontSize: 12 }}
              onClick={() =>
                setEditingFinancier({
                  entry: {
                    code: `FIN${financierList.length + 1}`,
                    name: "",
                    category: "NBFC",
                    active: true,
                  },
                })
              }
            >
              + Add Provider
            </button>
          </div>
          <table className="modal-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Finance Provider Name</th>
                <th>Type</th>
                <th>Active</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {financierList.map((f) => (
                <tr key={f.code}>
                  <td className="tabular"><strong>{f.code}</strong></td>
                  <td><strong>{f.name}</strong></td>
                  <td>{f.category || "NBFC"}</td>
                  <td>
                    <button
                      type="button"
                      className={`stage-pill ${f.active ? "done" : "pending"}`}
                      onClick={() => upsertFinancier({ ...f, active: !f.active })}
                    >
                      {f.active ? "Yes" : "No"}
                    </button>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                        onClick={() => setEditingFinancier({ entry: structuredClone(f), previousCode: f.code })}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, fontSize: 12, padding: "0 10px", color: "#B91C1C" }}
                        onClick={() => {
                          if (!window.confirm(`Delete finance provider "${f.name}"?`)) return;
                          deleteFinancier(f.code);
                          showNotice(`Deleted finance provider: ${f.name}`);
                        }}
                      >
                        Del
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "branches" && (
        <div className="v2-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ fontSize: 15, fontWeight: 800 }}>Dealership Locations</h2>
            <button
              type="button"
              className="btn-modal save"
              style={{ height: 30, fontSize: 12 }}
              onClick={() =>
                setEditingBranch({
                  entry: {
                    code: `LOC${branchList.length + 1}`,
                    name: "",
                    city: "Pune",
                    primaryRto: "MH-61",
                    segment: "Red Wings",
                    active: true,
                  },
                })
              }
            >
              + Add Location
            </button>
          </div>
          <table className="modal-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Branch</th>
                <th>City</th>
                <th>Primary RTO</th>
                <th>Segment</th>
                <th>Active</th>
                <th style={{ textAlign: "right" }}>Edit</th>
              </tr>
            </thead>
            <tbody>
              {branchList.map((br) => (
                <tr key={br.code}>
                  <td className="tabular"><strong>{br.code}</strong></td>
                  <td><strong>{br.name}</strong></td>
                  <td>{br.city}</td>
                  <td className="tabular">{br.primaryRto}</td>
                  <td>{br.segment}</td>
                  <td>
                    <button
                      type="button"
                      className={`stage-pill ${br.active ? "done" : "pending"}`}
                      onClick={() => upsertBranch({ ...br, active: !br.active })}
                    >
                      {br.active ? "Yes" : "No"}
                    </button>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                        onClick={() => setEditingBranch({ entry: structuredClone(br), previousCode: br.code })}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, fontSize: 12, padding: "0 10px", color: "#b91c1c", borderColor: "#fca5a5" }}
                        onClick={() => {
                          if (!confirm(`Delete branch "${br.name}"?`)) return;
                          deleteBranch(br.code);
                          showNotice(`Deleted branch: ${br.name}`);
                        }}
                      >
                        Del
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div style={{ display: "grid", gap: 14 }}>
        <AdminAccessConsole
          currentRole={role}
          branchNames={Object.values(branches).map((b) => b.name)}
          onNotify={showNotice}
        />
        <div className="v2-card" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 800, margin: 0 }}>Office Timings (Staff Access Window)</h2>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                Outside these hours (IST), only <strong>Admin</strong> and <strong>Owner</strong> can access the Booking System.
              </div>
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={Boolean(adminSettings.officeHours?.enabled)}
                onChange={(e) =>
                  setAdminSettings((prev) => ({
                    ...prev,
                    officeHours: {
                      enabled: e.target.checked,
                      startTime: prev.officeHours?.startTime || "09:00",
                      endTime: prev.officeHours?.endTime || "20:00",
                    },
                  }))
                }
              />
              {adminSettings.officeHours?.enabled ? "Enabled (Restricted)" : "Disabled (24×7 Open)"}
            </label>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div className="form-field">
              <label className="form-label">Open Time (IST)</label>
              <input
                type="time"
                className="form-input"
                value={adminSettings.officeHours?.startTime || "09:00"}
                onChange={(e) =>
                  setAdminSettings((prev) => ({
                    ...prev,
                    officeHours: {
                      enabled: Boolean(prev.officeHours?.enabled),
                      startTime: e.target.value,
                      endTime: prev.officeHours?.endTime || "20:00",
                    },
                  }))
                }
              />
            </div>
            <div className="form-field">
              <label className="form-label">Close Time (IST)</label>
              <input
                type="time"
                className="form-input"
                value={adminSettings.officeHours?.endTime || "20:00"}
                onChange={(e) =>
                  setAdminSettings((prev) => ({
                    ...prev,
                    officeHours: {
                      enabled: Boolean(prev.officeHours?.enabled),
                      startTime: prev.officeHours?.startTime || "09:00",
                      endTime: e.target.value,
                    },
                  }))
                }
              />
            </div>
            <button
              type="button"
              className="btn-modal save"
              disabled={settingsSaving}
              onClick={() => void saveAdminSettings()}
            >
              {settingsSaving ? "Saving…" : "Save Office Timings"}
            </button>
          </div>
        </div>

        <div className="v2-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ fontSize: 15, fontWeight: 800 }}>Users &amp; Role Access (Editable)</h2>
            <button
              type="button"
              className="btn-modal save"
              style={{ height: 30, fontSize: 12 }}
              onClick={() =>
                setEditingUser({
                  id: `u_${Date.now()}`,
                  name: "",
                  email: "",
                  role: "Staff",
                  branch: branchList[0]?.name || "Wakad Main",
                  active: true,
                })
              }
            >
              + Add User
            </button>
          </div>
          <table className="modal-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Branch</th>
                <th>Active</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      className="form-input"
                      style={{ height: 28, fontSize: 12, padding: "0 6px" }}
                      value={u.role}
                      onChange={(e) => {
                        const next = users.map((x) => (x.id === u.id ? { ...x, role: e.target.value as UserRole } : x));
                        persistUsers(next);
                        showNotice(`Updated ${u.name} role to ${e.target.value}.`);
                      }}
                    >
                      <option value="Accounts">Accounts</option>
                      <option value="Manager">Manager</option>
                      <option value="Admin">Admin</option>
                      <option value="Staff">Staff</option>
                    </select>
                  </td>
                  <td>{u.branch}</td>
                  <td>
                    <button
                      type="button"
                      className={`stage-pill ${u.active ? "done" : "pending"}`}
                      onClick={() => {
                        persistUsers(users.map((x) => (x.id === u.id ? { ...x, active: !x.active } : x)));
                      }}
                    >
                      {u.active ? "Yes" : "No"}
                    </button>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                        onClick={() => setEditingUser({ ...u })}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, fontSize: 12, padding: "0 10px", color: "#b91c1c", borderColor: "#fca5a5" }}
                        onClick={() => {
                          if (!confirm(`Delete user "${u.name}"?`)) return;
                          persistUsers(users.filter((x) => x.id !== u.id));
                          showNotice(`Removed user: ${u.name}`);
                        }}
                      >
                        Del
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 10 }}>
            <strong>Access Rules:</strong> Accounts approves payment gate (Step 1) · Manager overrides doc warnings &amp; runs RTO (Step 2) · Admin has full settings &amp; master access · Staff creates bookings &amp; uploads docs.
          </div>

          {editingUser && (
            <div className="modal-backdrop" style={{ zIndex: 210 }} onClick={(e) => { if (e.target === e.currentTarget) setEditingUser(null); }}>
              <form
                className="modal-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!editingUser.name.trim()) return;
                  const exists = users.some((x) => x.id === editingUser.id);
                  const next = exists
                    ? users.map((x) => (x.id === editingUser.id ? editingUser : x))
                    : [...users, editingUser];
                  persistUsers(next);
                  showNotice(`Saved user: ${editingUser.name}`);
                  setEditingUser(null);
                }}
              >
                <div className="modal-head">
                  <div className="modal-title">User · {editingUser.name || "New User"}</div>
                  <button type="button" className="modal-close" onClick={() => setEditingUser(null)}>✕</button>
                </div>
                <div className="modal-body">
                  <div className="form-field">
                    <label className="form-label">Full Name *</label>
                    <input className="form-input" required value={editingUser.name} onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Email</label>
                    <input className="form-input" type="email" value={editingUser.email} onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Role</label>
                    <select className="form-input" value={editingUser.role} onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value as UserRole })}>
                      <option value="Accounts">Accounts</option>
                      <option value="Manager">Manager</option>
                      <option value="Admin">Admin</option>
                      <option value="Staff">Staff</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label">Branch</label>
                    <select className="form-input" value={editingUser.branch} onChange={(e) => setEditingUser({ ...editingUser, branch: e.target.value })}>
                      <option value="All Branches">All Branches</option>
                      {branchList.map((b) => (
                        <option key={b.code} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="modal-foot">
                  <span style={{ fontSize: 12, color: "#475569" }}>Saved in browser for immediate testing</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className="btn-modal" onClick={() => setEditingUser(null)}>Cancel</button>
                    <button type="submit" className="btn-modal save">Save User</button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
        </div>
      )}

      {tab === "whatsapp" && (
        <div className="v2-card" style={{ display: "grid", gap: 14 }}>
          {/* 3-Tab Provider Switcher */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", borderBottom: "1px solid #e2e8f0", paddingBottom: 12, alignItems: "center" }}>
            {([
              { id: "meta", label: "Meta Cloud API" },
              { id: "qr_bridge", label: "QR Bridge" },
              { id: "manual", label: "Manual" },
            ] as const).map((p) => {
              const isViewing = waSubTab === p.id;
              const isActiveProvider = waCfg.provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setWaSubTab(p.id)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 10,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    border: isViewing ? "1px solid #0f172a" : "1px solid #cbd5e1",
                    background: isViewing ? "#0f172a" : "#ffffff",
                    color: isViewing ? "#ffffff" : "#334155",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {p.label}
                  {isActiveProvider && (
                    <span style={{ fontSize: 9.5, fontWeight: 800, padding: "2px 6px", borderRadius: 99, background: "#dcfce7", color: "#166534" }}>
                      ACTIVE
                    </span>
                  )}
                </button>
              );
            })}
            <span style={{ marginLeft: "auto", fontSize: 11.5, color: "#64748b" }}>
              {waSubTab === "meta"
                ? "Official 24/7 Cloud · Zero ban risk"
                : waSubTab === "qr_bridge"
                  ? "Your own +91 SIM · $0 per message"
                  : "No API keys · No server needed"}
            </span>
          </div>

          {waSubTab === "meta" && (
            <div style={{ padding: 14, background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 12, display: "grid", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 800, margin: 0 }}>Meta Cloud API Connection</h2>
                    <span
                      className={`stage-pill ${waCfg.phoneNumberId || waCfg.tokenMasked ? "done" : ""}`}
                      style={!(waCfg.phoneNumberId || waCfg.tokenMasked) ? { background: "#fee2e2", color: "#b91c1c" } : undefined}
                    >
                      {waCfg.phoneNumberId || waCfg.tokenMasked ? "● Connected" : "○ Not Connected"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
                    Sends approved Utility templates straight from Meta&apos;s servers (~₹0.12–₹0.35 / msg).
                  </div>
                </div>
                <button type="button" className="btn-modal save" disabled={waCfgSaving} onClick={() => void saveWaCfg("meta")}>
                  {waCfgSaving ? "Saving…" : waCfg.provider === "meta" ? "Save Meta Settings" : "Save & Use Meta API"}
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
                <div className="form-field">
                  <label className="form-label">Sender Label (for reference)</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Swaniki · +1 555-909-6643"
                    value={waCfg.displayLabel}
                    onChange={(e) => setWaCfg({ ...waCfg, displayLabel: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Phone Number ID</label>
                  <input
                    className="form-input tabular"
                    placeholder="e.g. 1471559646049599"
                    value={waCfg.phoneNumberId}
                    onChange={(e) => setWaCfg({ ...waCfg, phoneNumberId: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">
                    Permanent Access Token {waCfg.tokenMasked ? <span style={{ color: "#15803d" }}>({waCfg.tokenMasked})</span> : null}
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder={waCfg.tokenMasked ? "Leave blank to keep saved token" : "Paste Meta System User token"}
                    value={waTokenInput}
                    onChange={(e) => setWaTokenInput(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Approved Template Name</label>
                  <input
                    className="form-input"
                    placeholder="kyc_upload_link"
                    value={waCfg.templateName}
                    onChange={(e) => setWaCfg({ ...waCfg, templateName: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Template Language</label>
                  <select
                    className="form-input"
                    value={waCfg.templateLang}
                    onChange={(e) => setWaCfg({ ...waCfg, templateLang: e.target.value })}
                  >
                    <option value="en">English (en)</option>
                    <option value="en_US">English US (en_US)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", paddingTop: 6, borderTop: "1px dashed #cbd5e1" }}>
                <input
                  className="form-input tabular"
                  style={{ maxWidth: 230 }}
                  placeholder="Test mobile e.g. 9686663717"
                  value={waTestPhone}
                  onChange={(e) => setWaTestPhone(e.target.value)}
                />
                <button type="button" className="btn-modal" disabled={waTesting} onClick={() => void sendWaTest()}>
                  {waTesting ? "Sending…" : "Send Test WhatsApp"}
                </button>
                <span style={{ fontSize: 11, color: "#64748b" }}>
                  Uses your active provider &amp; logs the result below.
                </span>
              </div>
            </div>
          )}

          {waSubTab === "qr_bridge" && (
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ fontSize: 11.5, color: "#92400e", background: "#fef3c7", border: "1px solid #fde68a", borderRadius: 8, padding: "8px 10px" }}>
                <strong>Heads up:</strong> QR Bridge uses WhatsApp Web linking — keep daily sends moderate (e.g. 50/day with 15s delay) to protect your showroom number from spam limits.
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(240px, 1fr)", gap: 12 }}>
                <div style={{ padding: 14, background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 12, display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 800, margin: 0 }}>QR Bridge Settings</h2>
                    <button type="button" className="btn-modal save" disabled={waCfgSaving} onClick={() => void saveWaCfg("qr_bridge")}>
                      {waCfgSaving ? "Saving…" : waCfg.provider === "qr_bridge" ? "Save QR Bridge" : "Save & Use QR Bridge"}
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                    <div className="form-field" style={{ gridColumn: "1 / -1" }}>
                      <label className="form-label">Bridge Server URL</label>
                      <input
                        className="form-input"
                        placeholder="https://your-qr-bridge.onrender.com"
                        value={waCfg.qrBridgeUrl}
                        onChange={(e) => setWaCfg({ ...waCfg, qrBridgeUrl: e.target.value })}
                      />
                    </div>
                    <div className="form-field" style={{ gridColumn: "1 / -1" }}>
                      <label className="form-label">
                        Bridge Secret Key {waCfg.qrSecretMasked ? <span style={{ color: "#15803d" }}>({waCfg.qrSecretMasked})</span> : null}
                      </label>
                      <input
                        type="password"
                        className="form-input"
                        placeholder={waCfg.qrSecretMasked ? "Leave blank to keep saved secret" : "Paste shared secret"}
                        value={waQrSecretInput}
                        onChange={(e) => setWaQrSecretInput(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Daily Safety Cap</label>
                      <input
                        type="number"
                        className="form-input tabular"
                        value={waCfg.qrDailyCap}
                        onChange={(e) => setWaCfg({ ...waCfg, qrDailyCap: Number(e.target.value) || 50 })}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Monthly Cap</label>
                      <input
                        type="number"
                        className="form-input tabular"
                        value={waCfg.qrMonthlyCap}
                        onChange={(e) => setWaCfg({ ...waCfg, qrMonthlyCap: Number(e.target.value) || 1000 })}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Delay Between Msgs (sec)</label>
                      <input
                        type="number"
                        className="form-input tabular"
                        value={waCfg.qrDelaySec}
                        onChange={(e) => setWaCfg({ ...waCfg, qrDelaySec: Number(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Random Jitter (0–10s)</label>
                      <select
                        className="form-input"
                        value={waCfg.qrJitter ? "yes" : "no"}
                        onChange={(e) => setWaCfg({ ...waCfg, qrJitter: e.target.value === "yes" })}
                      >
                        <option value="yes">Enabled (Safer)</option>
                        <option value="no">Disabled</option>
                      </select>
                    </div>
                    <div className="form-field" style={{ gridColumn: "1 / -1" }}>
                      <label className="form-label">Free-Text KYC Message (No Meta approval needed)</label>
                      <textarea
                        rows={3}
                        className="form-input"
                        style={{ height: "auto", padding: "8px 10px" }}
                        value={waCfg.qrFreeTextTemplate}
                        onChange={(e) => setWaCfg({ ...waCfg, qrFreeTextTemplate: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div style={{ background: "#fff", border: "1.5px dashed #94a3b8", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
                  <WhatsAppStatusBadge />
                  {waCfg.qrBridgeUrl ? (
                    <>
                      <iframe
                        src="/api/v2/whatsapp/qr"
                        title="WhatsApp QR Code"
                        style={{
                          width: "100%",
                          height: 300,
                          border: "1px solid #e2e8f0",
                          borderRadius: 10,
                          background: "#0f172a",
                        }}
                      />
                      <a
                        href="/api/v2/whatsapp/qr"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-modal save"
                        style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6, height: 32, fontSize: 12 }}
                      >
                        Open / Refresh Full QR ↗
                      </a>
                    </>
                  ) : (
                    <div style={{ width: 136, height: 136, borderRadius: 10, border: "2px solid #0f172a", display: "grid", placeItems: "center", fontSize: 11, color: "#475569", fontWeight: 700, background: "#f8fafc" }}>
                      SAVE BRIDGE<br />URL FIRST
                    </div>
                  )}
                  <div style={{ fontSize: 11.5, color: "#475569" }}>
                    Open WhatsApp on showroom phone → <strong>Settings → Linked Devices → Link a Device</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {waSubTab === "manual" && (
            <div style={{ padding: 14, background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 800, color: "#166534", margin: 0 }}>Manual WhatsApp Web / App Mode ($0 Free)</h2>
                <div style={{ fontSize: 12, color: "#15803d", marginTop: 2 }}>
                  When staff click <strong>WhatsApp KYC</strong>, the short link is copied and WhatsApp Web opens with the customer&apos;s number &amp; message pre-filled.
                </div>
              </div>
              <button type="button" className="btn-modal save" disabled={waCfgSaving} onClick={() => void saveWaCfg("manual")}>
                {waCfgSaving ? "Saving…" : waCfg.provider === "manual" ? "Manual Mode Active" : "Save & Use Manual Mode"}
              </button>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 800 }}>WhatsApp Templates &amp; Sharing Controls</h2>
              <div style={{ fontSize: 11.5, color: "#64748b" }}>
                Choose which messages staff can send on WhatsApp and customize the wording. Use placeholders: <code>{"{name}"}</code>, <code>{"{bookingNo}"}</code>, <code>{"{model}"}</code>, <code>{"{balance}"}</code>, <code>{"{link}"}</code>.
              </div>
            </div>
            <button type="button" className="btn-modal save" disabled={settingsSaving} onClick={() => void saveAdminSettings()}>
              {settingsSaving ? "Saving..." : "Save WhatsApp Settings"}
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            {[
              { key: "enableKycLink" as const, label: "KYC Upload Link Button (Mode C)" },
              { key: "enableReceiptConfirm" as const, label: "Payment Receipt Confirmation" },
              { key: "enableBalanceReminder" as const, label: "Balance Payment Reminder" },
              { key: "enableVehicleReady" as const, label: "Vehicle Ready for Delivery" },
            ].map((item) => (
              <label key={item.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 11px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 10, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={adminSettings.whatsapp[item.key]}
                  onChange={(e) =>
                    setAdminSettings({
                      ...adminSettings,
                      whatsapp: { ...adminSettings.whatsapp, [item.key]: e.target.checked },
                    })
                  }
                />
                {item.label}
              </label>
            ))}
          </div>

          <div className="form-field" style={{ maxWidth: 260 }}>
            <label className="form-label">Customer KYC Link Expiry</label>
            <select
              className="form-input"
              value={adminSettings.whatsapp.linkExpiryHours}
              onChange={(e) =>
                setAdminSettings({
                  ...adminSettings,
                  whatsapp: { ...adminSettings.whatsapp, linkExpiryHours: Number(e.target.value) as 6 | 24 | 72 },
                })
              }
            >
              <option value={6}>6 Hours</option>
              <option value={24}>24 Hours</option>
              <option value={72}>72 Hours (3 Days)</option>
            </select>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
            {[
              { key: "kycTemplate" as const, label: "KYC Upload Link Template" },
              { key: "receiptTemplate" as const, label: "Receipt Confirmation Template" },
              { key: "balanceTemplate" as const, label: "Balance Reminder Template" },
              { key: "readyTemplate" as const, label: "Vehicle Ready Template" },
            ].map((tpl) => (
              <div key={tpl.key} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 10 }}>
                <label className="form-label">{tpl.label}</label>
                <textarea
                  rows={3}
                  className="form-input"
                  style={{ height: "auto", padding: "8px 10px", fontSize: 12.5, lineHeight: 1.4 }}
                  value={adminSettings.whatsapp[tpl.key]}
                  onChange={(e) =>
                    setAdminSettings({
                      ...adminSettings,
                      whatsapp: { ...adminSettings.whatsapp, [tpl.key]: e.target.value },
                    })
                  }
                />
                <div style={{ marginTop: 6, fontSize: 11, color: "#166534", background: "#dcfce7", padding: "6px 8px", borderRadius: 6 }}>
                  <strong>Preview:</strong>{" "}
                  {fillWhatsAppTemplate(adminSettings.whatsapp[tpl.key], {
                    name: "Nikhil",
                    bookingNo: "DEC-0596-GORE",
                    model: "CB350C Spl. Edition",
                    balance: "₹45,000",
                    link: "https://yhbs.swaniki.com/capture?t=demo&mode=kyc",
                  })}
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #e2e8f0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 800, margin: 0 }}>WhatsApp Send Log &amp; Counts</h3>
                <div style={{ fontSize: 11.5, color: "#64748b" }}>Tracks every message sent through the app (latest 500 entries).</div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn-modal" onClick={() => void loadWaLog()} disabled={waLogLoading}>
                  {waLogLoading ? "Refreshing…" : "↻ Refresh Log"}
                </button>
                <button type="button" className="btn-modal" onClick={() => void clearWaLog()} disabled={waLog.entries.length === 0}>
                  Clear Log
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8, marginBottom: 12 }}>
              <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8, padding: "8px 10px" }}>
                <div style={{ fontSize: 10.5, color: "#64748b", fontWeight: 700 }}>TOTAL</div>
                <div className="tabular" style={{ fontSize: 20, fontWeight: 800, color: "#0f172a" }}>{waLog.counts.total}</div>
              </div>
              <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 8, padding: "8px 10px" }}>
                <div style={{ fontSize: 10.5, color: "#166534", fontWeight: 700 }}>API SENT</div>
                <div className="tabular" style={{ fontSize: 20, fontWeight: 800, color: "#15803d" }}>{waLog.counts.sent}</div>
              </div>
              <div style={{ background: "#fefce8", border: "1px solid #fde047", borderRadius: 8, padding: "8px 10px" }}>
                <div style={{ fontSize: 10.5, color: "#854d0e", fontWeight: 700 }}>WEB FALLBACK</div>
                <div className="tabular" style={{ fontSize: 20, fontWeight: 800, color: "#a16207" }}>{waLog.counts.fallback}</div>
              </div>
              <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 8, padding: "8px 10px" }}>
                <div style={{ fontSize: 10.5, color: "#991b1b", fontWeight: 700 }}>FAILED</div>
                <div className="tabular" style={{ fontSize: 20, fontWeight: 800, color: "#dc2626" }}>{waLog.counts.failed}</div>
              </div>
            </div>

            {waLog.entries.length === 0 ? (
              <div style={{ fontSize: 12.5, color: "#64748b", padding: 14, background: "#f8fafc", borderRadius: 8, textAlign: "center" }}>
                No WhatsApp messages logged yet. Click <strong>WhatsApp KYC</strong> on any booking to test!
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="modal-table" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                  <thead>
                    <tr>
                      <th>Date / Time</th>
                      <th>Booking</th>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Status</th>
                      <th>Message ID / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {waLog.entries.map((e) => (
                      <tr key={e.id}>
                        <td className="tabular">{new Date(e.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                        <td className="tabular"><strong>{e.bookingNo || "—"}</strong></td>
                        <td>{e.customerName}</td>
                        <td className="tabular">{e.phone}</td>
                        <td>
                          <span
                            className={`stage-pill ${e.status === "sent" ? "done" : e.status === "fallback" ? "current" : ""}`}
                            style={e.status === "failed" ? { background: "#fee2e2", color: "#b91c1c" } : undefined}
                          >
                            {e.status === "sent" ? "Sent" : e.status === "fallback" ? "Fallback" : "Failed"}
                          </span>
                        </td>
                        <td style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", color: "#64748b" }}>
                          {e.error || e.messageId || e.templateName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "parivahan" && (
        <div className="v2-card" style={{ display: "grid", gap: 10 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800 }}>Parivahan Document &amp; AI Compression Rules</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10, padding: 12, background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 10 }}>
            <div className="form-field">
              <label className="form-label">Default RTO Code</label>
              <input
                className="form-input"
                value={adminSettings.defaults.defaultRtoCode}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    defaults: { ...adminSettings.defaults, defaultRtoCode: e.target.value.toUpperCase() },
                  })
                }
              />
            </div>
            <div className="form-field">
              <label className="form-label">Default Service Charge (₹)</label>
              <input
                type="number"
                className="form-input tabular"
                value={adminSettings.defaults.defaultServiceCharge}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    defaults: { ...adminSettings.defaults, defaultServiceCharge: Number(e.target.value) || 0 },
                  })
                }
              />
            </div>
            <div className="form-field">
              <label className="form-label">Default HP Fee (₹)</label>
              <input
                type="number"
                className="form-input tabular"
                value={adminSettings.defaults.defaultHpFee}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    defaults: { ...adminSettings.defaults, defaultHpFee: Number(e.target.value) || 0 },
                  })
                }
              />
            </div>
            <div className="form-field">
              <label className="form-label">Max Discount % (No Manager)</label>
              <input
                type="number"
                className="form-input tabular"
                value={adminSettings.defaults.maxDiscountPctWithoutManager}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    defaults: { ...adminSettings.defaults, maxDiscountPctWithoutManager: Number(e.target.value) || 0 },
                  })
                }
              />
            </div>
            <div className="form-field" style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="form-label">Extension Download / Store Link</label>
                <input
                  className="form-input"
                  value={adminSettings.defaults.extensionDownloadUrl}
                  onChange={(e) =>
                    setAdminSettings({
                      ...adminSettings,
                      defaults: { ...adminSettings.defaults, extensionDownloadUrl: e.target.value },
                    })
                  }
                />
              </div>
              <button type="button" className="btn-modal save" disabled={settingsSaving} onClick={() => void saveAdminSettings()}>
                {settingsSaving ? "Saving..." : "Save Defaults"}
              </button>
            </div>
          </div>
          <div className="ctrl-row" style={{ padding: 10, gap: 10, flexWrap: "wrap" }}>
            <span className="ctrl-label">Max Upload File Size (Auto-Compressed on Upload)</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <input
                type="number"
                min={60}
                max={5000}
                value={adminSettings.defaults.maxUploadKB ?? 200}
                disabled={role !== "Admin"}
                title={role !== "Admin" ? "Only Admin / Owner can edit this limit" : "Configured portal limit in KB (tool enforces 10 KB less)"}
                style={{
                  width: 82,
                  height: 28,
                  border: "1.5px solid #cbd5e1",
                  borderRadius: 7,
                  padding: "0 8px",
                  fontSize: 12.5,
                  fontWeight: 700,
                  textAlign: "right",
                  background: role !== "Admin" ? "#f1f5f9" : "#ffffff",
                }}
                onChange={(e) =>
                  setAdminSettings({
                    ...adminSettings,
                    defaults: {
                      ...adminSettings.defaults,
                      maxUploadKB: Math.max(60, Math.min(5000, Number(e.target.value) || 200)),
                    },
                  })
                }
              />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>KB</span>
              {role === "Admin" && (
                <button
                  type="button"
                  className="btn-modal save"
                  style={{ height: 28, padding: "0 12px", fontSize: 12 }}
                  onClick={() => void saveAdminSettings()}
                >
                  Save
                </button>
              )}
            </div>
          </div>
          <div className="ctrl-row" style={{ padding: 10 }}>
            <span className="ctrl-label">Client Folder Nomenclature</span>
            <span className="stage-pill done">&lt;CLIENT_FULL_NAME&gt;_&lt;CHASSIS&gt;/</span>
          </div>
          <div className="ctrl-row" style={{ padding: 10 }}>
            <span className="ctrl-label">AI Auto-Classification + Blur/Contrast Legibility + OCR Check</span>
            <span className="stage-pill done">Enabled</span>
          </div>
          <form
            onSubmit={handleSaveStaffPin}
            style={{
              marginTop: 6,
              padding: 12,
              borderRadius: 10,
              background: "#f8fafc",
              border: "1px solid #cbd5e1",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>Phone Assist Shared Staff PIN (Mode B Search)</div>
              <div style={{ fontSize: 11.5, color: "#475569" }}>
                Required when staff open <code>/capture</code> without a desktop QR code. 4–8 digits.
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{4,8}"
                maxLength={8}
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, ""))}
                className="form-input tabular"
                style={{ width: 110, textAlign: "center", letterSpacing: 4, fontWeight: 800, fontSize: 15 }}
                aria-label="Phone Assist Staff PIN"
              />
              <button type="submit" className="btn-modal save" disabled={pinSaving}>
                {pinSaving ? "Saving..." : "Save PIN"}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingFinancier && (
        <div className="modal-backdrop" style={{ zIndex: 210 }} onClick={(e) => { if (e.target === e.currentTarget) setEditingFinancier(null); }}>
          <form onSubmit={saveFinancier} className="modal-card">
            <div className="modal-head">
              <div className="modal-title">Finance Provider · {editingFinancier.entry.name || "New Provider"}</div>
              <button type="button" className="modal-close" onClick={() => setEditingFinancier(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label className="form-label">Code</label>
                <input
                  className="form-input tabular"
                  required
                  value={editingFinancier.entry.code}
                  onChange={(e) => setEditingFinancier({ ...editingFinancier, entry: { ...editingFinancier.entry, code: e.target.value } })}
                  placeholder="e.g. KOTAK"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Provider Name</label>
                <input
                  className="form-input"
                  required
                  value={editingFinancier.entry.name}
                  onChange={(e) => setEditingFinancier({ ...editingFinancier, entry: { ...editingFinancier.entry, name: e.target.value } })}
                  placeholder="e.g. Kotak Mahindra Prime"
                />
              </div>
              <div className="form-field span2">
                <label className="form-label">Category</label>
                <select
                  className="form-input"
                  value={editingFinancier.entry.category || "NBFC"}
                  onChange={(e) =>
                    setEditingFinancier({
                      ...editingFinancier,
                      entry: { ...editingFinancier.entry, category: e.target.value as FinancierEntry["category"] },
                    })
                  }
                >
                  <option value="Bank">Bank</option>
                  <option value="NBFC">NBFC</option>
                  <option value="OEM Finance">OEM Finance</option>
                </select>
              </div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: 12, color: "#475569" }}>Active providers appear in booking dropdowns</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditingFinancier(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Provider</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {editingBranch && (
        <div className="modal-backdrop" style={{ zIndex: 210 }} onClick={(e) => { if (e.target === e.currentTarget) setEditingBranch(null); }}>
          <form onSubmit={saveBranch} className="modal-card">
            <div className="modal-head">
              <div className="modal-title">Location · {editingBranch.entry.name || "New Location"}</div>
              <button type="button" className="modal-close" onClick={() => setEditingBranch(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field"><label className="form-label">Location Code</label><input className="form-input" required value={editingBranch.entry.code} onChange={(e) => setEditingBranch({ ...editingBranch, entry: { ...editingBranch.entry, code: e.target.value } })} placeholder="e.g. PIMPRI" /></div>
              <div className="form-field"><label className="form-label">Location Name</label><input className="form-input" required value={editingBranch.entry.name} onChange={(e) => setEditingBranch({ ...editingBranch, entry: { ...editingBranch.entry, name: e.target.value } })} placeholder="e.g. Pimpri Chinchwad" /></div>
              <div className="form-field"><label className="form-label">City</label><input className="form-input" required value={editingBranch.entry.city} onChange={(e) => setEditingBranch({ ...editingBranch, entry: { ...editingBranch.entry, city: e.target.value } })} /></div>
              <div className="form-field"><label className="form-label">Primary RTO</label><input className="form-input" required value={editingBranch.entry.primaryRto} onChange={(e) => setEditingBranch({ ...editingBranch, entry: { ...editingBranch.entry, primaryRto: e.target.value } })} placeholder="e.g. MH-61" /></div>
              <div className="form-field span2"><label className="form-label">Segment</label><input className="form-input" required value={editingBranch.entry.segment} onChange={(e) => setEditingBranch({ ...editingBranch, entry: { ...editingBranch.entry, segment: e.target.value } })} placeholder="e.g. Red Wings + BigWing" /></div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: 12, color: "#475569" }}>Active locations appear in New Booking</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditingBranch(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Location</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </V2PageShell>
  );
}
