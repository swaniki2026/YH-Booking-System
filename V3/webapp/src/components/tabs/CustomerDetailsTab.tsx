"use client";

import React from "react";
import type { BookingRecord, BookingType, PassingTick } from "@/lib/types";
import { formatDateDDMMYYYY, todayDDMMYYYY, toISODate } from "@/lib/booking-utils";
import { DatePicker } from "../DatePicker";
import { IconView } from "../Icons";

interface CustomerDetailsTabProps {
  booking: BookingRecord;
  showFullPhone: boolean;
  isNewBooking?: boolean;
  onTogglePhone: () => void;
  onPatch: (patch: Partial<BookingRecord>) => void;
  onBookingTypeChange: (next: BookingType) => void;
  onPassingChange: (next: PassingTick) => void;
}

const RELATIONSHIPS = ["Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Other"];

export function CustomerDetailsTab({
  booking,
  showFullPhone,
  isNewBooking,
  onTogglePhone,
  onPatch,
  onBookingTypeChange,
  onPassingChange,
}: CustomerDetailsTabProps) {
  const rawPhone = (booking.phone || "").trim();
  const phoneVisible = Boolean(isNewBooking || showFullPhone || !rawPhone);
  const maskedPhone =
    rawPhone.length >= 4
      ? `${"•".repeat(Math.max(0, rawPhone.length - 4))}${rawPhone.slice(-4)}`
      : rawPhone;

  const missStyle = (missing: boolean): React.CSSProperties | undefined =>
    missing
      ? {
          borderColor: "#f87171",
          background: "#fef2f2",
        }
      : undefined;

  const passingVal = (booking.passingType as string) === "MH-12" ? "MH-61" : (booking.passingType ?? "");
  const isPhoneMissing = rawPhone.replace(/\D/g, "").length !== 10;
  const isPinMissing = (booking.pinCode || "").replace(/\D/g, "").length !== 6;

  return (
    <div className="d5-chamber">
      <div className="d5-chamber-hd">
        <div className="d5-chamber-title">
          <span className="d5-ico-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          Tab 1 · Customer Details
        </div>
        <div className="d5-inline-row">
          <label className="d5-hd-field">
            <span>Date</span>
            <DatePicker
              compact
              value={toISODate(booking.bookingDate || todayDDMMYYYY())}
              onChange={(iso) => onPatch({ bookingDate: iso ? formatDateDDMMYYYY(iso) : "" })}
            />
          </label>
          <label className="d5-hd-field">
            <span>Sales Exec</span>
            <input
              value={booking.salesExec || ""}
              placeholder="Sales Exec"
              onChange={(e) => onPatch({ salesExec: e.target.value })}
            />
          </label>
          <span className="d5-tag" style={isNewBooking ? { background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d" } : undefined}>
            {isNewBooking ? "NEW DRAFT · Enter Name + Mobile to auto-save" : booking.bookingNo}
          </span>
        </div>
      </div>

      {/* Exact Google Sheet order: Left 1→6, Right 7→11 (PAN added at #9) */}
      <div className="d5-cols-2">
        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">1</span>Type of Passing</label>
            <select
              value={passingVal}
              style={missStyle(!passingVal)}
              onChange={(e) => onPassingChange(e.target.value as PassingTick)}
            >
              <option value="" disabled>Select passing type...</option>
              <option value="MH-61">MH-61</option>
              <option value="BH">BH Series</option>
              <option value="MH-14">MH-14</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">2</span>Type of Purchase</label>
            <select
              value={booking.bookingType ?? ""}
              style={missStyle(!booking.bookingType)}
              onChange={(e) => onBookingTypeChange(e.target.value as BookingType)}
            >
              <option value="" disabled>Select purchase type...</option>
              <option value="Normal">Normal Booking</option>
              <option value="CSD">CSD Defence</option>
              <option value="Corporate">Corporate</option>
              <option value="BH">BH</option>
            </select>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">3</span>Name</label>
            <div className="d5-name-split">
              <input
                value={booking.name || ""}
                placeholder="First name"
                style={missStyle(!(booking.name || "").trim())}
                onChange={(e) => onPatch({ name: e.target.value.toUpperCase() })}
              />
              <input
                value={booking.middleName || ""}
                placeholder="Middle name"
                onChange={(e) => onPatch({ middleName: e.target.value.toUpperCase() })}
              />
              <input
                value={booking.lastName || ""}
                placeholder="Last name"
                onChange={(e) => onPatch({ lastName: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">4</span>Address</label>
            <input
              value={booking.address || ""}
              placeholder="e.g. Flat 402, Koregaon Park, Pune"
              style={missStyle(!(booking.address || "").trim())}
              onChange={(e) => onPatch({ address: e.target.value })}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">5</span>Telephone</label>
            <div className="d5-inline-row">
              <input
                type="tel"
                maxLength={10}
                value={phoneVisible ? rawPhone : maskedPhone}
                placeholder="e.g. 9876543210"
                readOnly={!phoneVisible}
                onChange={(e) => onPatch({ phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                style={{ flex: 1, ...missStyle(isPhoneMissing) }}
              />
              {!isNewBooking && (
                <button
                  type="button"
                  className={`d5-ibtn ${showFullPhone ? "eye-g" : "eye-r"}`}
                  title={showFullPhone ? "Hide phone number" : "Reveal full phone number"}
                  onClick={onTogglePhone}
                >
                  <IconView />
                </button>
              )}
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">6</span>Email</label>
            <input
              type="email"
              value={booking.email || ""}
              placeholder="e.g. name@example.com"
              onChange={(e) => onPatch({ email: e.target.value })}
            />
          </div>
        </div>

        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">7</span>PIN Code</label>
            <input
              className="d5-mono"
              inputMode="numeric"
              maxLength={6}
              value={booking.pinCode || ""}
              placeholder="e.g. 411001"
              style={missStyle(isPinMissing)}
              onChange={(e) => onPatch({ pinCode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">8</span>Age</label>
            <input
              className="d5-mono"
              type="number"
              min={18}
              max={99}
              value={booking.age ? String(booking.age) : ""}
              placeholder="e.g. 28"
              style={missStyle(!booking.age)}
              onChange={(e) => onPatch({ age: e.target.value ? Number(e.target.value) : 0 })}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">9</span>PAN No.</label>
            <input
              className="d5-mono"
              maxLength={10}
              value={booking.pan || ""}
              placeholder="e.g. ABCDE1234F"
              style={missStyle(!(booking.pan || "").trim())}
              onChange={(e) => onPatch({ pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) })}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">10</span>Nominee Name</label>
            <input
              value={booking.nominee || ""}
              placeholder="e.g. Full name of nominee"
              style={missStyle(!(booking.nominee || "").trim())}
              onChange={(e) => onPatch({ nominee: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">11</span>Relationship</label>
            <select
              value={booking.nomineeRelationship || ""}
              style={missStyle(!(booking.nomineeRelationship || "").trim())}
              onChange={(e) => onPatch({ nomineeRelationship: e.target.value })}
            >
              <option value="">Select relationship...</option>
              {RELATIONSHIPS.map((rel) => (
                <option key={rel} value={rel}>{rel}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
