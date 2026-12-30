"use client";

import Link from "next/link";
import React from "react";
import type { BookingRecord, ModelMasterEntry } from "@/lib/types";
import { isCashBooking } from "@/lib/model-master";

const fmtINR = (n: number) => `₹ ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface ModelDetailsTabProps {
  booking: BookingRecord;
  models: Record<string, ModelMasterEntry>;
  currentModel: ModelMasterEntry;
  stdAccTotal: number;
  optAccTotal: number;
  totalDue: number;
  onModelChange: (nextModelName: string) => void;
  onPatch: (patch: Partial<BookingRecord>) => void;
  onToggleSelfInsurance: (checked: boolean) => void;
  onPricingValChange: (key: string, val: number) => void;
}

export function ModelDetailsTab({
  booking,
  models,
  currentModel,
  stdAccTotal,
  optAccTotal,
  totalDue,
  onModelChange,
  onPatch,
  onToggleSelfInsurance,
  onPricingValChange,
}: ModelDetailsTabProps) {
  const modelOptions = Object.values(models)
    .filter((m) => m.active)
    .sort((a, b) => a.name.localeCompare(b.name));
  const colorOptions = currentModel.colors?.length ? currentModel.colors : ["Black", "White", "Red"];

  const valOf = (key: string) => booking.pricing.find((p) => p.key === key)?.val ?? 0;
  const rsaPrice = currentModel.rsa || 1200;
  const ewPrice = currentModel.ew || 1999;
  const rsaChecked = Boolean(booking.rsaSelected ?? valOf("rsa") > 0);
  const ewChecked = Boolean(booking.ewSelected ?? valOf("ew") > 0);
  const ridingGearVal = valOf("gear") || valOf("helmets") || 0;
  const masterHref = `/admin?model=${encodeURIComponent(currentModel.code || booking.model || "")}`;

  return (
    <div className="d5-chamber">
      <div className="d5-chamber-hd">
        <div className="d5-chamber-title">
          <span className="d5-ico-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18.5" cy="17.5" r="3.5" />
              <circle cx="5.5" cy="17.5" r="3.5" />
              <circle cx="15" cy="5" r="1" />
              <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
            </svg>
          </span>
          Tab 2 · Model Details
        </div>
        <Link href={masterHref} className="d5-mm-link" title={`Edit ${currentModel.name} in Model Master`}>
          ↗ Open in Model Master
        </Link>
      </div>

      {/* Exact Google Sheet order: Left 1→7, Right 8→12 */}
      <div className="d5-cols-2">
        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">1</span>Model</label>
            <div className="d5-inline-row">
              <select
                style={{ flex: 1 }}
                value={booking.model}
                onChange={(e) => onModelChange(e.target.value)}
              >
                {modelOptions.map((m) => (
                  <option key={m.code} value={m.name}>{m.name} ({m.cc})</option>
                ))}
                {!modelOptions.some((m) => m.name === booking.model) && booking.model && (
                  <option value={booking.model}>{booking.model}</option>
                )}
              </select>
              <Link href={masterHref} className="d5-mm-link" title="Edit this model in Model Master">
                ↗
              </Link>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">2</span>Color</label>
            <select
              value={booking.color || ""}
              onChange={(e) => onPatch({ color: e.target.value })}
            >
              <option value="">Select vehicle color...</option>
              {colorOptions.map((col) => (
                <option key={col} value={col}>{col}</option>
              ))}
              {booking.color && !colorOptions.includes(booking.color) && (
                <option value={booking.color}>{booking.color}</option>
              )}
            </select>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">3</span>Ex-Showroom</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(valOf("ex"))}</span>
              <span className="d5-tag">Master</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">4</span>Insurance</label>
            <div className="d5-inline-row">
              <div className="d5-readonly-val d5-mono" style={{ flex: 1 }}>
                <span>{fmtINR(valOf("ins"))}</span>
                <span className="d5-tag">{booking.selfInsurance ? "Self" : "Master"}</span>
              </div>
              <label className="d5-tick-pill">
                <input
                  type="checkbox"
                  checked={Boolean(booking.selfInsurance)}
                  onChange={(e) => onToggleSelfInsurance(e.target.checked)}
                />
                Self
              </label>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">5</span>RTO Tax</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(valOf("rto"))}</span>
              <span className="d5-tag">Master</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">6</span>HP (if Finance)</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(valOf("hp"))}</span>
              <span className="d5-tag">{isCashBooking(booking.financier) ? "Cash / Self" : booking.financier}</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">7</span>Std Acc(s)</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(stdAccTotal)}</span>
              <span className="d5-tag">Auto</span>
            </div>
          </div>
        </div>

        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">8</span>Optional(s)</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(optAccTotal)}</span>
              <span className="d5-tag">Auto</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">9</span>RSA (Tick)</label>
            <label className="d5-tick-pill">
              <input
                type="checkbox"
                checked={rsaChecked}
                onChange={(e) => {
                  const chk = e.target.checked;
                  onPatch({ rsaSelected: chk });
                  onPricingValChange("rsa", chk ? rsaPrice : 0);
                }}
              />
              Include Roadside Assistance ({fmtINR(rsaPrice)})
            </label>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">10</span>EW (Tick)</label>
            <label className="d5-tick-pill">
              <input
                type="checkbox"
                checked={ewChecked}
                onChange={(e) => {
                  const chk = e.target.checked;
                  onPatch({ ewSelected: chk });
                  onPricingValChange("ew", chk ? ewPrice : 0);
                }}
              />
              Include Extended Warranty ({fmtINR(ewPrice)})
            </label>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">11</span>Riding Gear</label>
            <input
              className="d5-mono"
              type="number"
              min={0}
              value={ridingGearVal ? String(ridingGearVal) : ""}
              placeholder="e.g. 0"
              onChange={(e) => {
                const key = booking.pricing.some((p) => p.key === "gear") ? "gear" : "helmets";
                onPricingValChange(key, Number(e.target.value) || 0);
              }}
            />
          </div>

          <div className="d5-col-sep" />

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">12</span>Total On-Road</label>
            <div className="d5-readonly-val total-box d5-mono">
              <span>{fmtINR(totalDue)}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b" }}>Auto-calculated</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
