"use client";

import React, { useState } from "react";
import { V2PageShell } from "@/components/V2Nav";
import type { BranchEntry, ModelMasterEntry } from "@/lib/types";
import { useV2Store } from "@/lib/v2-store";

type AdminTab = "masters" | "branches" | "users" | "workflow" | "parivahan";
const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export default function AdminConsolePage() {
  const { models, upsertModel, branches, upsertBranch, role } = useV2Store();
  const [tab, setTab] = useState<AdminTab>("masters");
  const [editing, setEditing] = useState<ModelMasterEntry | null>(null);
  const [editingBranch, setEditingBranch] = useState<BranchEntry | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const modelList = Object.values(models);
  const branchList = Object.values(branches);

  function saveModel(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    upsertModel(editing);
    setSavedBanner(`Model Master saved: ${editing.code} (${editing.name})`);
    setEditing(null);
    setTimeout(() => setSavedBanner(null), 2600);
  }

  function saveBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBranch) return;
    const normalized: BranchEntry = {
      ...editingBranch,
      code: editingBranch.code.trim().toUpperCase(),
      name: editingBranch.name.trim(),
      city: editingBranch.city.trim(),
      primaryRto: editingBranch.primaryRto.trim(),
      segment: editingBranch.segment.trim(),
    };
    if (!normalized.code || !normalized.name) return;
    upsertBranch(normalized);
    setSavedBanner(`Branch saved: ${normalized.name} (${normalized.code})`);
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
          { id: "branches" as const, label: `Branches & RTO (${branchList.length})` },
          { id: "users" as const, label: "Users & Roles" },
          { id: "workflow" as const, label: "Workflow & Hard Gates" },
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
        <div className="v2-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ fontSize: 15, fontWeight: 800 }}>Model Master (Pulled into Bookings · No Brochure PDF)</h2>
            <button
              type="button"
              className="btn-modal save"
              style={{ height: 30, fontSize: 12 }}
              onClick={() =>
                setEditing({
                  code: "NEW125",
                  name: "New Model 125",
                  group: "Scooters",
                  segment: "Red Wings",
                  cc: "125 cc",
                  exShowroom: 85000,
                  tcs: "NA",
                  insurance: 6800,
                  rtoInd: 13000,
                  rtoComp: 37000,
                  rtoBh: 4400,
                  std: 2400,
                  opt: 0,
                  ew: 2200,
                  ceramic: 1500,
                  rsa: 1200,
                  helmets: 1200,
                  hypo: 500,
                  colors: ["Black", "Blue", "White"],
                  downpayment: 24000,
                  emi24: 3750,
                  emi36: 2680,
                  emi48: 2120,
                  active: true,
                })
              }
            >
              + Add Model
            </button>
          </div>
          <table className="modal-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Model Name</th>
                <th>Group / Segment / CC</th>
                <th style={{ textAlign: "right" }}>Ex-Showroom</th>
                <th style={{ textAlign: "right" }}>Ind / Comp / BH RTO</th>
                <th style={{ textAlign: "right" }}>Insurance</th>
                <th>Active</th>
                <th style={{ textAlign: "right" }}>Edit</th>
              </tr>
            </thead>
            <tbody>
              {modelList.map((m) => (
                <tr key={m.code}>
                  <td className="tabular"><strong>{m.code}</strong></td>
                  <td>{m.name}</td>
                  <td>{m.group} · {m.segment} · {m.cc}</td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(m.exShowroom)}</td>
                  <td className="tabular" style={{ textAlign: "right" }}>
                    {fmtINR(m.rtoInd)} / {fmtINR(m.rtoComp)} / {fmtINR(m.rtoBh)}
                  </td>
                  <td className="tabular" style={{ textAlign: "right" }}>{fmtINR(m.insurance)}</td>
                  <td>
                    <button
                      type="button"
                      className={`stage-pill ${m.active ? "done" : "pending"}`}
                      onClick={() => upsertModel({ ...m, active: !m.active })}
                    >
                      {m.active ? "Yes" : "No"}
                    </button>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="btn-modal"
                      style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                      onClick={() => setEditing(structuredClone(m))}
                    >
                      Edit
                    </button>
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
            <h2 style={{ fontSize: 15, fontWeight: 800 }}>Dealership Branches &amp; RTO Jurisdictions</h2>
            <button
              type="button"
              className="btn-modal save"
              style={{ height: 30, fontSize: 12 }}
              onClick={() =>
                setEditingBranch({
                  code: `BR${branchList.length + 1}`,
                  name: "",
                  city: "Pune",
                  primaryRto: "MH-12",
                  segment: "Red Wings",
                  active: true,
                })
              }
            >
              + Add Branch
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
                    <button
                      type="button"
                      className="btn-modal"
                      style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                      onClick={() => setEditingBranch(structuredClone(br))}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div className="v2-card">
          <h2 style={{ fontSize: 15, fontWeight: 800, marginBottom: 10 }}>Users &amp; Role Access Matrix</h2>
          <table className="modal-table">
            <thead>
              <tr><th>Role</th><th>Accounts OK Hard Gate</th><th>Manager Override (Missing Docs)</th><th>Admin Master Edit</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Accounts</strong></td><td>Can Approve / Revert</td><td>No</td><td>No</td></tr>
              <tr><td><strong>Manager</strong></td><td>Cannot Skip Accounts Gate</td><td>Yes (Missing Docs Only)</td><td>No</td></tr>
              <tr><td><strong>Admin</strong></td><td>Yes</td><td>Yes</td><td>Full Access</td></tr>
              <tr><td><strong>Staff</strong></td><td>No</td><td>No</td><td>Booking &amp; Uploads Only</td></tr>
            </tbody>
          </table>
        </div>
      )}

      {tab === "workflow" && (
        <div className="v2-card" style={{ display: "grid", gap: 10 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800 }}>Booking Stages &amp; Mandatory Gates</h2>
          <div className="ctrl-row" style={{ padding: 10 }}>
            <span className="ctrl-label">1. Booking Created → 2. KYC &amp; Receipts → 3. Passing &amp; Accounts OK → 4. Tax &amp; Vahan → 5. HSRP &amp; Delivery</span>
            <span className="stage-pill done">Active Pipeline</span>
          </div>
          <div className="ctrl-row" style={{ padding: 10, background: "#FEF2F2", borderColor: "#FCA5A5" }}>
            <span className="ctrl-label">Mandatory Hard Gate: Accounts &quot;OK for Passing&quot; (Accounts ID Only — Cannot Be Skipped)</span>
            <span className="stage-pill current">Enforced</span>
          </div>
        </div>
      )}

      {tab === "parivahan" && (
        <div className="v2-card" style={{ display: "grid", gap: 10 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800 }}>Parivahan Document &amp; AI Compression Rules</h2>
          <div className="ctrl-row" style={{ padding: 10 }}>
            <span className="ctrl-label">Max Upload File Size (Auto-Compressed on Upload)</span>
            <span className="stage-pill done">300 KB Strict</span>
          </div>
          <div className="ctrl-row" style={{ padding: 10 }}>
            <span className="ctrl-label">Client Folder Nomenclature</span>
            <span className="stage-pill done">&lt;CLIENT_FULL_NAME&gt;_&lt;CHASSIS&gt;/</span>
          </div>
          <div className="ctrl-row" style={{ padding: 10 }}>
            <span className="ctrl-label">AI Auto-Classification + Blur/Contrast Legibility + OCR Check</span>
            <span className="stage-pill done">Enabled</span>
          </div>
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" style={{ zIndex: 210 }} onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <form onSubmit={saveModel} className="modal-card">
            <div className="modal-head">
              <div className="modal-title">Edit Model Master · {editing.code}</div>
              <button type="button" className="modal-close" onClick={() => setEditing(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field"><label className="form-label">Model Code</label><input className="form-input" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value })} /></div>
              <div className="form-field"><label className="form-label">Model Name</label><input className="form-input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div className="form-field"><label className="form-label">Group</label><input className="form-input" value={editing.group} onChange={(e) => setEditing({ ...editing, group: e.target.value })} /></div>
              <div className="form-field"><label className="form-label">Segment / CC</label><div style={{ display: "flex", gap: 6 }}><input className="form-input" value={editing.segment} onChange={(e) => setEditing({ ...editing, segment: e.target.value })} /><input className="form-input" value={editing.cc} onChange={(e) => setEditing({ ...editing, cc: e.target.value })} /></div></div>
              <div className="form-field"><label className="form-label">Ex-Showroom (₹)</label><input type="number" className="form-input tabular" value={editing.exShowroom} onChange={(e) => setEditing({ ...editing, exShowroom: Number(e.target.value) || 0 })} /></div>
              <div className="form-field"><label className="form-label">TCS (1% / NA)</label><input className="form-input" value={editing.tcs} onChange={(e) => setEditing({ ...editing, tcs: e.target.value })} /></div>
              <div className="form-field"><label className="form-label">Insurance (₹)</label><input type="number" className="form-input tabular" value={editing.insurance} onChange={(e) => setEditing({ ...editing, insurance: Number(e.target.value) || 0 })} /></div>
              <div className="form-field"><label className="form-label">Individual RTO (₹)</label><input type="number" className="form-input tabular" value={editing.rtoInd} onChange={(e) => setEditing({ ...editing, rtoInd: Number(e.target.value) || 0 })} /></div>
              <div className="form-field"><label className="form-label">Company RTO (₹)</label><input type="number" className="form-input tabular" value={editing.rtoComp} onChange={(e) => setEditing({ ...editing, rtoComp: Number(e.target.value) || 0 })} /></div>
              <div className="form-field"><label className="form-label">BH Passing RTO (₹)</label><input type="number" className="form-input tabular" value={editing.rtoBh} onChange={(e) => setEditing({ ...editing, rtoBh: Number(e.target.value) || 0 })} /></div>
              <div className="form-field"><label className="form-label">Standard Acc (₹)</label><input type="number" className="form-input tabular" value={editing.std} onChange={(e) => setEditing({ ...editing, std: Number(e.target.value) || 0 })} /></div>
              <div className="form-field"><label className="form-label">Optional / EW / Ceramic</label><div style={{ display: "flex", gap: 4 }}><input type="number" className="form-input tabular" value={editing.opt} onChange={(e) => setEditing({ ...editing, opt: Number(e.target.value) || 0 })} /><input type="number" className="form-input tabular" value={editing.ew} onChange={(e) => setEditing({ ...editing, ew: Number(e.target.value) || 0 })} /><input type="number" className="form-input tabular" value={editing.ceramic} onChange={(e) => setEditing({ ...editing, ceramic: Number(e.target.value) || 0 })} /></div></div>
              <div className="form-field"><label className="form-label">RSA / Helmets / Hypo</label><div style={{ display: "flex", gap: 4 }}><input type="number" className="form-input tabular" value={editing.rsa} onChange={(e) => setEditing({ ...editing, rsa: Number(e.target.value) || 0 })} /><input type="number" className="form-input tabular" value={editing.helmets} onChange={(e) => setEditing({ ...editing, helmets: Number(e.target.value) || 0 })} /><input type="number" className="form-input tabular" value={editing.hypo} onChange={(e) => setEditing({ ...editing, hypo: Number(e.target.value) || 0 })} /></div></div>
              <div className="form-field"><label className="form-label">Downpayment (₹)</label><input type="number" className="form-input tabular" value={editing.downpayment} onChange={(e) => setEditing({ ...editing, downpayment: Number(e.target.value) || 0 })} /></div>
              <div className="form-field span2"><label className="form-label">Colors (comma-separated)</label><input className="form-input" value={editing.colors.join(", ")} onChange={(e) => setEditing({ ...editing, colors: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: 12, color: "#475569" }}>Brochure PDF removed per V2 spec</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Model</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {editingBranch && (
        <div className="modal-backdrop" style={{ zIndex: 210 }} onClick={(e) => { if (e.target === e.currentTarget) setEditingBranch(null); }}>
          <form onSubmit={saveBranch} className="modal-card">
            <div className="modal-head">
              <div className="modal-title">Branch · {editingBranch.name || "New Branch"}</div>
              <button type="button" className="modal-close" onClick={() => setEditingBranch(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field"><label className="form-label">Branch Code</label><input className="form-input" required value={editingBranch.code} onChange={(e) => setEditingBranch({ ...editingBranch, code: e.target.value })} placeholder="e.g. PIMPRI" /></div>
              <div className="form-field"><label className="form-label">Branch Name</label><input className="form-input" required value={editingBranch.name} onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })} placeholder="e.g. Pimpri Chinchwad" /></div>
              <div className="form-field"><label className="form-label">City</label><input className="form-input" required value={editingBranch.city} onChange={(e) => setEditingBranch({ ...editingBranch, city: e.target.value })} /></div>
              <div className="form-field"><label className="form-label">Primary RTO</label><input className="form-input" required value={editingBranch.primaryRto} onChange={(e) => setEditingBranch({ ...editingBranch, primaryRto: e.target.value })} placeholder="e.g. MH-14" /></div>
              <div className="form-field span2"><label className="form-label">Segment</label><input className="form-input" required value={editingBranch.segment} onChange={(e) => setEditingBranch({ ...editingBranch, segment: e.target.value })} placeholder="e.g. Red Wings + BigWing" /></div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: 12, color: "#475569" }}>Active branches appear in New Booking</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditingBranch(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Branch</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </V2PageShell>
  );
}
