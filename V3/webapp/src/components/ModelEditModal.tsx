"use client";

import React, { useMemo, useState } from "react";
import type {
  AccessoryMasterEntry,
  ColourMasterEntry,
  ModelAccessorySpec,
  ModelColourDetail,
  ModelGroupEntry,
  ModelMasterEntry,
} from "@/lib/types";
import { CD_OPTIONAL_ACCESSORIES, CD_STANDARD_ACCESSORIES, simplifyColourName } from "@/lib/model-master";

const fmtINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`;

export function computeModelTotals(m: ModelMasterEntry) {
  const tcsAmt = m.tcs === "1%" ? Math.round((Number(m.exShowroom) || 0) * 0.01) : 0;
  const addOns =
    (Number(m.std) || 0) +
    (Number(m.opt) || 0) +
    (Number(m.ew) || 0) +
    (Number(m.ceramic) || 0) +
    (Number(m.rsa) || 0) +
    (Number(m.helmets) || 0) +
    (Number(m.hypo) || 0);
  const base = (Number(m.exShowroom) || 0) + tcsAmt + (Number(m.insurance) || 0) + addOns;
  const csdBase = (Number(m.csdExShowroom) || 0) > 0
    ? (Number(m.csdExShowroom) || 0) + (m.tcs === "1%" ? Math.round((Number(m.csdExShowroom) || 0) * 0.01) : 0) + (Number(m.insurance) || 0) + addOns
    : 0;
  return {
    tcsAmt,
    addOns,
    onRoadInd: base + (Number(m.rtoInd) || 0),
    onRoadCsd: csdBase > 0 ? csdBase + (Number(m.rtoBh) || Number(m.rtoInd) || 0) : 0,
    onRoadComp: base + (Number(m.rtoComp) || 0),
    onRoadBh: base + (Number(m.rtoBh) || 0),
  };
}

interface ModelEditModalProps {
  initialModel: ModelMasterEntry;
  isNew: boolean;
  allModels: ModelMasterEntry[];
  colourLibrary: ColourMasterEntry[];
  modelGroupList: ModelGroupEntry[];
  accessoryList: AccessoryMasterEntry[];
  onClose: () => void;
  onSave: (model: ModelMasterEntry, previousCode?: string) => void;
  onDuplicate?: (model: ModelMasterEntry) => void;
}

const sectionTitleStyle: React.CSSProperties = {
  fontSize: "calc(12px * var(--yh-scale))",
  fontWeight: 800,
  color: "#0F172A",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  paddingBottom: 6,
  borderBottom: "1px solid #E2E8F0",
  marginBottom: 10,
};

export function ModelEditModal({
  initialModel,
  isNew,
  allModels,
  colourLibrary,
  modelGroupList,
  accessoryList,
  onClose,
  onSave,
  onDuplicate,
}: ModelEditModalProps) {
  const originalCode = isNew ? undefined : initialModel.code;

  const [draft, setDraft] = useState<ModelMasterEntry>(() => {
    const cloned = structuredClone(initialModel);
    if (!cloned.colourDetails || cloned.colourDetails.length === 0) {
      cloned.colourDetails = (cloned.colors || []).map((name) => ({ name, hex: "#475569" }));
    }
    if (!cloned.mappedAccessories) {
      cloned.mappedAccessories = [];
    }
    return cloned;
  });

  const [colourSearch, setColourSearch] = useState("");
  const [newColourName, setNewColourName] = useState("");
  const [newColourHex, setNewColourHex] = useState("#CC0000");
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => computeModelTotals(draft), [draft]);

  const sharedColours = useMemo(() => {
    const activeLib = colourLibrary.filter((c) => c.active);
    if (activeLib.length > 0) {
      return activeLib.map((c) => ({ name: c.name, hex: c.hex }));
    }
    const map = new Map<string, ModelColourDetail>();
    for (const m of allModels) {
      for (const c of m.colourDetails || []) {
        const key = c.name.trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, { name: c.name, hex: c.hex });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [colourLibrary, allModels]);

  const colourDetails = draft.colourDetails || [];
  const filteredColourDetails = colourDetails
    .map((c, idx) => ({ c, idx }))
    .filter(({ c }) =>
      colourSearch.trim() ? c.name.toLowerCase().includes(colourSearch.trim().toLowerCase()) : true
    );

  function patch(partial: Partial<ModelMasterEntry>) {
    setDraft((prev) => ({ ...prev, ...partial }));
    setError(null);
  }

  function addColour(detail: ModelColourDetail) {
    const trimmed = detail.name.trim();
    if (!trimmed) return;
    if (colourDetails.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    const nextDetails = [...colourDetails, { name: trimmed, hex: detail.hex || "#475569" }];
    patch({ colourDetails: nextDetails, colors: nextDetails.map((c) => c.name) });
  }

  function updateColour(idx: number, partial: Partial<ModelColourDetail>) {
    const nextDetails = colourDetails.map((c, i) => (i === idx ? { ...c, ...partial } : c));
    patch({ colourDetails: nextDetails, colors: nextDetails.map((c) => c.name) });
  }

  function removeColour(idx: number) {
    const nextDetails = colourDetails.filter((_, i) => i !== idx);
    patch({ colourDetails: nextDetails, colors: nextDetails.map((c) => c.name) });
  }

  function addAccessory() {
    const next: ModelAccessorySpec[] = [
      ...(draft.mappedAccessories || []),
      {
        id: `acc_${Date.now()}`,
        name: "New Accessory",
        partNo: "",
        productType: "utility",
        amount: 0,
        isStandard: false,
        isPriceEditable: false,
      },
    ];
    patch({ mappedAccessories: next });
  }

  function loadDefaultCdKit() {
    const activeMaster = accessoryList.filter((a) => a.active);
    const defaults: ModelAccessorySpec[] =
      activeMaster.length > 0
        ? activeMaster.map((a) => ({
            id: a.id,
            name: a.name,
            partNo: a.partNo,
            productType: a.kind === "std" ? "safety and protection" : "utility",
            amount: a.amount,
            isStandard: a.kind === "std",
            isPriceEditable: a.isPriceEditable,
          }))
        : [
            ...CD_STANDARD_ACCESSORIES.map((a) => ({
              id: a.id,
              name: a.name,
              productType: "safety and protection",
              amount: a.amount,
              isStandard: true,
              isPriceEditable: false,
            })),
            ...CD_OPTIONAL_ACCESSORIES.slice(0, 6).map((a) => ({
              id: a.id,
              name: a.name,
              productType: "utility",
              amount: a.amount,
              isStandard: false,
              isPriceEditable: true,
            })),
          ];
    patch({ mappedAccessories: defaults });
  }

  function simplifyThisModelColours() {
    const seen = new Set<string>();
    const simplified: ModelColourDetail[] = [];
    for (const c of colourDetails) {
      const s = simplifyColourName(c.name);
      const key = s.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        simplified.push({ name: s.name, hex: s.hex });
      }
    }
    patch({ colourDetails: simplified, colors: simplified.map((c) => c.name) });
  }

  function updateAccessory(idx: number, partial: Partial<ModelAccessorySpec>) {
    const next = (draft.mappedAccessories || []).map((a, i) => (i === idx ? { ...a, ...partial } : a));
    patch({ mappedAccessories: next });
  }

  function removeAccessory(idx: number) {
    const next = (draft.mappedAccessories || []).filter((_, i) => i !== idx);
    patch({ mappedAccessories: next });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = draft.code.trim();
    const name = draft.name.trim();
    if (!code || !name) {
      setError("Model Code and Model Name are required.");
      return;
    }
    const normalized: ModelMasterEntry = {
      ...draft,
      code,
      name,
      cc: draft.ccDisplacement ? `${draft.ccDisplacement} cc` : draft.cc,
      colors: (draft.colourDetails || []).map((c) => c.name.trim()).filter(Boolean),
      onRoadPrice: draft.onRoadPrice && draft.onRoadPrice > 0 ? draft.onRoadPrice : totals.onRoadInd,
    };
    onSave(normalized, originalCode);
  }

  const isBigWing = draft.segment.toLowerCase().includes("bigwing");

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 220, padding: 16 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-card"
        style={{
          maxWidth: 1080,
          width: "100%",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          className="modal-head"
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #E2E8F0",
            background: "#FFFFFF",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="modal-title" style={{ fontSize: "calc(16px * var(--yh-scale))" }}>
              {isNew ? "Add Model" : `Edit Model · ${draft.name || draft.code}`}
            </span>
            <span
              style={{
                fontSize: "calc(11px * var(--yh-scale))",
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 999,
                background: isBigWing ? "#0F172A" : "#FFF5F5",
                color: isBigWing ? "#FFFFFF" : "#CC0000",
                border: isBigWing ? "1px solid #0F172A" : "1px solid #FECACA",
              }}
            >
              {draft.segment || "RedWing"}
            </span>
            <span
              className="tabular"
              style={{
                fontSize: "calc(11px * var(--yh-scale))",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: 6,
                background: "#F1F5F9",
                color: "#334155",
              }}
            >
              {draft.code || "NEW"}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className={`stage-pill ${draft.active ? "done" : "pending"}`}
              onClick={() => patch({ active: !draft.active })}
              style={{ cursor: "pointer" }}
            >
              {draft.active ? "● Active" : "○ Inactive"}
            </button>
            <button type="button" className="modal-close" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              margin: "10px 20px 0",
              padding: "8px 12px",
              borderRadius: 8,
              background: "#FEF2F2",
              border: "1px solid #FCA5A5",
              color: "#B91C1C",
              fontSize: "calc(12.5px * var(--yh-scale))",
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {/* Single Scrollable Form + Sticky Live Summary */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) 275px",
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
          }}
        >
          <div style={{ padding: 20, overflowY: "auto", minHeight: 0, display: "grid", gap: 22 }}>
            {/* 1. Model Details */}
            <section>
              <div style={sectionTitleStyle}>1. Model Details</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr 1fr 1fr 0.9fr", gap: 10 }}>
                <div className="form-field">
                  <label className="form-label">Code *</label>
                  <input
                    className="form-input tabular"
                    value={draft.code}
                    onChange={(e) => patch({ code: e.target.value.toUpperCase() })}
                    placeholder="CB350RS"
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Model Name *</label>
                  <input
                    className="form-input"
                    value={draft.name}
                    onChange={(e) => patch({ name: e.target.value })}
                    placeholder="CB350RS"
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Group</label>
                  <select
                    className="form-input"
                    value={draft.group}
                    onChange={(e) => patch({ group: e.target.value })}
                  >
                    {modelGroupList
                      .filter((g) => g.active)
                      .map((g) => (
                        <option key={g.code} value={g.name}>
                          {g.name}
                        </option>
                      ))}
                    {draft.group && !modelGroupList.some((g) => g.active && g.name === draft.group) && (
                      <option value={draft.group}>{draft.group}</option>
                    )}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Division</label>
                  <select
                    className="form-input"
                    value={draft.segment}
                    onChange={(e) => patch({ segment: e.target.value })}
                  >
                    <option value="RedWing">RedWing</option>
                    <option value="BigWing">BigWing</option>
                    <option value="EV">EV</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Engine CC</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.ccDisplacement ?? (Number.parseInt(draft.cc, 10) || "")}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      patch({
                        ccDisplacement: val || undefined,
                        cc: val > 0 ? `${val} cc` : "EV",
                      });
                    }}
                    placeholder="125"
                  />
                </div>
                {isBigWing && (
                  <div className="form-field">
                    <label className="form-label">Waiting Period (Days, Optional)</label>
                    <input
                      type="number"
                      min={0}
                      className="form-input tabular"
                      value={draft.waitingPeriodDays ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const val = raw === "" ? undefined : Math.max(0, Math.floor(Number(raw) || 0));
                        patch({ waitingPeriodDays: val });
                      }}
                      placeholder="e.g. 30 (blank/0 = ready stock)"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* 2. Pricing & On-Road Breakdown */}
            <section>
              <div style={sectionTitleStyle}>2. Pricing, RTO &amp; Add-ons</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
                <div className="form-field">
                  <label className="form-label">Ex-Showroom (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.exShowroom}
                    onChange={(e) => patch({ exShowroom: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>CSD Ex-Showroom</span>
                    {!(draft.csdExShowroom && draft.csdExShowroom > 0) && (
                      <span style={{ fontSize: "calc(9.5px * var(--yh-scale))", fontWeight: 700, color: "#B45309", background: "#FEF3C7", padding: "1px 4px", borderRadius: 4 }}>
                        Placeholder
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.csdExShowroom ?? 0}
                    onChange={(e) => patch({ csdExShowroom: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">TCS</label>
                  <select
                    className="form-input"
                    value={draft.tcs === "1%" ? "1%" : "NA"}
                    onChange={(e) => patch({ tcs: e.target.value })}
                  >
                    <option value="NA">NA (₹0)</option>
                    <option value="1%">1% ({fmtINR(Math.round((Number(draft.exShowroom) || 0) * 0.01))})</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Insurance (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.insurance}
                    onChange={(e) => patch({ insurance: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">RTO Individual (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.rtoInd}
                    onChange={(e) => patch({ rtoInd: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">RTO Company (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.rtoComp}
                    onChange={(e) => patch({ rtoComp: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">RTO BH Series (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.rtoBh}
                    onChange={(e) => patch({ rtoBh: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Standard Acc (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.std}
                    onChange={(e) => patch({ std: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Optional Acc (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.opt}
                    onChange={(e) => patch({ opt: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Ext. Warranty (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.ew}
                    onChange={(e) => patch({ ew: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Ceramic Coating (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.ceramic}
                    onChange={(e) => patch({ ceramic: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">RSA (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.rsa}
                    onChange={(e) => patch({ rsa: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Helmets (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.helmets}
                    onChange={(e) => patch({ helmets: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Hypothecation (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.hypo}
                    onChange={(e) => patch({ hypo: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field" style={{ gridColumn: "span 2" }}>
                  <label className="form-label">On-Road Override (Optional · Auto: {fmtINR(totals.onRoadInd)})</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type="number"
                      className="form-input tabular"
                      value={draft.onRoadPrice ?? ""}
                      placeholder={String(totals.onRoadInd)}
                      onChange={(e) =>
                        patch({ onRoadPrice: e.target.value === "" ? undefined : Number(e.target.value) || 0 })
                      }
                    />
                    <button
                      type="button"
                      className="btn-modal"
                      style={{ height: 36, fontSize: "calc(11.5px * var(--yh-scale))", whiteSpace: "nowrap" }}
                      onClick={() => patch({ onRoadPrice: totals.onRoadInd })}
                    >
                      Sync
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Finance & EMI */}
            <section>
              <div style={sectionTitleStyle}>3. Finance &amp; EMI</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
                <div className="form-field">
                  <label className="form-label">Downpayment (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.downpayment}
                    onChange={(e) => patch({ downpayment: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">EMI 24 Months (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.emi24}
                    onChange={(e) => patch({ emi24: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">EMI 36 Months (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.emi36}
                    onChange={(e) => patch({ emi36: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">EMI 48 Months (₹)</label>
                  <input
                    type="number"
                    className="form-input tabular"
                    value={draft.emi48}
                    onChange={(e) => patch({ emi48: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
            </section>

            {/* 4. Colours */}
            <section>
              <div style={{ ...sectionTitleStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span>4. Colours ({colourDetails.length})</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6, textTransform: "none", letterSpacing: 0 }}>
                  <button
                    type="button"
                    className="btn-modal"
                    style={{ height: 26, fontSize: "calc(11px * var(--yh-scale))", padding: "0 8px" }}
                    onClick={simplifyThisModelColours}
                    title="Convert long Honda names to simple colours like Black, Blue, Red"
                  >
                    Simplify Names
                  </button>
                  <input
                    className="form-input"
                    style={{ height: 26, width: 170, fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 400 }}
                    placeholder="Filter colours..."
                    value={colourSearch}
                    onChange={(e) => setColourSearch(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "34px 1fr auto", gap: 8, marginBottom: 10, alignItems: "center" }}>
                <input
                  type="color"
                  value={newColourHex}
                  onChange={(e) => setNewColourHex(e.target.value)}
                  style={{ width: 34, height: 34, border: "1px solid #CBD5E1", borderRadius: 6, cursor: "pointer", padding: 2 }}
                />
                <input
                  className="form-input"
                  style={{ height: 34 }}
                  placeholder="Add colour name (e.g. Pearl Igneous Black)"
                  value={newColourName}
                  onChange={(e) => setNewColourName(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-modal save"
                  style={{ height: 34, fontSize: "calc(12px * var(--yh-scale))" }}
                  onClick={() => {
                    addColour({ name: newColourName, hex: newColourHex });
                    setNewColourName("");
                  }}
                >
                  + Add Colour
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 6 }}>
                {filteredColourDetails.map(({ c, idx }) => (
                  <div
                    key={`${c.name}-${idx}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "5px 6px",
                      borderRadius: 7,
                      border: "1px solid #E2E8F0",
                      background: "#FFFFFF",
                    }}
                  >
                    <input
                      type="color"
                      value={c.hex || "#475569"}
                      onChange={(e) => updateColour(idx, { hex: e.target.value })}
                      style={{ width: 24, height: 24, border: "1px solid #CBD5E1", borderRadius: 4, cursor: "pointer", padding: 1, flexShrink: 0 }}
                    />
                    <input
                      className="form-input"
                      style={{ height: 26, fontSize: "calc(12px * var(--yh-scale))", padding: "0 6px", flex: 1, minWidth: 0 }}
                      value={c.name}
                      onChange={(e) => updateColour(idx, { name: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => removeColour(idx)}
                      style={{ border: "none", background: "transparent", color: "#B91C1C", fontWeight: 700, cursor: "pointer", padding: "0 4px" }}
                      title="Remove colour"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              {sharedColours.length > 0 && (
                <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 5, maxHeight: 68, overflowY: "auto" }}>
                  {sharedColours
                    .filter((sc) => !colourDetails.some((c) => c.name.toLowerCase() === sc.name.toLowerCase()))
                    .slice(0, 24)
                    .map((sc) => (
                      <button
                        key={sc.name}
                        type="button"
                        onClick={() => addColour(sc)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "2px 7px",
                          borderRadius: 999,
                          border: "1px solid #E2E8F0",
                          background: "#F8FAFC",
                          fontSize: "calc(10.5px * var(--yh-scale))",
                          color: "#334155",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: sc.hex, border: "1px solid rgba(0,0,0,0.2)" }} />
                        + {sc.name}
                      </button>
                    ))}
                </div>
              )}
            </section>

            {/* 5. Mapped Accessories */}
            <section>
              <div style={{ ...sectionTitleStyle, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>5. Mapped Accessories ({(draft.mappedAccessories || []).length})</span>
                <div style={{ display: "flex", gap: 6, textTransform: "none", letterSpacing: 0 }}>
                  <button
                    type="button"
                    className="btn-modal"
                    style={{ height: 26, fontSize: "calc(11px * var(--yh-scale))", padding: "0 8px" }}
                    onClick={loadDefaultCdKit}
                  >
                    Load Default CD Kit
                  </button>
                  <button
                    type="button"
                    className="btn-modal save"
                    style={{ height: 26, fontSize: "calc(11px * var(--yh-scale))", padding: "0 8px" }}
                    onClick={addAccessory}
                  >
                    + Add Accessory
                  </button>
                </div>
              </div>

              {(draft.mappedAccessories || []).length === 0 ? (
                <div style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#64748B", padding: "8px 0" }}>
                  No custom overrides — bookings use default CD-Form Accessories (4 Standard + 19 Optional).
                </div>
              ) : (
                <div style={{ display: "grid", gap: 6 }}>
                  {(draft.mappedAccessories || []).map((acc, idx) => (
                    <div
                      key={acc.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.5fr 1fr 86px auto auto auto",
                        gap: 6,
                        alignItems: "center",
                      }}
                    >
                      <input
                        className="form-input"
                        style={{ height: 30, fontSize: "calc(12px * var(--yh-scale))" }}
                        value={acc.name}
                        placeholder="Accessory name"
                        onChange={(e) => updateAccessory(idx, { name: e.target.value })}
                      />
                      <input
                        className="form-input tabular"
                        style={{ height: 30, fontSize: "calc(11.5px * var(--yh-scale))" }}
                        value={acc.partNo || ""}
                        placeholder="OEM Part No"
                        onChange={(e) => updateAccessory(idx, { partNo: e.target.value })}
                      />
                      <input
                        type="number"
                        className="form-input tabular"
                        style={{ height: 30, fontSize: "calc(12px * var(--yh-scale))" }}
                        value={acc.amount}
                        onChange={(e) => updateAccessory(idx, { amount: Number(e.target.value) || 0 })}
                      />
                      <button
                        type="button"
                        className={`stage-pill ${acc.isStandard ? "done" : "pending"}`}
                        style={{ cursor: "pointer", fontSize: "calc(10.5px * var(--yh-scale))" }}
                        onClick={() => updateAccessory(idx, { isStandard: !acc.isStandard })}
                      >
                        {acc.isStandard ? "STD" : "OPT"}
                      </button>
                      <button
                        type="button"
                        className="stage-pill"
                        style={{
                          cursor: "pointer",
                          fontSize: "calc(10.5px * var(--yh-scale))",
                          background: acc.isPriceEditable ? "#DBEAFE" : "#F1F5F9",
                          color: acc.isPriceEditable ? "#1D4ED8" : "#475569",
                        }}
                        onClick={() => updateAccessory(idx, { isPriceEditable: !acc.isPriceEditable })}
                      >
                        {acc.isPriceEditable ? "EDIT" : "FIX"}
                      </button>
                      <button
                        type="button"
                        className="btn-modal"
                        style={{ height: 28, padding: "0 7px", color: "#B91C1C" }}
                        onClick={() => removeAccessory(idx)}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Sticky Live Summary Sidebar (Numbers Only, No Images) */}
          <aside
            style={{
              borderLeft: "1px solid #E2E8F0",
              background: "#F8FAFC",
              padding: 16,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div
              style={{
                borderRadius: 10,
                background: "#FFFFFF",
                border: "1px solid #E2E8F0",
                padding: 12,
                display: "grid",
                gap: 7,
              }}
            >
              <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Live On-Road Calculator
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12.5px * var(--yh-scale))" }}>
                <span style={{ color: "#475569" }}>Ex-Showroom</span>
                <strong className="tabular">{fmtINR(draft.exShowroom)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#64748B" }}>TCS ({draft.tcs})</span>
                <span className="tabular">{fmtINR(totals.tcsAmt)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#64748B" }}>Insurance</span>
                <span className="tabular">{fmtINR(draft.insurance)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#64748B" }}>Add-ons &amp; EW</span>
                <span className="tabular">{fmtINR(totals.addOns)}</span>
              </div>
              <div style={{ borderTop: "1px dashed #CBD5E1", margin: "2px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(13.5px * var(--yh-scale))", color: "#CC0000" }}>
                <strong>Individual</strong>
                <strong className="tabular">{fmtINR(totals.onRoadInd)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#475569" }}>Company</span>
                <span className="tabular" style={{ fontWeight: 600 }}>{fmtINR(totals.onRoadComp)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#475569" }}>BH Series</span>
                <span className="tabular" style={{ fontWeight: 600 }}>{fmtINR(totals.onRoadBh)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))", paddingTop: 4, borderTop: "1px dashed #CBD5E1" }}>
                <span style={{ color: "#475569" }}>CSD Ex-Show.</span>
                <span className="tabular" style={{ fontWeight: 700, color: (draft.csdExShowroom || 0) > 0 ? "#15803D" : "#B45309" }}>
                  {(draft.csdExShowroom || 0) > 0 ? fmtINR(draft.csdExShowroom || 0) : "Placeholder"}
                </span>
              </div>
            </div>

            <div
              style={{
                borderRadius: 10,
                background: "#FFFFFF",
                border: "1px solid #E2E8F0",
                padding: 12,
                display: "grid",
                gap: 6,
              }}
            >
              <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Finance Snapshot
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#64748B" }}>Downpayment</span>
                <strong className="tabular">{fmtINR(draft.downpayment)}</strong>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginTop: 2 }}>
                {[
                  { label: "24m", val: draft.emi24 },
                  { label: "36m", val: draft.emi36 },
                  { label: "48m", val: draft.emi48 },
                ].map((e) => (
                  <div
                    key={e.label}
                    style={{
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      borderRadius: 6,
                      padding: "5px 4px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "calc(10px * var(--yh-scale))", color: "#64748B" }}>{e.label}</div>
                    <div className="tabular" style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700 }}>
                      {fmtINR(e.val)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                borderRadius: 10,
                background: "#FFFFFF",
                border: "1px solid #E2E8F0",
                padding: 12,
                display: "grid",
                gap: 6,
              }}
            >
              <div style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Summary
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#64748B" }}>Colours</span>
                <strong className="tabular">{colourDetails.length}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "calc(12px * var(--yh-scale))" }}>
                <span style={{ color: "#64748B" }}>Custom Acc.</span>
                <strong className="tabular">{(draft.mappedAccessories || []).length}</strong>
              </div>
            </div>
          </aside>
        </div>

        {/* Footer */}
        <div
          className="modal-foot"
          style={{
            padding: "12px 20px",
            borderTop: "1px solid #E2E8F0",
            background: "#FFFFFF",
          }}
        >
          <div>
            {!isNew && onDuplicate && (
              <button type="button" className="btn-modal" onClick={() => onDuplicate(draft)}>
                Duplicate Model
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn-modal" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-modal save">
              {isNew ? "Create Model" : "Save Model"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
