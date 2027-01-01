"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import React, { useState } from "react";
import type { AccessoryItem, BookingRecord, ModelMasterEntry } from "@/lib/types";
import { checkBookingDuplicates } from "@/lib/duplicate-check";
import { isCashBooking } from "@/lib/booking-utils";

const AccessoryPickerModal = dynamic(
  () => import("./AccessoryPickerModal").then((m) => m.AccessoryPickerModal),
  { ssr: false }
);

const fmtINR = (n: number) => `₹ ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface ModelDetailsTabProps {
  booking: BookingRecord;
  allBookings: BookingRecord[];
  models: Record<string, ModelMasterEntry>;
  financierOptions: string[];
  currentModel: ModelMasterEntry;
  isModelMapped: boolean;
  accessories: AccessoryItem[];
  stdAccTotal: number;
  optAccTotal: number;
  totalDue: number;
  onModelChange: (modelCode: string) => void;
  onPatch: (patch: Partial<BookingRecord>) => void;
  onToggleSelfInsurance: (checked: boolean) => void;
  onPricingValChange: (key: string, val: number) => void;
  onUpdateAccessories: (next: AccessoryItem[]) => void;
  onToast: (msg: string) => void;
}

export function ModelDetailsTab({
  booking,
  allBookings,
  models,
  financierOptions,
  currentModel,
  isModelMapped,
  accessories,
  stdAccTotal,
  optAccTotal,
  totalDue,
  onModelChange,
  onPatch,
  onToggleSelfInsurance,
  onPricingValChange,
  onUpdateAccessories,
  onToast,
}: ModelDetailsTabProps) {
  const [accModal, setAccModal] = useState<"std" | "opt" | null>(null);

  const modelOptions = Object.values(models)
    .filter((m) => m.active)
    .sort((a, b) => a.name.localeCompare(b.name));
  const colorOptions = currentModel.colors?.length ? currentModel.colors : [];

  const valOf = (key: string) => booking.pricing.find((p) => p.key === key)?.val ?? 0;
  const isCash = isCashBooking(booking.financier);
  const rsaPrice = currentModel.rsa || 0;
  const ewPrice = currentModel.ew || 0;
  const rsaChecked = Boolean(booking.rsaSelected ?? valOf("rsa") > 0);
  const ewChecked = Boolean(booking.ewSelected ?? valOf("ew") > 0);
  const ridingGearVal = valOf("gear") || valOf("helmets") || 0;
  const stdSelectedCnt = accessories.filter((a) => a.kind === "std" && a.checked).length;
  const optSelectedCnt = accessories.filter((a) => a.kind === "opt" && a.checked).length;
  const waitDays = Math.max(0, Math.floor(Number(currentModel.waitingPeriodDays ?? booking.waitingPeriodDays) || 0));
  const masterHref = `/admin?model=${encodeURIComponent(currentModel.code || booking.model || "")}`;

  const dupCheck = checkBookingDuplicates(
    { bookingNo: booking.bookingNo, chassisNo: booking.chassisNo, engineNo: booking.engineNo },
    allBookings
  );

  function computeTentativeDate(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toLocaleDateString("en-GB").replaceAll("/", "-");
  }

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
        <div className="d5-inline-row" style={{ flexWrap: "wrap" }}>
          <span className="d5-pill-branch">Branch: {booking.branch || "Unassigned"}</span>
          <span className="d5-pill-div">
            {currentModel.cc || booking.variant || "—"} · {currentModel.segment || booking.businessLine || "—"}
          </span>
          <Link href={masterHref} className="d5-mm-link" title={`Edit ${currentModel.name} in Model Master`}>
            ↗ Open in Model Master
          </Link>
        </div>
      </div>

      {/* Exact Google Sheet order: Left 1→7, Right 8→13 */}
      <div className="d5-cols-2">
        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">1</span>Model</label>
            <select
              value={isModelMapped ? currentModel.code : booking.model}
              style={!isModelMapped ? { borderColor: "#f59e0b", background: "#fffbeb" } : undefined}
              onChange={(e) => onModelChange(e.target.value)}
            >
              {!isModelMapped && booking.model && (
                <option value={booking.model}>{booking.model} (Legacy — Remap Model)</option>
              )}
              {modelOptions.map((m) => (
                <option key={m.code} value={m.code}>{m.name} ({m.cc})</option>
              ))}
            </select>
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
            <label className="d5-row-lbl"><span className="d5-step-num">3</span>Chassis / Engine</label>
            <div className="d5-split-2">
              <input
                className="d5-mono"
                value={booking.chassisNo || ""}
                placeholder="Chassis No."
                style={dupCheck.chassisConflict ? { borderColor: "#dc2626", background: "#fef2f2" } : undefined}
                onChange={(e) => onPatch({ chassisNo: e.target.value.toUpperCase() })}
                onBlur={() => {
                  if (dupCheck.chassisConflict) {
                    onToast(`Duplicate Chassis No. already on ${dupCheck.chassisConflict.bookingNo}!`);
                  }
                }}
              />
              <input
                className="d5-mono"
                value={booking.engineNo || ""}
                placeholder="Engine No."
                style={dupCheck.engineConflict ? { borderColor: "#dc2626", background: "#fef2f2" } : undefined}
                onChange={(e) => onPatch({ engineNo: e.target.value.toUpperCase() })}
                onBlur={() => {
                  if (dupCheck.engineConflict) {
                    onToast(`Duplicate Engine No. already on ${dupCheck.engineConflict.bookingNo}!`);
                  }
                }}
              />
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">4</span>Ex-Showroom</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(valOf("ex"))}</span>
              <span className="d5-tag">Master</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">5</span>Insurance</label>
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
            <label className="d5-row-lbl"><span className="d5-step-num">6</span>RTO Tax</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(valOf("rto"))}</span>
              <span className="d5-tag">Master</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">7</span>Payment / HP</label>
            <div className="d5-inline-row">
              <div className="d5-seg">
                <button
                  type="button"
                  className={isCash ? "active" : ""}
                  onClick={() => {
                    onPatch({
                      financier: "CASH",
                      mode: "CASH",
                      hypothecation: "No",
                      pricing: booking.pricing.map((p) => (p.key === "hp" ? { ...p, val: 0 } : p)),
                    });
                  }}
                >
                  Cash
                </button>
                <button
                  type="button"
                  className={!isCash ? "active" : ""}
                  onClick={() => {
                    const firstFin = financierOptions[0] || "FINANCE";
                    const nextHp = currentModel.hypo || 0;
                    onPatch({
                      financier: isCash ? firstFin : booking.financier,
                      mode: `FIN - ${isCash ? firstFin : booking.financier}`,
                      hypothecation: `Yes (${isCash ? firstFin : booking.financier})`,
                      pricing: booking.pricing.map((p) => (p.key === "hp" ? { ...p, val: nextHp } : p)),
                    });
                  }}
                >
                  Finance
                </button>
              </div>
              {!isCash && (
                <select
                  style={{ flex: 1, minWidth: 0 }}
                  value={booking.financier || ""}
                  onChange={(e) => {
                    const fin = e.target.value;
                    onPatch({
                      financier: fin || "CASH",
                      mode: fin ? `FIN - ${fin}` : "CASH",
                      hypothecation: fin ? `Yes (${fin})` : "No",
                      pricing: booking.pricing.map((p) => (p.key === "hp" ? { ...p, val: fin ? currentModel.hypo || 0 : 0 } : p)),
                    });
                  }}
                >
                  <option value="">Select Financier...</option>
                  {financierOptions.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                  {booking.financier && !financierOptions.includes(booking.financier) && booking.financier !== "CASH" && (
                    <option value={booking.financier}>{booking.financier}</option>
                  )}
                </select>
              )}
              <div className="d5-readonly-val d5-mono" style={{ minWidth: 78 }}>
                <span>{fmtINR(valOf("hp"))}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">8</span>Std Acc(s)</label>
            <div className="d5-inline-row">
              <div className="d5-readonly-val d5-mono" style={{ flex: 1 }}>
                <span>{fmtINR(stdAccTotal)}</span>
                <span className="d5-tag ok">{stdSelectedCnt} selected</span>
              </div>
              <button type="button" className="d5-acc-btn" onClick={() => setAccModal("std")}>
                Select ▾
              </button>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">9</span>Optional(s)</label>
            <div className="d5-inline-row">
              <div className="d5-readonly-val d5-mono" style={{ flex: 1 }}>
                <span>{fmtINR(optAccTotal)}</span>
                <span className="d5-tag">{optSelectedCnt} selected</span>
              </div>
              <button type="button" className="d5-acc-btn" onClick={() => setAccModal("opt")}>
                Select ▾
              </button>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">10</span>RSA (Tick)</label>
            <div className="d5-inline-row">
              <label className="d5-tick-pill" style={{ flex: 1 }}>
                <input
                  type="checkbox"
                  checked={rsaChecked}
                  onChange={(e) => {
                    const chk = e.target.checked;
                    onPatch({ rsaSelected: chk });
                    onPricingValChange("rsa", chk ? rsaPrice : 0);
                  }}
                />
                Roadside Assistance ({fmtINR(rsaPrice)})
              </label>
              {rsaChecked && <span className="d5-tag opt">Proof req in PDI</span>}
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">11</span>EW (Tick)</label>
            <div className="d5-inline-row">
              <label className="d5-tick-pill" style={{ flex: 1 }}>
                <input
                  type="checkbox"
                  checked={ewChecked}
                  onChange={(e) => {
                    const chk = e.target.checked;
                    onPatch({ ewSelected: chk });
                    onPricingValChange("ew", chk ? ewPrice : 0);
                  }}
                />
                Extended Warranty ({fmtINR(ewPrice)})
              </label>
              {ewChecked && <span className="d5-tag opt">Proof req in PDI</span>}
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">12</span>Riding Gear</label>
            <div className="d5-split-2">
              <input
                type="text"
                value={booking.ridingGearName || ""}
                placeholder="Item name (e.g. Helmet / Jacket)"
                onChange={(e) => onPatch({ ridingGearName: e.target.value })}
              />
              <input
                className="d5-mono"
                type="number"
                min={0}
                value={ridingGearVal ? String(ridingGearVal) : ""}
                placeholder="Amount ₹"
                onChange={(e) => {
                  const key = booking.pricing.some((p) => p.key === "gear") ? "gear" : "helmets";
                  onPricingValChange(key, Number(e.target.value) || 0);
                }}
              />
            </div>
          </div>

          <div className="d5-col-sep" />

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">13</span>Total On-Road</label>
            <div className="d5-readonly-val total-box d5-mono">
              <span>{fmtINR(totalDue)}</span>
              <span style={{ fontSize: "calc(11px * var(--yh-scale))", fontWeight: 700, color: "#64748b" }}>Live calculation</span>
            </div>
          </div>
        </div>
      </div>

      {/* Conditional Waiting Period Banner — ONLY shown when vehicle has waiting days > 0 */}
      {waitDays > 0 && (
        <div className="d5-wait-card">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span>
              <strong>Waiting Period:</strong> {waitDays} days · Tentative Delivery:{" "}
              <strong className="d5-mono">{booking.tentativeDeliveryDate || computeTentativeDate(waitDays)}</strong>
            </span>
          </div>
          <label>
            <input
              type="checkbox"
              checked={Boolean(booking.waitingPeriodConfirmed)}
              onChange={(e) =>
                onPatch({
                  waitingPeriod: `${waitDays} days`,
                  waitingPeriodDays: waitDays,
                  tentativeDeliveryDate: booking.tentativeDeliveryDate || computeTentativeDate(waitDays),
                  waitingPeriodConfirmed: e.target.checked,
                  waitingPeriodConfirmedAt: e.target.checked ? new Date().toISOString() : undefined,
                })
              }
            />
            I have informed the customer about the waiting period &amp; tentative delivery date *
          </label>
        </div>
      )}

      <AccessoryPickerModal
        open={accModal !== null}
        kind={accModal || "std"}
        items={accessories}
        onToggle={(id, checked) =>
          onUpdateAccessories(
            accessories.map((a) => (a.id === id ? { ...a, checked, foc: checked ? a.foc : false } : a))
          )
        }
        onToggleFoc={(id, foc) =>
          onUpdateAccessories(accessories.map((a) => (a.id === id ? { ...a, foc } : a)))
        }
        onChangeAmount={(id, amount) =>
          onUpdateAccessories(accessories.map((a) => (a.id === id ? { ...a, amount } : a)))
        }
        onClose={() => setAccModal(null)}
      />
    </div>
  );
}
