"use client";

import React, { useEffect } from "react";
import type { AccessoryItem } from "@/lib/types";

const fmtINR = (n: number) => `₹ ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface AccessoryPickerModalProps {
  open: boolean;
  kind: "std" | "opt";
  items: AccessoryItem[];
  onToggle: (id: string, checked: boolean) => void;
  onToggleFoc: (id: string, foc: boolean) => void;
  onChangeAmount: (id: string, amount: number) => void;
  onClose: () => void;
}

export function AccessoryPickerModal({
  open,
  kind,
  items,
  onToggle,
  onToggleFoc,
  onChangeAmount,
  onClose,
}: AccessoryPickerModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = items.filter((a) => a.kind === kind);
  const selectedSum = filtered
    .filter((a) => a.checked && !a.foc)
    .reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const selectedCnt = filtered.filter((a) => a.checked).length;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 260,
        background: "rgba(15, 23, 42, 0.48)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: "min(960px, calc(100vw - 24px))",
          maxHeight: "calc(100dvh - 24px)",
          background: "#ffffff",
          borderRadius: 14,
          boxShadow: "0 24px 64px rgba(15, 23, 42, 0.30)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Pinned Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: "11px 16px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <strong style={{ fontSize: "calc(15px * var(--yh-scale))", color: "#0f172a" }}>
              {kind === "std" ? "Select Standard Accessories" : "Select Optional Accessories"}
            </strong>
            <span className="d5-tag ok">{selectedCnt} / {filtered.length} selected</span>
          </div>
          <button
            type="button"
            className="modal-close"
            style={{ flexShrink: 0 }}
            onClick={onClose}
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* Scrollable 2-Column Body (fits cleanly on laptop screens) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "12px 16px",
          }}
        >
          {filtered.length === 0 ? (
            <div style={{ color: "#64748b", fontSize: "calc(13px * var(--yh-scale))", textAlign: "center", padding: 24 }}>
              No {kind === "std" ? "standard" : "optional"} accessories mapped for this model.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                gap: "8px 12px",
              }}
            >
              {filtered.map((a) => (
                <div
                  key={a.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "7px 10px",
                    borderRadius: 9,
                    border: `1.5px solid ${a.checked ? "#86efac" : "#e2e8f0"}`,
                    background: a.checked ? "#f0fdf4" : "#ffffff",
                    fontSize: "calc(12.5px * var(--yh-scale))",
                    minHeight: 38,
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 600,
                      cursor: "pointer",
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={a.checked}
                      style={{ width: 15, height: 15, accentColor: "#16a34a", cursor: "pointer", flexShrink: 0 }}
                      onChange={(e) => onToggle(a.id, e.target.checked)}
                    />
                    <span
                      title={a.name}
                      style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {a.name}
                    </span>
                  </label>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        fontSize: "calc(10.5px * var(--yh-scale))",
                        fontWeight: 800,
                        color: "#b45309",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={a.foc}
                        disabled={!a.checked}
                        style={{ width: 13, height: 13 }}
                        onChange={(e) => onToggleFoc(a.id, e.target.checked)}
                      />
                      FOC
                    </label>
                    <label
                      title="Edit amount for this booking"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 2,
                        padding: "0 6px",
                        height: 26,
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        background: a.foc ? "#f1f5f9" : "#ffffff",
                        opacity: a.foc ? 0.6 : 1,
                      }}
                    >
                      <span style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748b" }}>₹</span>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={a.amount === 0 ? "0" : String(a.amount)}
                        disabled={a.foc}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const num = raw === "" ? 0 : Math.max(0, Number(raw) || 0);
                          onChangeAmount(a.id, num);
                        }}
                        className="d5-mono"
                        style={{
                          width: 62,
                          border: "none",
                          outline: "none",
                          background: "transparent",
                          fontWeight: 700,
                          fontSize: "calc(12px * var(--yh-scale))",
                          textAlign: "right",
                          textDecoration: a.foc ? "line-through" : "none",
                          color: a.foc ? "#94a3b8" : "#0f172a",
                          padding: 0,
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div
          style={{
            padding: "10px 16px",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexShrink: 0,
          }}
        >
          <strong className="d5-mono" style={{ fontSize: "calc(13.5px * var(--yh-scale))", color: "#0f172a" }}>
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
