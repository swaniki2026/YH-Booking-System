"use client";

import React, { useEffect, useMemo, useState } from "react";
import type {
  AccessoryMasterEntry,
  ColourMasterEntry,
  ModelColourDetail,
  ModelGroupEntry,
  ModelMasterEntry,
} from "@/lib/types";
import { simplifyColourName } from "@/lib/model-master";
import { ModelEditModal, computeModelTotals } from "@/components/ModelEditModal";
import { BulkImportModal, downloadMasterWorkbook } from "@/components/BulkImportModal";
import { uiConfirm } from "@/components/ConfirmDialog";

type SubTab = "models" | "colours" | "groups" | "accessories";
type DivisionFilter = "All" | "RedWing" | "BigWing" | "EV";
type ActiveFilter = "All" | "Active" | "Inactive";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

function buildBlankModel(existingCount: number, defaultGroup = "Scooters"): ModelMasterEntry {
  return {
    code: `NEW${existingCount + 1}`,
    name: "New Honda Model",
    group: defaultGroup,
    segment: "RedWing",
    cc: "125 cc",
    ccDisplacement: 125,
    exShowroom: 85000,
    csdExShowroom: 0,
    tcs: "NA",
    insurance: 6800,
    rtoInd: 13000,
    rtoComp: 37000,
    rtoBh: 4400,
    std: 2150,
    opt: 0,
    ew: 2200,
    ceramic: 1500,
    rsa: 1200,
    helmets: 1200,
    hypo: 500,
    colors: ["Black", "White"],
    colourDetails: [
      { name: "Black", hex: "#0F172A" },
      { name: "White", hex: "#F8FAFC" },
    ],
    downpayment: 24000,
    emi24: 3750,
    emi36: 2680,
    emi48: 2120,
    active: true,
  };
}

interface ModelMasterConsoleProps {
  models: Record<string, ModelMasterEntry>;
  colours: Record<string, ColourMasterEntry>;
  modelGroups: Record<string, ModelGroupEntry>;
  accessoryMaster: Record<string, AccessoryMasterEntry>;
  upsertModel: (entry: ModelMasterEntry, previousCode?: string) => void;
  deleteModel: (code: string) => void;
  upsertColour: (entry: ColourMasterEntry, previousCode?: string) => void;
  deleteColour: (code: string) => void;
  upsertModelGroup: (entry: ModelGroupEntry, previousCode?: string) => void;
  deleteModelGroup: (code: string) => void;
  upsertAccessoryMaster: (entry: AccessoryMasterEntry, previousId?: string) => void;
  deleteAccessoryMaster: (id: string) => void;
  onNotify: (message: string) => void;
}

export function ModelMasterConsole({
  models,
  colours,
  modelGroups,
  accessoryMaster,
  upsertModel,
  deleteModel,
  upsertColour,
  deleteColour,
  upsertModelGroup,
  deleteModelGroup,
  upsertAccessoryMaster,
  deleteAccessoryMaster,
  onNotify,
}: ModelMasterConsoleProps) {
  const [subTab, setSubTab] = useState<SubTab>("models");
  const [search, setSearch] = useState("");
  const [division, setDivision] = useState<DivisionFilter>("All");
  const [groupFilter, setGroupFilter] = useState<string>("All");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("All");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [accDivision, setAccDivision] = useState<"All" | "RedWing" | "BigWing">("All");
  const [accKind, setAccKind] = useState<"All" | "std" | "opt">("All");

  const [editing, setEditing] = useState<{ model: ModelMasterEntry; isNew: boolean } | null>(null);
  const [editingColour, setEditingColour] = useState<{ entry: ColourMasterEntry; previousCode?: string } | null>(null);
  const [editingGroup, setEditingGroup] = useState<{ entry: ModelGroupEntry; previousCode?: string } | null>(null);
  const [editingAccessory, setEditingAccessory] = useState<{ entry: AccessoryMasterEntry; previousId?: string } | null>(null);

  // Support deep-link shortcut from Cockpit / Model Details: /admin?model=<code>
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("model")?.trim();
      if (!q) return;
      const needle = q.toLowerCase();
      const found = Object.values(models).find(
        (m) => m.code.toLowerCase() === needle || m.name.toLowerCase() === needle || m.name.toLowerCase().includes(needle)
      );
      if (found) {
        setSubTab("models");
        setEditing({ model: found, isNew: false });
      }
    } catch {
      // ignore query parse errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modelList = useMemo(
    () =>
      Object.values(models).sort((a, b) => {
        if (a.segment !== b.segment) return a.segment.localeCompare(b.segment);
        return a.name.localeCompare(b.name);
      }),
    [models]
  );

  const colourList = useMemo(
    () => Object.values(colours).sort((a, b) => a.name.localeCompare(b.name)),
    [colours]
  );

  const groupList = useMemo(
    () => Object.values(modelGroups).sort((a, b) => a.name.localeCompare(b.name)),
    [modelGroups]
  );

  const accessoryList = useMemo(
    () =>
      Object.values(accessoryMaster).sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "std" ? -1 : 1;
        const sa = typeof a.sortOrder === "number" ? a.sortOrder : Number.MAX_SAFE_INTEGER;
        const sb = typeof b.sortOrder === "number" ? b.sortOrder : Number.MAX_SAFE_INTEGER;
        if (sa !== sb) return sa - sb;
        return a.name.localeCompare(b.name);
      }),
    [accessoryMaster]
  );

  const stats = useMemo(() => {
    const redWing = modelList.filter((m) => m.segment.toLowerCase().includes("red")).length;
    const bigWing = modelList.filter((m) => m.segment.toLowerCase().includes("bigwing")).length;
    const active = modelList.filter((m) => m.active).length;
    const csdPriced = modelList.filter((m) => (m.csdExShowroom || 0) > 0).length;
    return {
      total: modelList.length,
      redWing,
      bigWing,
      active,
      csdPriced,
      simpleColours: colourList.filter((c) => c.active).length,
    };
  }, [modelList, colourList]);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modelList.filter((m) => {
      if (division !== "All") {
        if (division === "RedWing" && !m.segment.toLowerCase().includes("red")) return false;
        if (division === "BigWing" && !m.segment.toLowerCase().includes("bigwing")) return false;
        if (division === "EV" && m.segment.toLowerCase() !== "ev" && !m.cc.toLowerCase().includes("ev")) return false;
      }
      if (groupFilter !== "All" && m.group.toLowerCase() !== groupFilter.toLowerCase()) return false;
      if (activeFilter === "Active" && !m.active) return false;
      if (activeFilter === "Inactive" && m.active) return false;
      if (q) {
        const hay = `${m.code} ${m.name} ${m.group} ${m.segment} ${m.cc} ${(m.colors || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [modelList, search, division, groupFilter, activeFilter]);

  function handleSaveModel(entry: ModelMasterEntry, previousCode?: string) {
    upsertModel(entry, previousCode);
    onNotify(`Model Master saved: ${entry.code} (${entry.name})`);
    setEditing(null);
  }

  function handleDuplicateModel(source: ModelMasterEntry) {
    const copy: ModelMasterEntry = {
      ...structuredClone(source),
      code: `${source.code}_COPY`,
      name: `${source.name} (Copy)`,
    };
    setEditing({ model: copy, isNew: true });
  }

  async function handleDeleteModel(m: ModelMasterEntry) {
    if (!(await uiConfirm(`Delete model "${m.name}" (${m.code}) from Model Master?`, { confirmLabel: "Delete" }))) return;
    deleteModel(m.code);
    onNotify(`Deleted model: ${m.code} (${m.name})`);
  }

  async function handleSimplifyAllModels() {
    if (!(await uiConfirm("Convert long Honda colour names on all models to simple names (Black, White, Grey, Red, Blue, etc.)?", { title: "Simplify Colours", confirmLabel: "Convert All", danger: false }))) {
      return;
    }
    let updatedCount = 0;
    for (const m of modelList) {
      const seen = new Set<string>();
      const simplified: ModelColourDetail[] = [];
      for (const raw of m.colors || []) {
        const s = simplifyColourName(raw);
        const key = s.name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          simplified.push({ name: s.name, hex: s.hex });
        }
      }
      const nextNames = simplified.map((c) => c.name);
      const changed = JSON.stringify(nextNames) !== JSON.stringify(m.colors || []);
      if (changed) {
        upsertModel({ ...m, colors: nextNames, colourDetails: simplified });
        updatedCount++;
      }
    }
    onNotify(`Simplified colours across ${updatedCount} models (and synced to Supabase)!`);
  }

  function handleSaveColour(e: React.FormEvent) {
    e.preventDefault();
    if (!editingColour) return;
    const normalized: ColourMasterEntry = {
      ...editingColour.entry,
      code: editingColour.entry.code.trim().toUpperCase().replace(/\s+/g, "_"),
      name: editingColour.entry.name.trim(),
    };
    if (!normalized.code || !normalized.name) return;
    upsertColour(normalized, editingColour.previousCode);
    onNotify(`Colour saved: ${normalized.name}`);
    setEditingColour(null);
  }

  function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!editingGroup) return;
    const normalized: ModelGroupEntry = {
      ...editingGroup.entry,
      code: editingGroup.entry.code.trim().toUpperCase().replace(/\s+/g, "_"),
      name: editingGroup.entry.name.trim(),
    };
    if (!normalized.code || !normalized.name) return;
    upsertModelGroup(normalized, editingGroup.previousCode);
    onNotify(`Model Group saved: ${normalized.name}`);
    setEditingGroup(null);
  }

  function handleSaveAccessory(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAccessory) return;
    const normId = editingAccessory.entry.id.trim().toLowerCase().replace(/\s+/g, "_");
    const normName = editingAccessory.entry.name.trim();
    const normPart = (editingAccessory.entry.partNo || "").trim().toUpperCase();
    if (!normId || !normName) return;

    // Hard duplicate check on ID and short Code / Part No. (blocks duplicate "SC", etc.)
    const clash = Object.values(accessoryMaster).find((other) => {
      if (editingAccessory.previousId && other.id === editingAccessory.previousId) return false;
      if (other.id.trim().toLowerCase() === normId) return true;
      if (normPart) {
        const otherPart = (other.partNo || "").trim().toUpperCase();
        if (otherPart && otherPart === normPart) return true;
        if (other.id.trim().toUpperCase() === normPart) return true;
      }
      return false;
    });
    if (clash) {
      onNotify(`Blocked: Duplicate code "${normPart || normId.toUpperCase()}" is already used by "${clash.name}".`);
      return;
    }

    // Place newly created accessories at the TOP of their own group (std or opt)
    const sameKind = Object.values(accessoryMaster).filter(
      (a) => a.kind === editingAccessory.entry.kind && a.id !== editingAccessory.previousId
    );
    const minOrder = sameKind.reduce(
      (min, a, idx) => Math.min(min, typeof a.sortOrder === "number" ? a.sortOrder : idx),
      0
    );
    const isNewAcc = !editingAccessory.previousId;
    const prevObj = editingAccessory.previousId ? accessoryMaster[editingAccessory.previousId] : undefined;
    const movedGroup = Boolean(prevObj && prevObj.kind !== editingAccessory.entry.kind);

    const normalized: AccessoryMasterEntry = {
      ...editingAccessory.entry,
      id: normId,
      name: normName,
      partNo: normPart || undefined,
      sortOrder:
        isNewAcc || movedGroup
          ? minOrder - 1
          : editingAccessory.entry.sortOrder,
    };
    upsertAccessoryMaster(normalized, editingAccessory.previousId);
    onNotify(`Accessory saved: ${normalized.name}`);
    setEditingAccessory(null);
  }

  function handleMoveAccessory(target: AccessoryMasterEntry, dir: -1 | 1) {
    const group = accessoryList.filter((a) => a.kind === target.kind);
    const idx = group.findIndex((a) => a.id === target.id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= group.length) return;
    // Normalize clean sequential sortOrder for the group, then swap the two neighbors
    const reordered = [...group];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);
    reordered.forEach((item, i) => {
      const nextOrder = (i + 1) * 10;
      if (item.sortOrder !== nextOrder) {
        upsertAccessoryMaster({ ...item, sortOrder: nextOrder });
      }
    });
    onNotify(`Moved "${target.name}" ${dir === -1 ? "up" : "down"}.`);
  }

  function modelCountForColour(colourName: string): number {
    const key = colourName.trim().toLowerCase();
    return modelList.filter((m) =>
      (m.colors || []).some((c) => {
        const s = simplifyColourName(c).name.toLowerCase();
        return c.toLowerCase() === key || s === key;
      })
    ).length;
  }

  function modelStatsForGroup(groupName: string) {
    const items = modelList.filter((m) => m.group.toLowerCase() === groupName.toLowerCase());
    const prices = items.map((i) => i.exShowroom).filter((n) => n > 0);
    return {
      count: items.length,
      activeCount: items.filter((i) => i.active).length,
      min: prices.length ? Math.min(...prices) : 0,
      max: prices.length ? Math.max(...prices) : 0,
    };
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* KPI Summary Strip */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 10,
        }}
      >
        {[
          { label: "Total Models", value: stats.total, accent: "#0F172A" },
          { label: "RedWing", value: stats.redWing, accent: "#CC0000" },
          { label: "BigWing", value: stats.bigWing, accent: "#1E293B" },
          { label: "Active", value: stats.active, accent: "#15803D" },
          { label: "CSD Priced", value: `${stats.csdPriced}/${stats.total}`, accent: "#B45309" },
          { label: "Simple Colours", value: stats.simpleColours, accent: "#1D4ED8" },
        ].map((kpi) => (
          <div key={kpi.label} className="v2-card" style={{ padding: "10px 14px", display: "grid", gap: 2 }}>
            <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              {kpi.label}
            </span>
            <span className="tabular" style={{ fontSize: "calc(20px * var(--yh-scale))", fontWeight: 800, color: kpi.accent }}>
              {kpi.value}
            </span>
          </div>
        ))}
      </div>

      {/* Main Card */}
      <div className="v2-card" style={{ display: "grid", gap: 12 }}>
        {/* Sub-tab header + Primary Action */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            borderBottom: "1px solid #E2E8F0",
            paddingBottom: 10,
          }}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "models" as const, label: `Models (${modelList.length})` },
              { id: "colours" as const, label: `Simple Colours (${colourList.length})` },
              { id: "groups" as const, label: `Model Groups (${groupList.length})` },
              { id: "accessories" as const, label: `Accessories (${accessoryList.length})` },
            ].map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  style={{
                    height: 30,
                    padding: "0 12px",
                    borderRadius: 7,
                    border: active ? "1px solid #CC0000" : "1px solid #E2E8F0",
                    background: active ? "#FFF5F5" : "#FFFFFF",
                    color: active ? "#CC0000" : "#334155",
                    fontSize: "calc(12px * var(--yh-scale))",
                    fontWeight: active ? 700 : 600,
                    cursor: "pointer",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="btn-modal"
              style={{ height: 30, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 10px" }}
              onClick={() => downloadMasterWorkbook(modelList, accessoryList)}
              title="Download Model Excel (Models & Accessories) with Auto-Filters"
            >
              ↓ Model Excel
            </button>
            <button
              type="button"
              className="btn-modal"
              style={{ height: 30, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 10px", background: "#0f172a", color: "#fff", borderColor: "#0f172a" }}
              onClick={() => setBulkOpen(true)}
              title="Upload Model Excel with AI sanity check & 3 apply modes"
            >
              ↑ Bulk AI Import
            </button>
            {subTab === "models" && (
              <button
                type="button"
                className="btn-modal save"
                style={{ height: 32, fontSize: "calc(12px * var(--yh-scale))", padding: "0 14px" }}
                onClick={() => setEditing({ model: buildBlankModel(modelList.length, groupList[0]?.name || "Scooters"), isNew: true })}
              >
                + Add Model
              </button>
            )}
            {subTab === "colours" && (
              <>
                <button
                  type="button"
                  className="btn-modal"
                  style={{ height: 32, fontSize: "calc(12px * var(--yh-scale))" }}
                  onClick={handleSimplifyAllModels}
                >
                  Simplify All Model Colours
                </button>
                <button
                  type="button"
                  className="btn-modal save"
                  style={{ height: 32, fontSize: "calc(12px * var(--yh-scale))", padding: "0 14px" }}
                  onClick={() =>
                    setEditingColour({
                      entry: { code: "", name: "", hex: "#2563EB", aliases: "", active: true },
                    })
                  }
                >
                  + Add Colour
                </button>
              </>
            )}
            {subTab === "groups" && (
              <button
                type="button"
                className="btn-modal save"
                style={{ height: 32, fontSize: "calc(12px * var(--yh-scale))", padding: "0 14px" }}
                onClick={() =>
                  setEditingGroup({
                    entry: { code: "", name: "", division: "RedWing", quotePrefix: "RWQ", active: true },
                  })
                }
              >
                + Add Group
              </button>
            )}
            {subTab === "accessories" && (
              <button
                type="button"
                className="btn-modal save"
                style={{ height: 32, fontSize: "calc(12px * var(--yh-scale))", padding: "0 14px" }}
                onClick={() =>
                  setEditingAccessory({
                    entry: {
                      id: `acc_${accessoryList.length + 1}`,
                      name: "",
                      partNo: "",
                      kind: "opt",
                      amount: 0,
                      isPriceEditable: true,
                      active: true,
                    },
                  })
                }
              >
                + Add Accessory
              </button>
            )}
          </div>
        </div>

        {/* MODELS SUB-TAB — SINGLE LINE TABLE */}
        {subTab === "models" && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", flex: 1 }}>
                <input
                  className="form-input"
                  style={{ minWidth: 220, maxWidth: 300, height: 32, fontSize: "calc(12.5px * var(--yh-scale))" }}
                  placeholder="Search code, name, CC, colour..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <div style={{ display: "flex", gap: 3, background: "#F1F5F9", padding: 3, borderRadius: 7 }}>
                  {(["All", "RedWing", "BigWing", "EV"] as DivisionFilter[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDivision(d)}
                      style={{
                        border: "none",
                        borderRadius: 5,
                        padding: "4px 9px",
                        fontSize: "calc(11.5px * var(--yh-scale))",
                        fontWeight: 600,
                        cursor: "pointer",
                        background: division === d ? "#FFFFFF" : "transparent",
                        color: division === d ? "#0F172A" : "#64748B",
                        boxShadow: division === d ? "0 1px 2px rgba(15,23,42,0.08)" : "none",
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <select
                  className="form-input"
                  style={{ width: "auto", height: 32, fontSize: "calc(12px * var(--yh-scale))" }}
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                >
                  <option value="All">All Groups</option>
                  {groupList.map((g) => (
                    <option key={g.code} value={g.name}>{g.name}</option>
                  ))}
                </select>

                <select
                  className="form-input"
                  style={{ width: "auto", height: 32, fontSize: "calc(12px * var(--yh-scale))" }}
                  value={activeFilter}
                  onChange={(e) => setActiveFilter(e.target.value as ActiveFilter)}
                >
                  <option value="All">All Status</option>
                  <option value="Active">Active Only</option>
                  <option value="Inactive">Inactive Only</option>
                </select>
              </div>

              <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748B", fontWeight: 600 }}>
                {filteredModels.length} shown
              </span>
            </div>

            {filteredModels.length === 0 ? (
              <div style={{ padding: 28, textAlign: "center", color: "#64748B", border: "1px dashed #CBD5E1", borderRadius: 10, background: "#F8FAFC" }}>
                No models match your search or filters.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="modal-table" style={{ whiteSpace: "nowrap" }}>
                  <thead>
                    <tr>
                      <th
                        style={{
                          position: "sticky",
                          left: 0,
                          zIndex: 4,
                          width: 112,
                          minWidth: 112,
                          maxWidth: 112,
                          background: "#F8FAFC",
                        }}
                      >
                        Code
                      </th>
                      <th
                        style={{
                          position: "sticky",
                          left: 112,
                          zIndex: 4,
                          minWidth: 195,
                          background: "#F8FAFC",
                          boxShadow: "3px 0 6px -3px rgba(15, 23, 42, 0.15)",
                        }}
                      >
                        Model Name
                      </th>
                      <th>Division</th>
                      <th style={{ textAlign: "right" }}>Individual (On-road)</th>
                      <th style={{ textAlign: "right" }}>CSD (On-road)</th>
                      <th style={{ textAlign: "right" }}>Company (On-road)</th>
                      <th style={{ textAlign: "right" }}>BH (On-road)</th>
                      <th>Colours</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredModels.map((m) => {
                      const totals = computeModelTotals(m);
                      const isBigWing = m.segment.toLowerCase().includes("bigwing");
                      const swatches =
                        m.colourDetails && m.colourDetails.length > 0
                          ? m.colourDetails
                          : (m.colors || []).map((name) => ({ name, hex: "#475569" }));
                      return (
                        <tr
                          key={m.code}
                          tabIndex={0}
                          style={{ opacity: m.active ? 1 : 0.6, cursor: "pointer" }}
                          onClick={() => setEditing({ model: m, isNew: false })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setEditing({ model: m, isNew: false });
                            }
                          }}
                          title={`Click or press Enter to edit ${m.name}`}
                        >
                          <td
                            className="tabular"
                            style={{
                              position: "sticky",
                              left: 0,
                              zIndex: 2,
                              width: 112,
                              minWidth: 112,
                              maxWidth: 112,
                              background: "#FFFFFF",
                            }}
                          >
                            <strong>{m.code}</strong>
                          </td>
                          <td
                            style={{
                              position: "sticky",
                              left: 112,
                              zIndex: 2,
                              minWidth: 195,
                              background: "#FFFFFF",
                              fontWeight: 600,
                              color: "#0F172A",
                              boxShadow: "3px 0 6px -3px rgba(15, 23, 42, 0.15)",
                            }}
                          >
                            {m.name}
                          </td>
                          <td>
                            <span
                              style={{
                                fontSize: "calc(10.5px * var(--yh-scale))",
                                fontWeight: 700,
                                padding: "2px 7px",
                                borderRadius: 999,
                                background: isBigWing ? "#0F172A" : "#FFF5F5",
                                color: isBigWing ? "#FFFFFF" : "#CC0000",
                              }}
                            >
                              {m.segment}
                            </span>
                            {isBigWing && (m.waitingPeriodDays || 0) > 0 && (
                              <span
                                title={`Waiting period: ${m.waitingPeriodDays} days`}
                                style={{
                                  marginLeft: 5,
                                  fontSize: "calc(10px * var(--yh-scale))",
                                  fontWeight: 700,
                                  padding: "2px 6px",
                                  borderRadius: 999,
                                  background: "#fef3c7",
                                  color: "#92400e",
                                }}
                              >
                                {m.waitingPeriodDays}d wait
                              </span>
                            )}
                          </td>
                          <td className="tabular" style={{ textAlign: "right", fontWeight: 700, color: "#CC0000" }}>{fmtINR(totals.onRoadInd)}</td>
                          <td className="tabular" style={{ textAlign: "right" }}>
                            {totals.onRoadCsd > 0 ? (
                              <strong style={{ color: "#15803D" }}>{fmtINR(totals.onRoadCsd)}</strong>
                            ) : (
                              <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#B45309", background: "#FEF3C7", padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>—</span>
                            )}
                          </td>
                          <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>{fmtINR(totals.onRoadComp)}</td>
                          <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>{fmtINR(totals.onRoadBh)}</td>
                          <td>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                              {swatches.slice(0, 4).map((c, idx) => (
                                <span
                                  key={`${c.name}-${idx}`}
                                  title={c.name}
                                  style={{ width: 11, height: 11, borderRadius: "50%", background: c.hex, border: "1px solid rgba(0,0,0,0.22)" }}
                                />
                              ))}
                              {swatches.length > 4 && (
                                <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", color: "#64748B", fontWeight: 600 }}>+{swatches.length - 4}</span>
                              )}
                            </div>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className={`stage-pill ${m.active ? "done" : "pending"}`}
                              onClick={() => upsertModel({ ...m, active: !m.active })}
                            >
                              {m.active ? "Yes" : "No"}
                            </button>
                          </td>
                          <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: "inline-flex", gap: 4 }}>
                              <button type="button" className="btn-modal" style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 8px" }} onClick={() => setEditing({ model: m, isNew: false })}>Edit</button>
                              <button type="button" className="btn-modal" style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 7px" }} onClick={() => handleDuplicateModel(m)}>Copy</button>
                              <button type="button" className="btn-modal" style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 7px", color: "#B91C1C" }} onClick={() => handleDeleteModel(m)}>Del</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* SIMPLE COLOURS MASTER (EDITABLE) */}
        {subTab === "colours" && (
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ fontSize: "calc(12.5px * var(--yh-scale))", color: "#475569" }}>
              Use clean everyday colour names (<strong>Black</strong>, <strong>Blue</strong>, <strong>Red</strong>, <strong>Grey</strong>) instead of long brochure names. Click <strong>Simplify All Model Colours</strong> to map all 44 models cleanly.
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="modal-table" style={{ whiteSpace: "nowrap" }}>
                <thead>
                  <tr>
                    <th>Swatch</th>
                    <th>Code</th>
                    <th>Simple Name</th>
                    <th>Hex</th>
                    <th>Covers Official Names</th>
                    <th style={{ textAlign: "right" }}>Models</th>
                    <th>Active</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {colourList.map((c) => (
                    <tr key={c.code} style={{ opacity: c.active ? 1 : 0.6 }}>
                      <td>
                        <span style={{ display: "inline-block", width: 18, height: 18, borderRadius: 4, background: c.hex, border: "1px solid rgba(0,0,0,0.22)", verticalAlign: "middle" }} />
                      </td>
                      <td className="tabular"><strong>{c.code}</strong></td>
                      <td><strong>{c.name}</strong></td>
                      <td className="tabular">{c.hex.toUpperCase()}</td>
                      <td style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748B", maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis" }}>
                        {c.aliases || "—"}
                      </td>
                      <td className="tabular" style={{ textAlign: "right" }}>{modelCountForColour(c.name)}</td>
                      <td>
                        <button type="button" className={`stage-pill ${c.active ? "done" : "pending"}`} onClick={() => upsertColour({ ...c, active: !c.active })}>
                          {c.active ? "Yes" : "No"}
                        </button>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4 }}>
                          <button type="button" className="btn-modal" style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 8px" }} onClick={() => setEditingColour({ entry: structuredClone(c), previousCode: c.code })}>Edit</button>
                          <button
                            type="button"
                            className="btn-modal"
                            style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 7px", color: "#B91C1C" }}
                            onClick={async () => {
                              if (!(await uiConfirm(`Delete colour "${c.name}"?`, { confirmLabel: "Delete" }))) return;
                              deleteColour(c.code);
                              onNotify(`Deleted colour: ${c.name}`);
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
          </div>
        )}

        {/* MODEL GROUPS MASTER (EDITABLE) */}
        {subTab === "groups" && (
          <div style={{ overflowX: "auto" }}>
            <table className="modal-table" style={{ whiteSpace: "nowrap" }}>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Group Name</th>
                  <th>Division</th>
                  <th>Quote Prefix</th>
                  <th style={{ textAlign: "right" }}>Models</th>
                  <th style={{ textAlign: "right" }}>Price Range</th>
                  <th>Active</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {groupList.map((g) => {
                  const st = modelStatsForGroup(g.name);
                  return (
                    <tr key={g.code} style={{ opacity: g.active ? 1 : 0.6 }}>
                      <td className="tabular"><strong>{g.code}</strong></td>
                      <td><strong>{g.name}</strong></td>
                      <td>{g.division}</td>
                      <td className="tabular">{g.quotePrefix || "—"}</td>
                      <td className="tabular" style={{ textAlign: "right" }}>{st.count} ({st.activeCount} active)</td>
                      <td className="tabular" style={{ textAlign: "right" }}>
                        {st.count > 0 ? `${fmtINR(st.min)} – ${fmtINR(st.max)}` : "—"}
                      </td>
                      <td>
                        <button type="button" className={`stage-pill ${g.active ? "done" : "pending"}`} onClick={() => upsertModelGroup({ ...g, active: !g.active })}>
                          {g.active ? "Yes" : "No"}
                        </button>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4 }}>
                          <button type="button" className="btn-modal" style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 8px" }} onClick={() => setEditingGroup({ entry: structuredClone(g), previousCode: g.code })}>Edit</button>
                          <button
                            type="button"
                            className="btn-modal"
                            style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 7px", color: "#B91C1C" }}
                            onClick={async () => {
                              if (!(await uiConfirm(`Delete model group "${g.name}"?`, { confirmLabel: "Delete" }))) return;
                              deleteModelGroup(g.code);
                              onNotify(`Deleted model group: ${g.name}`);
                            }}
                          >
                            Del
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ACCESSORIES MASTER (EDITABLE + REDWING / BIGWING FILTERS) */}
        {subTab === "accessories" && (() => {
          const filteredAcc = accessoryList.filter((a) => {
            const div = a.division || (a.id.startsWith("bw_") ? "BigWing" : "RedWing");
            if (accDivision !== "All" && div !== "Both" && div !== accDivision) return false;
            if (accKind !== "All" && a.kind !== accKind) return false;
            return true;
          });
          return (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ display: "inline-flex", gap: 4 }}>
                {(["All", "RedWing", "BigWing"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`stage-pill ${accDivision === d ? "active" : "pending"}`}
                    onClick={() => setAccDivision(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div style={{ display: "inline-flex", gap: 4 }}>
                {([["All", "All Types"], ["std", "Standard"], ["opt", "Optional"]] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={`stage-pill ${accKind === k ? "active" : "pending"}`}
                    onClick={() => setAccKind(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748b", fontWeight: 600, marginLeft: "auto" }}>
                Showing {filteredAcc.length} of {accessoryList.length}
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
            <table className="modal-table" style={{ whiteSpace: "nowrap" }}>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Accessory Name</th>
                  <th>Division</th>
                  <th>Model Applicability</th>
                  <th>Type</th>
                  <th style={{ textAlign: "right" }}>MRP</th>
                  <th>Price Mode</th>
                  <th>Active</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAcc.map((a) => {
                  const div = a.division || (a.id.startsWith("bw_") ? "BigWing" : "RedWing");
                  const isBw = div === "BigWing";
                  return (
                  <tr key={a.id} style={{ opacity: a.active ? 1 : 0.6 }}>
                    <td className="tabular"><strong>{a.partNo || a.id}</strong></td>
                    <td><strong>{a.name}</strong></td>
                    <td>
                      <span
                        style={{
                          fontSize: "calc(10.5px * var(--yh-scale))",
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: 999,
                          background: isBw ? "#0F172A" : "#FFF5F5",
                          color: isBw ? "#FFFFFF" : "#CC0000",
                        }}
                      >
                        {div}
                      </span>
                    </td>
                    <td style={{ color: "#475569", fontSize: "calc(11.5px * var(--yh-scale))" }}>{a.modelApplicability || "—"}</td>
                    <td>
                      <span className={`stage-pill ${a.kind === "std" ? "done" : "pending"}`}>
                        {a.kind === "std" ? "Standard" : "Optional"}
                      </span>
                    </td>
                    <td className="tabular" style={{ textAlign: "right", fontWeight: 600 }}>{fmtINR(a.amount)}</td>
                    <td>
                      <span style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, padding: "2px 7px", borderRadius: 6, background: a.isPriceEditable ? "#DBEAFE" : "#F1F5F9", color: a.isPriceEditable ? "#1D4ED8" : "#475569" }}>
                        {a.isPriceEditable ? "EDIT" : "FIX"}
                      </span>
                    </td>
                    <td>
                      <button type="button" className={`stage-pill ${a.active ? "done" : "pending"}`} onClick={() => upsertAccessoryMaster({ ...a, active: !a.active })}>
                        {a.active ? "Yes" : "No"}
                      </button>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                        <button
                          type="button"
                          className="btn-modal"
                          title={`Move "${a.name}" up in ${a.kind === "std" ? "Standard" : "Optional"} list`}
                          style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 6px" }}
                          onClick={() => handleMoveAccessory(a, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="btn-modal"
                          title={`Move "${a.name}" down in ${a.kind === "std" ? "Standard" : "Optional"} list`}
                          style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 6px" }}
                          onClick={() => handleMoveAccessory(a, 1)}
                        >
                          ↓
                        </button>
                        <button type="button" className="btn-modal" style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 8px" }} onClick={() => setEditingAccessory({ entry: structuredClone(a), previousId: a.id })}>Edit</button>
                        <button
                          type="button"
                          className="btn-modal"
                          style={{ height: 26, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 7px", color: "#B91C1C" }}
                          onClick={async () => {
                            if (!(await uiConfirm(`Delete accessory "${a.name}"?`, { confirmLabel: "Delete" }))) return;
                            deleteAccessoryMaster(a.id);
                            onNotify(`Deleted accessory: ${a.name}`);
                          }}
                        >
                          Del
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
          );
        })()}
      </div>

      {/* MODEL EDIT MODAL */}
      {editing && (
        <ModelEditModal
          initialModel={editing.model}
          isNew={editing.isNew}
          allModels={modelList}
          colourLibrary={colourList}
          modelGroupList={groupList}
          accessoryList={accessoryList}
          onClose={() => setEditing(null)}
          onSave={handleSaveModel}
          onDuplicate={(m) => handleDuplicateModel(m)}
        />
      )}

      {/* COLOUR ADD/EDIT MODAL */}
      {editingColour && (
        <div className="modal-backdrop" style={{ zIndex: 220 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingColour(null); }}>
          <form onSubmit={handleSaveColour} className="modal-card" style={{ maxWidth: 520 }}>
            <div className="modal-head">
              <div className="modal-title">{editingColour.previousCode ? `Edit Colour · ${editingColour.entry.name}` : "Add Simple Colour"}</div>
              <button type="button" className="modal-close" onClick={() => setEditingColour(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label className="form-label">Code *</label>
                <input
                  className="form-input tabular"
                  required
                  value={editingColour.entry.code}
                  onChange={(e) => setEditingColour({ ...editingColour, entry: { ...editingColour.entry, code: e.target.value } })}
                  placeholder="e.g. MAROON"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Simple Name *</label>
                <input
                  className="form-input"
                  required
                  value={editingColour.entry.name}
                  onChange={(e) => setEditingColour({ ...editingColour, entry: { ...editingColour.entry, name: e.target.value } })}
                  placeholder="e.g. Maroon"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Swatch Color</label>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="color"
                    value={editingColour.entry.hex}
                    onChange={(e) => setEditingColour({ ...editingColour, entry: { ...editingColour.entry, hex: e.target.value } })}
                    style={{ width: 42, height: 36, border: "1px solid #CBD5E1", borderRadius: 6, cursor: "pointer", padding: 2 }}
                  />
                  <input
                    className="form-input tabular"
                    value={editingColour.entry.hex}
                    onChange={(e) => setEditingColour({ ...editingColour, entry: { ...editingColour.entry, hex: e.target.value } })}
                  />
                </div>
              </div>
              <div className="form-field span2">
                <label className="form-label">Covers Official Honda Names (Optional notes)</label>
                <input
                  className="form-input"
                  value={editingColour.entry.aliases || ""}
                  onChange={(e) => setEditingColour({ ...editingColour, entry: { ...editingColour.entry, aliases: e.target.value } })}
                  placeholder="e.g. Pearl Igneous Black, Matte Black"
                />
              </div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748B" }}>Shown as quick-pick chips in Model Edit</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditingColour(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Colour</button>
              </div>
            </div>
          </form>
        </div>
      )}

      <BulkImportModal
        open={bulkOpen}
        models={modelList}
        accessories={accessoryList}
        onClose={() => setBulkOpen(false)}
        onApplied={(updatedModels, updatedAcc, msg) => {
          updatedModels.forEach((m) => upsertModel(m));
          updatedAcc.forEach((a) => upsertAccessoryMaster(a));
          onNotify(msg);
        }}
      />

      {/* MODEL GROUP ADD/EDIT MODAL */}
      {editingGroup && (
        <div className="modal-backdrop" style={{ zIndex: 220 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingGroup(null); }}>
          <form onSubmit={handleSaveGroup} className="modal-card" style={{ maxWidth: 520 }}>
            <div className="modal-head">
              <div className="modal-title">{editingGroup.previousCode ? `Edit Group · ${editingGroup.entry.name}` : "Add Model Group"}</div>
              <button type="button" className="modal-close" onClick={() => setEditingGroup(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label className="form-label">Code *</label>
                <input
                  className="form-input tabular"
                  required
                  value={editingGroup.entry.code}
                  onChange={(e) => setEditingGroup({ ...editingGroup, entry: { ...editingGroup.entry, code: e.target.value } })}
                  placeholder="e.g. CRUISERS"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Group Name *</label>
                <input
                  className="form-input"
                  required
                  value={editingGroup.entry.name}
                  onChange={(e) => setEditingGroup({ ...editingGroup, entry: { ...editingGroup.entry, name: e.target.value } })}
                  placeholder="e.g. Cruisers"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Division</label>
                <select
                  className="form-input"
                  value={editingGroup.entry.division}
                  onChange={(e) => setEditingGroup({ ...editingGroup, entry: { ...editingGroup.entry, division: e.target.value } })}
                >
                  <option value="RedWing">RedWing</option>
                  <option value="BigWing">BigWing</option>
                  <option value="Both">Both</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Quote Prefix</label>
                <input
                  className="form-input tabular"
                  value={editingGroup.entry.quotePrefix || ""}
                  onChange={(e) => setEditingGroup({ ...editingGroup, entry: { ...editingGroup.entry, quotePrefix: e.target.value.toUpperCase() } })}
                  placeholder="e.g. RWQ / BWQ"
                />
              </div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748B" }}>Active groups appear in Model Edit dropdown</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditingGroup(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Group</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ACCESSORY ADD/EDIT MODAL */}
      {editingAccessory && (
        <div className="modal-backdrop" style={{ zIndex: 220 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingAccessory(null); }}>
          <form onSubmit={handleSaveAccessory} className="modal-card" style={{ maxWidth: 540 }}>
            <div className="modal-head">
              <div className="modal-title">{editingAccessory.previousId ? `Edit Accessory · ${editingAccessory.entry.name}` : "Add Accessory"}</div>
              <button type="button" className="modal-close" onClick={() => setEditingAccessory(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label className="form-label">ID *</label>
                <input
                  className="form-input tabular"
                  required
                  value={editingAccessory.entry.id}
                  onChange={(e) => setEditingAccessory({ ...editingAccessory, entry: { ...editingAccessory.entry, id: e.target.value } })}
                  placeholder="e.g. opt_rack"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Accessory Name *</label>
                <input
                  className="form-input"
                  required
                  value={editingAccessory.entry.name}
                  onChange={(e) => setEditingAccessory({ ...editingAccessory, entry: { ...editingAccessory.entry, name: e.target.value } })}
                  placeholder="e.g. Rear Luggage Rack"
                />
              </div>
              <div className="form-field">
                <label className="form-label">OEM Part No</label>
                <input
                  className="form-input tabular"
                  value={editingAccessory.entry.partNo || ""}
                  onChange={(e) => setEditingAccessory({ ...editingAccessory, entry: { ...editingAccessory.entry, partNo: e.target.value } })}
                  placeholder="e.g. 08P70K0N600"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Default Price (₹)</label>
                <input
                  type="number"
                  className="form-input tabular"
                  value={editingAccessory.entry.amount}
                  onChange={(e) => setEditingAccessory({ ...editingAccessory, entry: { ...editingAccessory.entry, amount: Number(e.target.value) || 0 } })}
                />
              </div>
              <div className="form-field">
                <label className="form-label">Type</label>
                <select
                  className="form-input"
                  value={editingAccessory.entry.kind}
                  onChange={(e) => setEditingAccessory({ ...editingAccessory, entry: { ...editingAccessory.entry, kind: e.target.value as "std" | "opt" } })}
                >
                  <option value="std">Standard</option>
                  <option value="opt">Optional</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Price Mode</label>
                <select
                  className="form-input"
                  value={editingAccessory.entry.isPriceEditable ? "edit" : "fix"}
                  onChange={(e) => setEditingAccessory({ ...editingAccessory, entry: { ...editingAccessory.entry, isPriceEditable: e.target.value === "edit" } })}
                >
                  <option value="fix">Fixed Price (FIX)</option>
                  <option value="edit">Editable at Sale (EDIT)</option>
                </select>
              </div>
            </div>
            <div className="modal-foot">
              <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748B" }}>Loaded into models via &ldquo;Load Default CD Kit&rdquo;</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-modal" onClick={() => setEditingAccessory(null)}>Cancel</button>
                <button type="submit" className="btn-modal save">Save Accessory</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
