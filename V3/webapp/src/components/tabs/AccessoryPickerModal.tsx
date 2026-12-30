"use client";

import React from "react";
import type { AccessoryItem } from "@/lib/types";

const fmtINR = (n: number) => `₹ ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface AccessoryPickerModalProps {
  open: boolean;
  kind: "std" | "opt";
  items: AccessoryItem[];
  onToggle: (id: string, checked: boolean) => void;
  onToggleFoc: (id: string, foc: boolean) => void;
  onClose: () => void;
}

export function AccessoryPickerModal({
  open,
  kind,
  items,
  onToggle,
  onToggleFoc,
  onClose,
}: AccessoryPickerModalProps) {
  if (!open) return null;

  const filtered = items.filter((a) => a.kind === kind);
  const selectedSum = filtered
    .filter((a) => a.checked && !a.foc)
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 230 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        style={{
          width: "min(620px, calc(100vw - 24px))",
          maxHeight: "calc(100dvh - 24px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "12px 16px",
            borderBottom: "1px solid #e2e8f0",
            fontWeight: 800,
            fontSize: 14.5,
            flexShrink: 0,
          }}
        >
          <span>{kind === "std" ? "Select Standard Accessories" : "Select Optional Accessories"}</span>
          <button type="button" className="modal-close" onClick={onClose} title="Close">
            ✕
          </button>
        </div>

        <div style={{ padding: "12px 16px", overflowY: "auto", display: "grid", gap: 7 }}>
          {filtered.length === 0 ? (
            <div style={{ color: "#64748b", fontSize: 13, textAlign: "center", padding: 18 }}>
              No {kind === "std" ? "standard" : "optional"} accessories mapped for this model.
            </div>
          ) : (
            filtered.map((a) => (
              <div
                key={a.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "8px 11px",
                  borderRadius: 9,
                  border: `1.5px solid ${a.checked ? "#86efac" : "#e2e8f0"}`,
                  background: a.checked ? "#f0fdf4" : "#ffffff",
                  fontSize: 13,
                }}
              >
                <label style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 600, cursor: "pointer", minWidth: 0 }}>
                  <input
                    type="checkbox"
                    checked={a.checked}
                    style={{ width: 16, height: 16, accentColor: "#16a34a", cursor: "pointer" }}
                    onChange={(e) => onToggle(a.id, e.target.checked)}
                  />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</span>
                </label>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 800, color: "#b45309", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={a.foc}
                      disabled={!a.checked}
                      onChange={(e) => onToggleFoc(a.id, e.target.checked)}
                    />
                    FOC
                  </label>
                  <span
                    className="d5-mono"
                    style={{
                      fontWeight: 700,
                      minWidth: 68,
                      textAlign: "right",
                      textDecoration: a.foc ? "line-through" : "none",
                      color: a.foc ? "#94a3b8" : "#0f172a",
                    }}
                  >
                    {fmtINR(a.amount)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div
          style={{
            padding: "10px 16px",
            borderTop: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexShrink: 0,
          }}
        >
          <strong className="d5-mono" style={{ fontSize: 13.5 }}>
            Selected Total: {fmtINR(selectedSum)}
          </strong>
          <button type="button" className="d5-btn-red" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
