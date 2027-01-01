"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const pad = (n: number) => String(n).padStart(2, "0");

function parseISO(raw?: string): Date | null {
  const s = (raw || "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDDMMYYYY(raw?: string): string {
  const d = parseISO(raw);
  if (!d) return "";
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function sameDay(a: Date | null, b: Date | null): boolean {
  return Boolean(
    a && b &&
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
  );
}

interface DatePickerProps {
  value: string; // YYYY-MM-DD or ""
  onChange: (nextISO: string) => void;
  placeholder?: string;
  compact?: boolean;
  style?: React.CSSProperties;
}

/**
 * Option 1 — Wide Studio Popover Date Picker.
 * Portals to document.body so it never clips inside overflow:hidden cards.
 */
export function DatePicker({
  value,
  onChange,
  placeholder = "dd-mm-yyyy",
  compact,
  style,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0, left: 0, openUp: false,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);
  const selected = useMemo(() => parseISO(value), [value]);

  const [viewYear, setViewYear] = useState(() => (selected ?? today).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (selected ?? today).getMonth());

  function openPopover() {
    const base = selected ?? today;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const popW = 316;
      const popH = 340;
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.right - popW));
      const openUp = window.innerHeight - rect.bottom < popH && rect.top > popH * 0.6;
      setPos({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        left,
        openUp,
      });
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Mon start
    const out: Date[] = [];
    for (let i = 0; i < 42; i++) {
      out.push(new Date(viewYear, viewMonth, 1 - startOffset + i));
    }
    return out;
  }, [viewYear, viewMonth]);

  const years = useMemo(() => {
    const cur = today.getFullYear();
    const list: number[] = [];
    for (let y = cur - 3; y <= cur + 3; y++) list.push(y);
    return list;
  }, [today]);

  function pickDate(d: Date) {
    onChange(toISO(d));
    setOpen(false);
  }

  function shiftMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  const display = toDDMMYYYY(value);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openPopover())}
        style={{
          height: compact ? 24 : 32,
          padding: compact ? "0 7px" : "0 10px",
          borderRadius: compact ? 6 : 8,
          border: `1.5px solid ${open ? "#c80025" : "#cbd5e1"}`,
          background: "#ffffff",
          color: display ? "#0f172a" : "#94a3b8",
          fontSize: compact ? 11 : 12.5,
          fontWeight: 600,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          cursor: "pointer",
          width: compact ? 104 : "100%",
          flexShrink: 0,
          whiteSpace: "nowrap",
          ...style,
        }}
      >
        <span className="d5-mono">{display || placeholder}</span>
        <svg
          width={compact ? 12 : 14}
          height={compact ? 12 : 14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#c80025"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ flexShrink: 0 }}
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popRef}
            style={{
              position: "fixed",
              left: pos.left,
              top: pos.top,
              transform: pos.openUp ? "translateY(-100%)" : undefined,
              width: 316,
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: 14,
              padding: 13,
              boxShadow: "0 20px 44px -10px rgba(15, 23, 42, 0.24)",
              zIndex: 9999,
            }}
          >
            {/* Header with Month / Year dropdowns */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 10 }}>
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                style={{ width: 28, height: 28, borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 800 }}
              >
                ‹
              </button>
              <div style={{ display: "flex", gap: 5 }}>
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  style={{ height: 28, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 6px", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, background: "#f8fafc" }}
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i}>{m}</option>
                  ))}
                </select>
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  style={{ height: 28, border: "1px solid #cbd5e1", borderRadius: 8, padding: "0 6px", fontSize: "calc(12px * var(--yh-scale))", fontWeight: 700, background: "#f8fafc" }}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                style={{ width: 28, height: 28, borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 800 }}
              >
                ›
              </button>
            </div>

            {/* Day-of-week header */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, textAlign: "center", fontSize: "calc(10px * var(--yh-scale))", fontWeight: 800, color: "#64748b", textTransform: "uppercase", marginBottom: 4 }}>
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((dw) => (
                <span key={dw}>{dw}</span>
              ))}
            </div>

            {/* 42 Day Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
              {cells.map((d, i) => {
                const dim = d.getMonth() !== viewMonth;
                const isToday = sameDay(d, today);
                const isSel = sameDay(d, selected);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pickDate(d)}
                    style={{
                      height: 34,
                      borderRadius: 9,
                      border: isToday && !isSel ? "1.5px solid #c80025" : "none",
                      background: isSel ? "#c80025" : "transparent",
                      color: isSel ? "#ffffff" : dim ? "#cbd5e1" : isToday ? "#c80025" : "#0f172a",
                      fontSize: "calc(12.5px * var(--yh-scale))",
                      fontWeight: isSel || isToday ? 800 : 600,
                      cursor: "pointer",
                      boxShadow: isSel ? "0 4px 10px rgba(200,0,37,0.28)" : undefined,
                    }}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Footer quick actions */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginTop: 10, paddingTop: 9, borderTop: "1px solid #e2e8f0" }}>
              <button
                type="button"
                onClick={() => { onChange(""); setOpen(false); }}
                style={{ height: 27, padding: "0 10px", borderRadius: 7, border: "1px solid #cbd5e1", background: "#fff", color: "#475569", fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}
              >
                Clear
              </button>
              <div style={{ display: "flex", gap: 5 }}>
                <button
                  type="button"
                  onClick={() => {
                    const y = new Date(today);
                    y.setDate(today.getDate() - 1);
                    pickDate(y);
                  }}
                  style={{ height: 27, padding: "0 10px", borderRadius: 7, border: "1px solid #cbd5e1", background: "#fff", color: "#334155", fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  onClick={() => pickDate(today)}
                  style={{ height: 27, padding: "0 12px", borderRadius: 7, border: "none", background: "#c80025", color: "#fff", fontSize: "calc(11.5px * var(--yh-scale))", fontWeight: 700, cursor: "pointer" }}
                >
                  Today
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
