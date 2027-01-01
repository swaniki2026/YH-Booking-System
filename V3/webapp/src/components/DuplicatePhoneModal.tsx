"use client";

import React, { useState } from "react";
import type { DuplicateCheckResult } from "@/lib/duplicate-check";

type PhoneMatch = DuplicateCheckResult["phoneMatches"][number];

interface DuplicatePhoneModalProps {
  phone: string;
  matches: PhoneMatch[];
  onOpenExisting: (bookingNo: string) => void;
  onChangeNumber: () => void;
  onConfirmProceed: () => void;
}

export function DuplicatePhoneModal({
  phone,
  matches,
  onOpenExisting,
  onChangeNumber,
  onConfirmProceed,
}: DuplicatePhoneModalProps) {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 320 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onChangeNumber();
      }}
    >
      <div
        className="modal-card"
        style={{
          maxWidth: 640,
          width: "calc(100vw - 24px)",
          maxHeight: "88dvh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "14px 18px",
            background: "linear-gradient(135deg, #fef2f2 0%, #fff7ed 100%)",
            borderBottom: "1px solid #fecaca",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "#dc2626",
                color: "#fff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "calc(15px * var(--yh-scale))", fontWeight: 900, color: "#991b1b" }}>
                Mobile Number Already Exists in System
              </div>
              <div style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#7f1d1d", marginTop: 1 }}>
                <strong>{phone}</strong> is already linked to{" "}
                <strong>
                  {matches.length} existing booking{matches.length > 1 ? "s" : ""}
                </strong>
                . Check the vehicle model below before continuing.
              </div>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onChangeNumber} title="Close & change number">
            ✕
          </button>
        </div>

        {/* Scrollable Match Cards */}
        <div style={{ padding: "14px 18px", overflowY: "auto", flex: 1, display: "grid", gap: 10 }}>
          {matches.map((m) => (
            <div
              key={m.bookingNo}
              style={{
                border: "1.5px solid #cbd5e1",
                borderRadius: 12,
                padding: "12px 14px",
                background: "#ffffff",
                display: "grid",
                gap: 10,
              }}
            >
              {/* Top Row: Customer Name + Highlighted Model & Variant */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: "calc(14.5px * var(--yh-scale))", fontWeight: 900, color: "#0f172a" }}>{m.name}</div>
                  <div style={{ fontSize: "calc(11.5px * var(--yh-scale))", color: "#64748b", marginTop: 1 }}>
                    Booking: <strong style={{ color: "#334155" }}>{m.bookingNo}</strong>
                    {m.bookingDate ? ` · Date: ${m.bookingDate}` : ""}
                  </div>
                </div>

                {/* HIGHLIGHTED VEHICLE MODEL & VARIANT */}
                <div
                  style={{
                    background: "linear-gradient(135deg, #c80025 0%, #991b1b 100%)",
                    color: "#ffffff",
                    padding: "6px 12px",
                    borderRadius: 9,
                    textAlign: "right",
                    boxShadow: "0 2px 8px rgba(200,0,37,0.22)",
                  }}
                >
                  <div style={{ fontSize: "calc(9.5px * var(--yh-scale))", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, opacity: 0.88 }}>
                    Previous Model / Variant
                  </div>
                  <div style={{ fontSize: "calc(14px * var(--yh-scale))", fontWeight: 900, lineHeight: 1.2 }}>
                    {m.model}
                    {m.variant ? ` · ${m.variant}` : ""}
                  </div>
                </div>
              </div>

              {/* Detail Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: 8,
                  padding: "9px 10px",
                  borderRadius: 8,
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  fontSize: "calc(12px * var(--yh-scale))",
                }}
              >
                <div>
                  <span style={{ display: "block", fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                    Phone Number
                  </span>
                  <strong className="tabular" style={{ color: "#0f172a" }}>{m.phone}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                    Email Address
                  </span>
                  <strong style={{ color: "#0f172a" }}>{m.email || "—"}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                    Colour / Branch
                  </span>
                  <strong style={{ color: "#0f172a" }}>
                    {m.color || "—"}
                    {m.branch ? ` · ${m.branch}` : ""}
                  </strong>
                </div>
                {m.salesExec && (
                  <div>
                    <span style={{ display: "block", fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                      Sales Exec
                    </span>
                    <strong style={{ color: "#0f172a" }}>{m.salesExec}</strong>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn-modal"
                  style={{ height: 28, fontSize: "calc(11.5px * var(--yh-scale))", padding: "0 11px" }}
                  onClick={() => onOpenExisting(m.bookingNo)}
                >
                  Open Existing Booking ({m.bookingNo}) →
                </button>
              </div>
            </div>
          ))}

          {/* Mandatory Confirmation Tick */}
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              padding: "11px 13px",
              borderRadius: 10,
              background: confirmed ? "#f0fdf4" : "#fffbeb",
              border: `1.5px solid ${confirmed ? "#86efac" : "#fcd34d"}`,
              cursor: "pointer",
              fontSize: "calc(12.5px * var(--yh-scale))",
              color: "#0f172a",
            }}
          >
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              style={{ marginTop: 2, width: 16, height: 16, flexShrink: 0 }}
            />
            <span>
              I have checked the existing booking details (including the highlighted vehicle model &amp; variant) and confirm{" "}
              <strong>this is a different booking compared to the existing one</strong>.
            </span>
          </label>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "11px 18px",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <button type="button" className="btn-modal" onClick={onChangeNumber}>
            Change Mobile Number
          </button>
          <button
            type="button"
            className="btn-modal save"
            disabled={!confirmed}
            onClick={onConfirmProceed}
            style={{ opacity: confirmed ? 1 : 0.45 }}
          >
            Proceed With New Booking →
          </button>
        </div>
      </div>
    </div>
  );
}
