"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  EXTRA_DUTIES,
  parseUserBranches,
  userHasBranchAccess,
  VISIBLE_ROLES,
  type AppRole,
  type PublicUserRecord,
  type RolePermissionRow,
} from "@/lib/access-control";
import { useV2Store } from "@/lib/v2-store";
import { IconView } from "@/components/Icons";
import { uiConfirm } from "@/components/ConfirmDialog";
import { BulkUserImportWizard, type AnalysisResponse } from "@/components/BulkUserImportWizard";

interface AdminAccessConsoleProps {
  currentRole: string;
  branchNames: string[];
  onNotify: (msg: string) => void;
}

interface BulkPreviewRow {
  name: string;
  phone: string;
  email?: string;
  role: string;
  branch: string;
  department?: string;
  active: boolean;
  notes?: string;
}

const EMPTY_USER = {
  id: "",
  name: "",
  phone: "",
  email: "",
  role: "Sales Executive" as AppRole,
  branch: "All Branches",
  department: "",
  extras: [] as string[],
  active: true,
  notes: "",
};

function roleBadgeStyle(role: AppRole): React.CSSProperties {
  if (role === "Owner") return { background: "#0f172a", color: "#ffffff" };
  if (role === "Admin") return { background: "#f3e8ff", color: "#7e22ce" };
  return { background: "#eff6ff", color: "#1d4ed8" };
}

export function AdminAccessConsole({ currentRole, branchNames, onNotify }: AdminAccessConsoleProps) {
  const { selectedBranches } = useV2Store();
  const [subTab, setSubTab] = useState<"users" | "roles">("users");
  const [users, setUsers] = useState<PublicUserRecord[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<RolePermissionRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_USER);
  const [resetTarget, setResetTarget] = useState<PublicUserRecord | null>(null);
  const [customPw, setCustomPw] = useState("");
  const [wizardState, setWizardState] = useState<{ fileName: string; analysis: AnalysisResponse } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const authHeaders = useMemo(
    () => ({ "Content-Type": "application/json", "x-yh-role": currentRole }),
    [currentRole]
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/v2/admin/users").then((r) => r.json()),
      fetch("/api/v2/admin/roles").then((r) => r.json()),
    ])
      .then(([uData, rData]) => {
        if (!active) return;
        if (Array.isArray(uData.users)) setUsers(uData.users);
        if (Array.isArray(rData.roles)) setRoleMatrix(rData.roles);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!userHasBranchAccess(u.branch, selectedBranches)) return false;
      return !q || `${u.name} ${u.phone} ${u.role} ${u.branch} ${u.department || ""} ${u.email || ""}`.toLowerCase().includes(q);
    });
  }, [users, search, selectedBranches]);

  const activeCount = users.filter((u) => u.active).length;
  const disabledCount = users.length - activeCount;
  const defaultPwCount = users.filter((u) => u.isDefaultPassword).length;

  function canReveal(target: PublicUserRecord) {
    if (currentRole === "Owner") return target.role !== "Owner";
    if (currentRole === "Admin") return target.role !== "Owner" && target.role !== "Admin";
    return false;
  }

  function canDelete(target: PublicUserRecord) {
    if (target.role === "Owner") return false;
    return currentRole === "Owner";
  }

  async function handleReveal(u: PublicUserRecord) {
    if (revealed[u.id]) {
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[u.id];
        return next;
      });
      return;
    }
    const res = await fetch("/api/v2/admin/users/reveal-password", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ id: u.id }),
    });
    const d = (await res.json()) as { ok?: boolean; password?: string; error?: string };
    if (!res.ok || !d.ok || !d.password) {
      onNotify(d.error || "Cannot view password.");
      return;
    }
    setRevealed((prev) => ({ ...prev, [u.id]: d.password! }));
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v2/admin/users", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        user: {
          id: draft.id || undefined,
          name: draft.name,
          phone: draft.phone,
          email: draft.email,
          role: draft.role,
          branch: draft.branch || "All Branches",
          department: draft.department,
          extras: draft.extras,
          active: draft.active,
          notes: draft.notes,
        },
      }),
    });
    const d = (await res.json()) as { ok?: boolean; error?: string; users?: PublicUserRecord[] };
    if (!res.ok || !d.ok) {
      onNotify(d.error || "Could not save user.");
      return;
    }
    if (d.users) setUsers(d.users);
    setEditOpen(false);
    onNotify(`Saved user: ${draft.name}`);
  }

  async function handleToggleActive(u: PublicUserRecord) {
    const res = await fetch("/api/v2/admin/users", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ user: { ...u, active: !u.active } }),
    });
    const d = (await res.json()) as { ok?: boolean; error?: string; users?: PublicUserRecord[] };
    if (!res.ok || !d.ok) {
      onNotify(d.error || "Could not update status.");
      return;
    }
    if (d.users) setUsers(d.users);
    onNotify(`${u.name} marked ${!u.active ? "Active" : "Disabled"}.`);
  }

  async function handleDelete(u: PublicUserRecord) {
    if (!(await uiConfirm(`Permanently delete "${u.name}" (${u.phone})?`, { title: "Delete User", confirmLabel: "Delete User" }))) return;
    const res = await fetch(`/api/v2/admin/users?id=${encodeURIComponent(u.id)}`, {
      method: "DELETE",
      headers: authHeaders,
    });
    const d = (await res.json()) as { ok?: boolean; error?: string; users?: PublicUserRecord[] };
    if (!res.ok || !d.ok) {
      onNotify(d.error || "Delete blocked.");
      return;
    }
    if (d.users) setUsers(d.users);
    onNotify(`Deleted user: ${u.name}`);
  }

  async function handleResetPw(mode: "default" | "custom") {
    if (!resetTarget) return;
    const res = await fetch("/api/v2/admin/users/reset-password", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        id: resetTarget.id,
        mode,
        customPassword: mode === "custom" ? customPw : undefined,
      }),
    });
    const d = (await res.json()) as {
      ok?: boolean;
      error?: string;
      password?: string;
      users?: PublicUserRecord[];
    };
    if (!res.ok || !d.ok) {
      onNotify(d.error || "Password reset failed.");
      return;
    }
    if (d.users) setUsers(d.users);
    if (d.password) setRevealed((prev) => ({ ...prev, [resetTarget.id]: d.password! }));
    onNotify(
      mode === "default"
        ? `Reset ${resetTarget.name}'s password to default mobile.`
        : `Updated custom password for ${resetTarget.name}.`
    );
    setResetTarget(null);
    setCustomPw("");
  }

  async function handleExportExcel() {
    onNotify("Generating styled Excel workbook…");
    try {
      const res = await fetch("/api/v2/admin/users/export");
      if (!res.ok) {
        onNotify("Could not export Excel.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "User-Excel.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      onNotify(`Exported User Excel (${users.length} users).`);
    } catch {
      onNotify("Export failed. Please try again.");
    }
  }

  async function handleBulkFile(file: File) {
    setAnalyzing(true);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1 });
      // Auto-detect header row (Row 1 crude sheet OR Row 3 styled ExcelJS sheet)
      let startIdx = 1;
      for (let h = 0; h < Math.min(raw.length, 6); h++) {
        const line = ((raw[h] as unknown[]) || []).map((v) => String(v || "").toLowerCase()).join(" ");
        if (line.includes("full name") && line.includes("mobile")) {
          startIdx = h + 1;
          break;
        }
      }
      const rows: Array<{
        rowNumber: number;
        name: string;
        phone: string;
        email?: string;
        role?: string;
        branch?: string;
        department?: string;
        active?: string;
        notes?: string;
      }> = [];
      for (let i = startIdx; i < raw.length; i++) {
        const r = raw[i] as unknown[];
        if (!r) continue;
        const hasAny = r.slice(0, 8).some((v) => String(v ?? "").trim() !== "");
        if (!hasAny) continue;
        rows.push({
          rowNumber: i + 1,
          name: String(r[0] ?? "").trim(),
          phone: String(r[1] ?? "").trim(),
          email: String(r[2] ?? "").trim() || undefined,
          role: String(r[3] ?? "").trim() || undefined,
          branch: String(r[4] ?? "").trim() || undefined,
          department: String(r[5] ?? "").trim() || undefined,
          active: String(r[6] ?? "Yes").trim(),
          notes: String(r[7] ?? "").trim() || undefined,
        });
      }
      if (rows.length === 0) {
        onNotify("No data rows found in User Excel.");
        return;
      }
      onNotify(`Analyzing ${rows.length} row(s) from ${file.name}…`);
      const res = await fetch("/api/v2/admin/users/analyze", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ rows }),
      });
      const d = (await res.json()) as ({ ok?: boolean; error?: string } & Partial<AnalysisResponse>);
      if (!res.ok || !d.ok || !d.summary || !d.rows) {
        onNotify(d.error || "Could not analyze User Excel.");
        return;
      }
      setWizardState({ fileName: file.name, analysis: { summary: d.summary, rows: d.rows } });
    } catch {
      onNotify("Could not read User Excel file.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSaveMatrix() {
    const res = await fetch("/api/v2/admin/roles", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ roles: roleMatrix }),
    });
    if (res.ok) onNotify("Role Access permissions saved live!");
    else onNotify("Could not save role permissions.");
  }

  const branchOptions = Array.from(new Set(["All Branches", ...branchNames.filter(Boolean)]));

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {/* Sub-tab bar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button
          type="button"
          className={`btn-modal ${subTab === "users" ? "save" : ""}`}
          onClick={() => setSubTab("users")}
        >
          Users ({users.length})
        </button>
        <button
          type="button"
          className={`btn-modal ${subTab === "roles" ? "save" : ""}`}
          onClick={() => setSubTab("roles")}
        >
          Role Access Matrix
        </button>
      </div>

      {subTab === "users" ? (
        <>
          {/* KPI Strip */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            {[
              { label: "Total Users", val: users.length, color: "#0f172a" },
              { label: "Active Users", val: activeCount, color: "#166534" },
              { label: "Disabled", val: disabledCount, color: "#dc2626" },
              { label: "Default PW", val: defaultPwCount, color: "#92400e" },
            ].map((k) => (
              <div key={k.label} className="v2-card" style={{ padding: "9px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>{k.label}</span>
                <strong style={{ fontSize: "calc(20px * var(--yh-scale))", color: k.color }}>{k.val}</strong>
              </div>
            ))}
          </div>

          <div className="v2-card" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="search"
                placeholder="Search name, mobile, role, branch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ height: 30, width: 240, border: "1.5px solid #cbd5e1", borderRadius: 8, padding: "0 10px", fontSize: "calc(12.5px * var(--yh-scale))" }}
              />
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void handleBulkFile(f);
                  }}
                />
                <button type="button" className="btn-modal" onClick={handleExportExcel}>
                  ↓ User Excel
                </button>
                <button
                  type="button"
                  className="btn-modal"
                  disabled={analyzing}
                  onClick={() => fileRef.current?.click()}
                >
                  {analyzing ? "Analyzing…" : "↑ Upload User Excel"}
                </button>
                <button
                  type="button"
                  className="btn-modal save"
                  onClick={() => {
                    setDraft({ ...EMPTY_USER, branch: branchOptions[0] || "All Branches" });
                    setEditOpen(true);
                  }}
                >
                  + Add User
                </button>
              </div>
            </div>

            {loading ? (
              <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>Loading users...</div>
            ) : filteredUsers.length === 0 ? (
              <div style={{ padding: 28, textAlign: "center", color: "#64748b" }}>
                No users yet. Click <strong>+ Add User</strong> or <strong>↑ Upload User Excel</strong> to import staff.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="modal-table" style={{ whiteSpace: "nowrap" }}>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Mobile (Login ID)</th>
                      <th>Role + Extra Duties</th>
                      <th>Branch</th>
                      <th>Password</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const allowPw = canReveal(u);
                      const allowDel = canDelete(u);
                      const shownPw = revealed[u.id];
                      return (
                        <tr key={u.id} style={{ opacity: u.active ? 1 : 0.58 }}>
                          <td><strong>{u.name}</strong></td>
                          <td className="tabular">{u.phone}</td>
                          <td>
                            <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 800, padding: "2px 8px", borderRadius: 99, ...roleBadgeStyle(u.role) }}>
                              {u.role}
                            </span>
                            {u.extras?.length > 0 && (
                              <span
                                title={u.extras.join(", ")}
                                style={{ marginLeft: 5, fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, padding: "2px 7px", borderRadius: 99, background: "#fef3c7", color: "#92400e" }}
                              >
                                +{u.extras.length} extra
                              </span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                              {parseUserBranches(u.branch).map((loc) => (
                                <span
                                  key={loc}
                                  style={{
                                    fontSize: "calc(10px * var(--yh-scale))",
                                    fontWeight: 600,
                                    padding: "2px 7px",
                                    borderRadius: 99,
                                    background:
                                      loc === "All Branches"
                                        ? "#0f172a"
                                        : loc.toLowerCase().includes("bw")
                                        ? "#eff6ff"
                                        : "#f1f5f9",
                                    color:
                                      loc === "All Branches"
                                        ? "#ffffff"
                                        : loc.toLowerCase().includes("bw")
                                        ? "#1d4ed8"
                                        : "#334155",
                                    border:
                                      loc === "All Branches"
                                        ? "1px solid #0f172a"
                                        : `1px solid ${loc.toLowerCase().includes("bw") ? "#bfdbfe" : "#cbd5e1"}`,
                                  }}
                                >
                                  {loc}
                                </span>
                              ))}
                            </div>
                            {u.department && (
                              <div style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#64748b", fontWeight: 500, marginTop: 2 }}>{u.department}</div>
                            )}
                          </td>
                          <td>
                            {allowPw ? (
                              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                <span className="tabular" style={{ minWidth: 88, fontWeight: 700 }}>
                                  {shownPw || "••••••••"}
                                </span>
                                <button
                                  type="button"
                                  className="d5-ibtn"
                                  style={{ width: 26, height: 26 }}
                                  title={shownPw ? "Hide password" : "View password"}
                                  onClick={() => void handleReveal(u)}
                                >
                                  <IconView />
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: "#f1f5f9", color: "#64748b" }}>
                                🔒 Hidden
                              </span>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`stage-pill ${u.active ? "done" : "pending"}`}
                              onClick={() => void handleToggleActive(u)}
                            >
                              {u.active ? "Active" : "Disabled"}
                            </button>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <div style={{ display: "inline-flex", gap: 4 }}>
                              {allowPw && (
                                <button
                                  type="button"
                                  className="btn-modal"
                                  style={{ height: 26, fontSize: "calc(11px * var(--yh-scale))", padding: "0 8px" }}
                                  onClick={() => {
                                    setResetTarget(u);
                                    setCustomPw("");
                                  }}
                                >
                                  Reset PW
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn-modal"
                                style={{ height: 26, fontSize: "calc(11px * var(--yh-scale))", padding: "0 8px" }}
                                onClick={() => {
                                  setDraft({
                                    id: u.id,
                                    name: u.name,
                                    phone: u.phone,
                                    email: u.email || "",
                                    role: u.role,
                                    branch: u.branch,
                                    department: u.department || "",
                                    extras: u.extras || [],
                                    active: u.active,
                                    notes: u.notes || "",
                                  });
                                  setEditOpen(true);
                                }}
                              >
                                Edit / Duties
                              </button>
                              {allowDel && (
                                <button
                                  type="button"
                                  className="btn-modal"
                                  style={{ height: 26, fontSize: "calc(11px * var(--yh-scale))", padding: "0 7px", color: "#b91c1c" }}
                                  onClick={() => void handleDelete(u)}
                                >
                                  Del
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="v2-card" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong style={{ fontSize: "calc(13.5px * var(--yh-scale))" }}>Base Role Access Matrix</strong>
            <button type="button" className="btn-modal save" onClick={() => void handleSaveMatrix()}>
              Save Role Permissions
            </button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="modal-table" style={{ whiteSpace: "nowrap" }}>
              <thead>
                <tr>
                  <th>Permission / Screen</th>
                  {VISIBLE_ROLES.map((r) => (
                    <th key={r} style={{ textAlign: "center" }}>{r}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {roleMatrix.map((row, ri) => (
                  <tr key={row.key}>
                    <td><strong>{row.label}</strong></td>
                    {VISIBLE_ROLES.map((r) => {
                      const on = Boolean(row.roles[r]);
                      return (
                        <td key={r} style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            onClick={() => {
                              setRoleMatrix((prev) =>
                                prev.map((it, idx) =>
                                  idx === ri ? { ...it, roles: { ...it.roles, [r]: !on } } : it
                                )
                              );
                            }}
                            style={{
                              minWidth: 54,
                              height: 24,
                              borderRadius: 99,
                              fontSize: "calc(11px * var(--yh-scale))",
                              fontWeight: 800,
                              cursor: "pointer",
                              border: `1px solid ${on ? "#86efac" : "#cbd5e1"}`,
                              background: on ? "#dcfce7" : "#f1f5f9",
                              color: on ? "#166534" : "#64748b",
                            }}
                          >
                            {on ? "Yes" : "No"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit User + Extra Duties Modal */}
      {editOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 250 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditOpen(false);
          }}
        >
          <form onSubmit={handleSaveUser} className="modal-card" style={{ maxWidth: 560, width: "calc(100vw - 24px)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid #e2e8f0", fontWeight: 800 }}>
              <span>{draft.id ? `Edit ${draft.name}` : "Add New User (Default PW = Mobile)"}</span>
              <button type="button" className="modal-close" onClick={() => setEditOpen(false)}>✕</button>
            </div>
            <div style={{ padding: "14px 16px", display: "grid", gap: 10 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={{ display: "grid", gap: 4, fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700 }}>
                  Full Name *
                  <input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={{ height: 34, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 10px" }} />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700 }}>
                  10-Digit Mobile (Login ID) *
                  <input required maxLength={10} value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} style={{ height: 34, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 10px" }} />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700 }}>
                  Base Role *
                  <select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as AppRole })} style={{ height: 34, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 8px" }}>
                    {VISIBLE_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
                <div style={{ gridColumn: "1 / -1", display: "grid", gap: 6 }}>
                  <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700 }}>
                    Assigned Locations (All, 1, or multiple) *
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {branchOptions.map((loc) => {
                      const currentLocs = parseUserBranches(draft.branch);
                      const isAll = currentLocs.includes("All Branches");
                      const checked = loc === "All Branches" ? isAll : !isAll && currentLocs.includes(loc);
                      return (
                        <label
                          key={loc}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: `1px solid ${checked ? "#c80025" : "#cbd5e1"}`,
                            background: checked ? "#fff1f3" : "#ffffff",
                            fontSize: "calc(12px * var(--yh-scale))",
                            fontWeight: checked ? 600 : 500,
                            color: checked ? "#c80025" : "#334155",
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            style={{ accentColor: "#c80025" }}
                            onChange={(e) => {
                              if (loc === "All Branches") {
                                setDraft({ ...draft, branch: "All Branches" });
                                return;
                              }
                              const base = isAll ? [] : currentLocs.filter((x) => x !== "All Branches");
                              const next = e.target.checked
                                ? Array.from(new Set([...base, loc]))
                                : base.filter((x) => x !== loc);
                              setDraft({ ...draft, branch: next.length === 0 ? "All Branches" : next.join(", ") });
                            }}
                          />
                          {loc}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={{ display: "grid", gap: 4, fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700 }}>
                  Department (pick or type)
                  <input
                    list="yh-dept-list"
                    placeholder="e.g. Sales, Back Office"
                    value={draft.department}
                    onChange={(e) => setDraft({ ...draft, department: e.target.value })}
                    style={{ height: 34, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 10px" }}
                  />
                  <datalist id="yh-dept-list">
                    {["Management", "Sales", "Accounts", "Back Office", "PDI", "HSRP"].map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700 }}>
                  Email (Optional)
                  <input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} style={{ height: 34, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 10px" }} />
                </label>
              </div>

              <div>
                <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
                  Optional Extra Duties (Add-On Permissions)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
                  {EXTRA_DUTIES.map((duty) => {
                    const checked = draft.extras.includes(duty);
                    return (
                      <label key={duty} style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 9px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: "calc(12px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              extras: e.target.checked
                                ? [...draft.extras, duty]
                                : draft.extras.filter((x) => x !== duty),
                            })
                          }
                        />
                        {duty}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
            <div style={{ padding: "10px 16px", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-modal" onClick={() => setEditOpen(false)}>Cancel</button>
              <button type="submit" className="btn-modal save">Save User</button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 250 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setResetTarget(null);
          }}
        >
          <div className="modal-card" style={{ maxWidth: 440, width: "calc(100vw - 24px)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid #e2e8f0", fontWeight: 800 }}>
              <span>Reset Password — {resetTarget.name}</span>
              <button type="button" className="modal-close" onClick={() => setResetTarget(null)}>✕</button>
            </div>
            <div style={{ padding: "14px 16px", display: "grid", gap: 10 }}>
              <button type="button" className="btn-modal save" style={{ height: 36 }} onClick={() => void handleResetPw("default")}>
                ↺ Reset to Default Mobile ({resetTarget.phone})
              </button>
              <div style={{ textAlign: "center", fontSize: "calc(11px * var(--yh-scale))", color: "#64748b" }}>— OR set a custom password —</div>
              <input
                type="text"
                placeholder="Enter custom password (min 4 chars)"
                value={customPw}
                onChange={(e) => setCustomPw(e.target.value)}
                style={{ height: 34, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 10px" }}
              />
            </div>
            <div style={{ padding: "10px 16px", borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-modal" onClick={() => setResetTarget(null)}>Cancel</button>
              <button type="button" className="btn-modal save" onClick={() => void handleResetPw("custom")}>Save Custom Password</button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Bulk User Import Wizard */}
      {wizardState && (
        <BulkUserImportWizard
          fileName={wizardState.fileName}
          analysis={wizardState.analysis}
          authHeaders={authHeaders}
          onClose={() => setWizardState(null)}
          onComplete={(updatedUsers, msg) => {
            setUsers(updatedUsers);
            onNotify(msg);
          }}
        />
      )}
    </div>
  );
}
