"use client";

import React, { useRef, useState } from "react";
import * as XLSX from "xlsx";
import type { AccessoryMasterEntry, ModelMasterEntry } from "@/lib/types";

interface BulkDiffRow {
  id: string;
  sheet: "Models" | "Accessories";
  code: string;
  field: string;
  currentVal: string;
  newVal: string;
  kind: "new" | "delta" | "change";
  severity: "ok" | "warn" | "error";
  note: string;
  suggestedVal?: string;
}

type ImportMode = "delta" | "overwrite" | "pick";

interface Props {
  open: boolean;
  models: ModelMasterEntry[];
  accessories: AccessoryMasterEntry[];
  onClose: () => void;
  onApplied: (updatedModels: ModelMasterEntry[], updatedAcc: AccessoryMasterEntry[], msg: string) => void;
}

const MODEL_FIELDS: Array<[keyof ModelMasterEntry, string]> = [
  ["name", "Name"],
  ["segment", "Division"],
  ["group", "Group"],
  ["cc", "CC"],
  ["exShowroom", "Ex-Showroom"],
  ["csdExShowroom", "CSD Ex"],
  ["rtoInd", "RTO Ind"],
  ["rtoComp", "RTO Comp"],
  ["rtoBh", "RTO BH"],
  ["insurance", "Insurance"],
  ["ew", "EW"],
  ["std", "Std Acc"],
  ["opt", "Opt Acc"],
  ["rsa", "RSA"],
  ["servCharges", "Serv Chg"],
  ["helmets", "Helmets"],
  ["ceramic", "Ceramic"],
  ["hypo", "Hypo"],
  ["onRoadPrice", "On-Road Final"],
  ["waitingPeriodDays", "Waiting Days"],
];

const NUMERIC_MODEL_FIELDS = new Set<string>([
  "exShowroom", "csdExShowroom", "rtoInd", "rtoComp", "rtoBh",
  "insurance", "ew", "std", "opt", "rsa", "servCharges",
  "helmets", "ceramic", "hypo", "onRoadPrice", "waitingPeriodDays",
]);

export function downloadMasterWorkbook(_models: ModelMasterEntry[], _accessories: AccessoryMasterEntry[]) {
  const a = document.createElement("a");
  a.href = `/api/v2/models/export-excel?t=${Date.now()}`;
  a.download = "Model-Excel.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function BulkImportModal({ open, models, accessories, onClose, onApplied }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [diffs, setDiffs] = useState<BulkDiffRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<ImportMode>("delta");
  const [validating, setValidating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [aiActive, setAiActive] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setValidating(true);
    setError("");
    setFileName(file.name);

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });

      const modelMap = new Map(models.map((m) => [m.code.toUpperCase(), m]));
      const accMap = new Map(accessories.map((a) => [a.id.toLowerCase(), a]));
      const accByCode = new Map(
        accessories.filter((a) => a.partNo).map((a) => [String(a.partNo).toUpperCase(), a])
      );

      const rawDiffs: BulkDiffRow[] = [];

      // Parse Sheet 1: Models
      const mSheet = wb.Sheets["Models"];
      if (mSheet) {
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(mSheet, { defval: "" });
        const seen = new Set<string>();
        rows.forEach((row, idx) => {
          const code = String(row["Code"] || "").trim().toUpperCase();
          if (!code) return;
          if (seen.has(code)) {
            rawDiffs.push({
              id: `m_dup_${code}_${idx}`,
              sheet: "Models",
              code,
              field: "code",
              currentVal: code,
              newVal: code,
              kind: "change",
              severity: "error",
              note: "Duplicate Code in sheet",
            });
            return;
          }
          seen.add(code);
          const cur = modelMap.get(code);
          if (!cur) {
            rawDiffs.push({
              id: `m_new_${code}`,
              sheet: "Models",
              code,
              field: "name",
              currentVal: "",
              newVal: String(row["Name"] || code).trim(),
              kind: "new",
              severity: row["Name"] ? "ok" : "error",
              note: row["Name"] ? "New model" : "Missing model Name",
            });
          } else {
            for (const [k, label] of MODEL_FIELDS) {
              if (!(label in row)) continue;
              const rawVal = row[label];
              if (rawVal === "" || rawVal === null || rawVal === undefined) continue;
              const curVal = cur[k] === undefined || cur[k] === null ? "" : String(cur[k]);
              const nextVal = String(rawVal).trim();
              if (curVal !== nextVal) {
                rawDiffs.push({
                  id: `m_${code}_${k}`,
                  sheet: "Models",
                  code,
                  field: String(k),
                  currentVal: curVal,
                  newVal: nextVal,
                  kind: curVal === "" || curVal === "0" ? "delta" : "change",
                  severity: "ok",
                  note: "",
                });
              }
            }
            if ("Colors" in row && String(row["Colors"]).trim()) {
              const curCols = (cur.colors || []).join(", ");
              const nextCols = String(row["Colors"])
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .join(", ");
              if (curCols.toLowerCase() !== nextCols.toLowerCase()) {
                rawDiffs.push({
                  id: `m_${code}_colors`,
                  sheet: "Models",
                  code,
                  field: "colors",
                  currentVal: curCols,
                  newVal: nextCols,
                  kind: curCols ? "change" : "delta",
                  severity: "ok",
                  note: "",
                });
              }
            }
          }
        });
      }

      // Parse Sheet 2: Accessories
      const aSheet = wb.Sheets["Accessories"];
      if (aSheet) {
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(aSheet, { defval: "" });
        rows.forEach((row) => {
          const code = String(row["Code"] || row["ID"] || "").trim();
          if (!code) return;
          const idKey = String(row["ID"] || "").trim().toLowerCase();
          const cur = (idKey && accMap.get(idKey)) || accByCode.get(code.toUpperCase());
          if (!cur) {
            rawDiffs.push({
              id: `a_new_${code}`,
              sheet: "Accessories",
              code,
              field: "name",
              currentVal: "",
              newVal: String(row["Name"] || code).trim(),
              kind: "new",
              severity: "ok",
              note: "New accessory",
            });
          } else {
            const checks: Array<[string, string, string]> = [
              ["name", cur.name, String(row["Name"] || "").trim()],
              ["amount", String(cur.amount), String(row["MRP"] ?? "").trim()],
              ["kind", cur.kind === "std" ? "Standard" : "Optional", String(row["Type"] || "").trim()],
              ["modelApplicability", cur.modelApplicability || "", String(row["Model Applicability"] || "").trim()],
            ];
            for (const [f, cv, nv] of checks) {
              if (!nv || cv === nv) continue;
              rawDiffs.push({
                id: `a_${cur.id}_${f}`,
                sheet: "Accessories",
                code: cur.partNo || cur.id,
                field: f,
                currentVal: cv,
                newVal: nv,
                kind: cv ? "change" : "delta",
                severity: "ok",
                note: "",
              });
            }
          }
        });
      }

      if (rawDiffs.length === 0) {
        setDiffs([]);
        setSelectedIds(new Set());
        setError("No differences found — uploaded sheet already matches live data!");
        return;
      }

      // Run rule + Gemini AI sanity check
      const res = await fetch("/api/v2/models/bulk-validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diffs: rawDiffs }),
      });
      const vData = (await res.json()) as { ok?: boolean; aiActive?: boolean; diffs?: BulkDiffRow[] };
      const finalDiffs = vData.diffs || rawDiffs;
      setAiActive(Boolean(vData.aiActive));
      setDiffs(finalDiffs);
      setSelectedIds(new Set(finalDiffs.filter((d) => d.severity !== "error").map((d) => d.id)));
    } catch {
      setError("Could not read that Excel file. Please use the downloaded .xlsx template.");
    } finally {
      setValidating(false);
    }
  }

  function acceptSuggestion(id: string) {
    setDiffs((prev) =>
      prev.map((d) =>
        d.id === id && d.suggestedVal
          ? { ...d, newVal: d.suggestedVal, suggestedVal: undefined, severity: "ok", note: "AI fix applied ✓" }
          : d
      )
    );
  }

  const applicableDiffs = diffs.filter((d) => {
    if (d.severity === "error") return false;
    if (mode === "delta") return d.kind === "new" || d.kind === "delta";
    if (mode === "pick") return selectedIds.has(d.id);
    return true;
  });

  async function handleApply() {
    if (applicableDiffs.length === 0) return;
    setApplying(true);
    setError("");
    try {
      const mMap = new Map(models.map((m) => [m.code.toUpperCase(), { ...m }]));
      const touchedModels = new Set<string>();
      const aMap = new Map(accessories.map((a) => [a.id, { ...a }]));
      const aByCode = new Map(
        accessories.filter((a) => a.partNo).map((a) => [String(a.partNo).toUpperCase(), a.id])
      );
      const touchedAcc = new Set<string>();

      for (const d of applicableDiffs) {
        if (d.sheet === "Models") {
          const code = d.code.toUpperCase();
          const cur = mMap.get(code);
          if (!cur) continue;
          if (d.field === "colors") {
            cur.colors = d.newVal.split(",").map((s) => s.trim()).filter(Boolean);
          } else if (NUMERIC_MODEL_FIELDS.has(d.field)) {
            (cur as Record<string, unknown>)[d.field] = Number(d.newVal) || 0;
          } else {
            (cur as Record<string, unknown>)[d.field] = d.newVal;
          }
          mMap.set(code, cur);
          touchedModels.add(code);
        } else {
          const id = aByCode.get(d.code.toUpperCase()) || d.code;
          const cur = aMap.get(id);
          if (!cur) continue;
          if (d.field === "amount") cur.amount = Number(d.newVal) || 0;
          else if (d.field === "kind") cur.kind = d.newVal.toLowerCase().startsWith("std") ? "std" : "opt";
          else if (d.field === "name") cur.name = d.newVal;
          else if (d.field === "modelApplicability") cur.modelApplicability = d.newVal;
          aMap.set(id, cur);
          touchedAcc.add(id);
        }
      }

      const changedModels = [...touchedModels].map((c) => mMap.get(c)!).filter(Boolean);
      const changedAcc = [...touchedAcc].map((id) => aMap.get(id)!).filter(Boolean);

      if (changedModels.length > 0) {
        const res = await fetch("/api/v2/models/bulk-apply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ models: changedModels }),
        });
        if (!res.ok) throw new Error("Server bulk apply failed");
      }

      onApplied(
        changedModels,
        changedAcc,
        `Bulk update complete: ${applicableDiffs.length} change(s) applied (${changedModels.length} models, ${changedAcc.length} accessories).`
      );
      onClose();
    } catch {
      setError("Failed to apply bulk updates. Nothing was deleted.");
    } finally {
      setApplying(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 260,
        background: "rgba(15,23,42,0.52)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 940,
          maxHeight: "88vh",
          background: "#fff",
          borderRadius: 14,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(15,23,42,0.28)",
          fontFamily: "var(--yh-font, inherit)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "12px 16px",
            background: "#0f172a",
            color: "#fff",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div style={{ fontSize: "calc(14.5px * var(--yh-scale))", fontWeight: 700 }}>AI Bulk Update — Models &amp; Accessories</div>
            <div style={{ fontSize: "calc(11px * var(--yh-scale))", opacity: 0.8 }}>
              Filtered uploads never delete other models · Automatic backup before saving
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ width: 28, height: 28, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.16)", color: "#fff", cursor: "pointer", fontSize: "calc(16px * var(--yh-scale))" }}
          >
            ×
          </button>
        </div>

        {/* Controls Row */}
        <div style={{ padding: "10px 16px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => downloadMasterWorkbook(models, accessories)}
            style={{ height: 32, padding: "0 12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", color: "#0f172a", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}
          >
            ↓ Model Excel
          </button>
          <button
            type="button"
            disabled={validating}
            onClick={() => fileRef.current?.click()}
            style={{ height: 32, padding: "0 12px", borderRadius: 8, border: "none", background: "#c80025", color: "#fff", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, cursor: validating ? "wait" : "pointer" }}
          >
            {validating ? "Checking with AI…" : "↑ Upload Model Excel"}
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: "none" }} onChange={(e) => void handleFileChange(e)} />
          {fileName && <span style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#475569", fontWeight: 600 }}>{fileName}</span>}
          {aiActive && (
            <span style={{ marginLeft: "auto", fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: "#dcfce7", color: "#166534" }}>
              ✨ AI Sanity Check Active
            </span>
          )}
        </div>

        {/* Mode Bar */}
        {diffs.length > 0 && (
          <div style={{ padding: "8px 16px", borderBottom: "1px solid #e2e8f0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Apply Mode:</span>
            {([
              ["delta", "Add Delta Only (Safest)"],
              ["overwrite", "Overwrite Changed"],
              ["pick", "Compare & Pick"],
            ] as Array<[ImportMode, string]>).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                className={`stage-pill ${mode === m ? "active" : "pending"}`}
                onClick={() => setMode(m)}
              >
                {lbl}
              </button>
            ))}
            <span style={{ marginLeft: "auto", fontSize: "calc(11.5px * var(--yh-scale))", color: "#334155", fontWeight: 700 }}>
              {applicableDiffs.length} change(s) ready to apply
            </span>
          </div>
        )}

        {/* Single-Row Diff Preview Table */}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "auto", minHeight: 220 }}>
          {error && (
            <div style={{ padding: "10px 16px", background: "#fef2f2", color: "#991b1b", fontSize: "calc(12.5px * var(--yh-scale))", fontWeight: 600, borderBottom: "1px solid #fecaca" }}>
              {error}
            </div>
          )}
          {diffs.length === 0 ? (
            <div style={{ padding: 36, textAlign: "center", fontSize: "calc(13px * var(--yh-scale))", color: "#64748b" }}>
              Click <strong>↓ Model Excel</strong> to get all vehicles &amp; accessories with Auto-Filters enabled, edit in Excel, then click <strong>↑ Upload Model Excel</strong> to preview with AI checks.
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: "calc(11.5px * var(--yh-scale))" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  {mode === "pick" && <th style={{ width: 34, padding: "6px 8px" }} />}
                  <th style={thS("86px")}>Sheet</th>
                  <th style={thS("96px")}>Code</th>
                  <th style={thS("115px")}>Field</th>
                  <th style={thS("170px")}>Current → New</th>
                  <th style={thS("auto")}>Status / AI Check</th>
                </tr>
              </thead>
              <tbody>
                {diffs.map((d) => {
                  const isChecked = mode === "pick" ? selectedIds.has(d.id) : applicableDiffs.some((a) => a.id === d.id);
                  const bg = d.severity === "error" ? "#fef2f2" : d.severity === "warn" ? "#fffbeb" : "#fff";
                  return (
                    <tr key={d.id} className="yh-log-row" style={{ background: bg, opacity: d.severity === "error" ? 0.75 : 1 }}>
                      {mode === "pick" && (
                        <td style={tdS}>
                          <input
                            type="checkbox"
                            disabled={d.severity === "error"}
                            checked={selectedIds.has(d.id)}
                            onChange={(e) => {
                              const next = new Set(selectedIds);
                              if (e.target.checked) next.add(d.id);
                              else next.delete(d.id);
                              setSelectedIds(next);
                            }}
                          />
                        </td>
                      )}
                      <td style={tdS}>{d.sheet}</td>
                      <td style={tdS}><strong>{d.code}</strong></td>
                      <td style={tdS}>{d.field}</td>
                      <td style={tdS} title={`${d.currentVal || "—"} → ${d.newVal}`}>
                        <span style={{ color: "#991b1b", textDecoration: "line-through" }}>{d.currentVal || "—"}</span>
                        {" → "}
                        <strong style={{ color: "#166534" }}>{d.newVal}</strong>
                      </td>
                      <td style={tdS} title={d.note}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: d.severity === "error" ? "#991b1b" : d.severity === "warn" ? "#92400e" : "#166534", fontWeight: 600 }}>
                            {d.severity === "error" ? "✕ " : d.severity === "warn" ? "⚠ " : isChecked ? "✓ " : "○ "}
                            {d.note || (d.kind === "new" ? "New row" : d.kind === "delta" ? "Delta fill" : "Update")}
                          </span>
                          {d.suggestedVal && (
                            <button
                              type="button"
                              onClick={() => acceptSuggestion(d.id)}
                              style={{ flexShrink: 0, height: 20, padding: "0 7px", borderRadius: 5, border: "1px solid #86efac", background: "#dcfce7", color: "#166534", fontSize: "calc(10px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}
                            >
                              Fix: {d.suggestedVal}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: "10px 16px", borderTop: "1px solid #e2e8f0", background: "#f8fafc", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748b" }}>
            {diffs.filter((d) => d.severity === "error").length} errors · {diffs.filter((d) => d.severity === "warn").length} AI/rule warnings
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn-modal" onClick={onClose}>Cancel</button>
            <button
              type="button"
              disabled={applying || applicableDiffs.length === 0}
              onClick={() => void handleApply()}
              style={{
                height: 34,
                padding: "0 16px",
                borderRadius: 8,
                border: "none",
                background: applicableDiffs.length === 0 ? "#cbd5e1" : "#166534",
                color: "#fff",
                fontWeight: 700,
                fontSize: "calc(12.5px * var(--yh-scale))",
                cursor: applying || applicableDiffs.length === 0 ? "not-allowed" : "pointer",
              }}
            >
              {applying ? "Applying…" : `Confirm & Apply (${applicableDiffs.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const thS = (width: string): React.CSSProperties => ({
  width,
  textAlign: "left",
  padding: "6px 10px",
  fontSize: "calc(10px * var(--yh-scale))",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#64748b",
  whiteSpace: "nowrap",
  position: "sticky",
  top: 0,
});

const tdS: React.CSSProperties = {
  padding: "5px 10px",
  borderBottom: "1px solid #f1f5f9",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  verticalAlign: "middle",
};
