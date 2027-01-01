"use client";

import React, { useEffect, useRef, useState } from "react";
import { useV2Store } from "@/lib/v2-store";

export function LocationFilterDropdown() {
  const { bookings, allowedBranches, selectedBranches, setSelectedBranches } = useV2Store();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const isLockedSingle = allowedBranches.length === 1;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggleOne(loc: string) {
    if (isLockedSingle) return;
    if (selectedBranches.length === 0) {
      setSelectedBranches([loc]);
    } else if (selectedBranches.includes(loc)) {
      setSelectedBranches(selectedBranches.filter((b) => b !== loc));
    } else {
      setSelectedBranches([...selectedBranches, loc]);
    }
  }

  const label = isLockedSingle
    ? allowedBranches[0]
    : selectedBranches.length === 0
    ? "All Locations"
    : selectedBranches.length === 1
    ? selectedBranches[0]
    : `${selectedBranches.length} Locations`;

  const isFiltered = isLockedSingle || selectedBranches.length > 0;

  return (
    <div ref={wrapRef} style={{ position: "relative", flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => !isLockedSingle && setOpen((v) => !v)}
        title={
          isLockedSingle
            ? `Locked to ${allowedBranches[0]}`
            : selectedBranches.length > 0
            ? `Filtered: ${selectedBranches.join(", ")}`
            : "Filter across all locations"
        }
        style={{
          height: 32,
          padding: "0 11px",
          borderRadius: 9,
          border: `1px solid ${isFiltered ? "#f3a6b4" : "#cbd5e1"}`,
          background: isFiltered ? "#fff1f3" : "#ffffff",
          color: isFiltered ? "#c80025" : "#0f172a",
          fontFamily: "var(--yh-font)",
          fontSize: "calc(12px * var(--yh-scale))",
          fontWeight: isFiltered ? 600 : 500,
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          cursor: isLockedSingle ? "default" : "pointer",
          whiteSpace: "nowrap",
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        <span>{label}</span>
        {!isLockedSingle && <span style={{ fontSize: "calc(10px * var(--yh-scale))", opacity: 0.7 }}>▾</span>}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 38,
            width: 256,
            background: "#ffffff",
            border: "1px solid #cbd5e1",
            borderRadius: 12,
            padding: 8,
            boxShadow: "0 18px 42px rgba(15,23,42,0.16)",
            display: "grid",
            gap: 3,
            zIndex: 190,
            fontFamily: "var(--yh-font)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "3px 6px 6px",
              borderBottom: "1px solid #e2e8f0",
              fontSize: "calc(10.5px * var(--yh-scale))",
              fontWeight: 600,
              color: "#64748b",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            <span>Showroom Locations</span>
            {selectedBranches.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedBranches([])}
                style={{
                  border: "none",
                  background: "none",
                  color: "#c80025",
                  fontSize: "calc(10.5px * var(--yh-scale))",
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Reset
              </button>
            )}
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "6px 8px",
              borderRadius: 7,
              cursor: "pointer",
              fontSize: "calc(12.5px * var(--yh-scale))",
              fontWeight: 500,
              color: "#0f172a",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={selectedBranches.length === 0}
                onChange={() => setSelectedBranches([])}
                style={{ width: 14, height: 14, accentColor: "#c80025", cursor: "pointer" }}
              />
              <span>All Locations</span>
            </span>
            <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 600, padding: "1px 7px", borderRadius: 99, background: "#f1f5f9", color: "#475569" }}>
              {bookings.length}
            </span>
          </label>

          <div style={{ height: 1, background: "#f1f5f9", margin: "2px 0" }} />

          <div style={{ maxHeight: 240, overflowY: "auto", display: "grid", gap: 2 }}>
            {allowedBranches.map((loc) => {
              const cnt = bookings.filter(
                (b) => String(b.branch || "").trim().toLowerCase() === loc.toLowerCase()
              ).length;
              const checked = selectedBranches.length === 0 || selectedBranches.includes(loc);
              return (
                <label
                  key={loc}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "6px 8px",
                    borderRadius: 7,
                    cursor: "pointer",
                    fontSize: "calc(12.5px * var(--yh-scale))",
                    fontWeight: 500,
                    color: "#334155",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(loc)}
                      style={{ width: 14, height: 14, accentColor: "#c80025", cursor: "pointer", flexShrink: 0 }}
                    />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {loc}
                    </span>
                  </span>
                  <span style={{ fontSize: "calc(10.5px * var(--yh-scale))", fontWeight: 600, padding: "1px 7px", borderRadius: 99, background: "#f1f5f9", color: "#475569", flexShrink: 0 }}>
                    {cnt}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
