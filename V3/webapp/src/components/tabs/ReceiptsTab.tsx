"use client";

import React, { useRef } from "react";
import type { ApprovalsState, BookingRecord, ReceiptItem, ReceiptMode, UserRole } from "@/lib/types";
import { formatDateDDMMYYYY, todayDDMMYYYY } from "@/lib/booking-utils";
import { IconDelete, IconDownload, IconUpload, IconView } from "../Icons";

const fmtINR = (n: number) => `₹ ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface ReceiptsTabProps {
  booking: BookingRecord;
  role: UserRole;
  due: number;
  paid: number;
  balance: number;
  onAddReceipt: () => void;
  onReceiptChange: (idx: number, patch: Partial<ReceiptItem>) => void;
  onDeleteReceipt: (idx: number) => void;
  onViewReceipt: (r: ReceiptItem, idx: number) => void;
  onUpdateApprovals: (patch: Partial<ApprovalsState>, msg: string) => void;
  onToast: (msg: string) => void;
}

export function ReceiptsTab({
  booking,
  role,
  due,
  paid,
  balance,
  onAddReceipt,
  onReceiptChange,
  onDeleteReceipt,
  onViewReceipt,
  onUpdateApprovals,
  onToast,
}: ReceiptsTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadIdxRef = useRef<number | null>(null);

  return (
    <div className="d5-chamber">
      <div className="d5-chamber-hd">
        <div className="d5-chamber-title">
          <span className="d5-ico-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
              <line x1="8" y1="8" x2="16" y2="8" />
              <line x1="8" y1="12" x2="16" y2="12" />
              <line x1="8" y1="16" x2="13" y2="16" />
            </svg>
          </span>
          Tab 3 · Receipts
        </div>
        <button type="button" className="d5-btn-red" onClick={onAddReceipt}>
          + Add Receipt
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          const idx = uploadIdxRef.current;
          e.target.value = "";
          if (!file || idx === null) return;
          const reader = new FileReader();
          reader.onload = () => {
            onReceiptChange(idx, {
              uploaded: true,
              sizeKB: Math.max(1, Math.round(file.size / 1024)),
              dataUrl: String(reader.result || ""),
            });
            onToast("Receipt copy attached.");
          };
          reader.readAsDataURL(file);
        }}
      />

      <div className="d5-cols-2">
        <div className="d5-col-stack" style={{ maxHeight: "calc(100dvh - 280px)", overflowY: "auto", paddingRight: 4 }}>
          {booking.receipts.length === 0 ? (
            <div style={{ padding: 18, border: "1px dashed #cbd5e1", borderRadius: 10, color: "#64748b", textAlign: "center", fontSize: 13 }}>
              No receipts yet — click <strong>+ Add Receipt</strong> to add Receipt 1 (starts at <strong>0</strong>).
            </div>
          ) : (
            booking.receipts.map((r, idx) => (
              <div key={`${r.label}_${idx}`} className={`d5-doc-row ${r.uploaded ? "ok-row" : "miss-row"}`}>
                <div className="d5-doc-left">
                  <span className={`d5-tag ${r.uploaded ? "ok" : ""}`}>{idx + 1}</span>
                  <input
                    className="d5-rcpt-in"
                    style={{ width: 72 }}
                    placeholder="e.g. R1"
                    value={r.receiptNo ?? ""}
                    onChange={(e) => onReceiptChange(idx, { receiptNo: e.target.value })}
                  />
                  <input
                    className="d5-rcpt-in d5-mono"
                    style={{ width: 92 }}
                    placeholder="DD-MM-YYYY"
                    value={formatDateDDMMYYYY(r.date) || todayDDMMYYYY()}
                    onChange={(e) => onReceiptChange(idx, { date: e.target.value })}
                  />
                  <select
                    className="d5-rcpt-in"
                    style={{ width: 78 }}
                    value={r.mode}
                    onChange={(e) => onReceiptChange(idx, { mode: e.target.value as ReceiptMode })}
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Online">Online</option>
                    <option value="Card">Card</option>
                    <option value="Financier">Financier</option>
                    <option value="JV">JV</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                  <input
                    className="d5-rcpt-in d5-mono"
                    style={{ width: 88, textAlign: "right" }}
                    type="number"
                    placeholder="0"
                    value={r.amount}
                    onChange={(e) => onReceiptChange(idx, { amount: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="d5-acts">
                  <button
                    type="button"
                    className={`d5-ibtn ${r.uploaded ? "eye-g" : "eye-r"}`}
                    title={r.uploaded ? "View receipt" : "Receipt not uploaded yet"}
                    onClick={() => onViewReceipt(r, idx)}
                  >
                    <IconView />
                  </button>
                  <button
                    type="button"
                    className="d5-ibtn"
                    title="Upload receipt copy"
                    onClick={() => {
                      uploadIdxRef.current = idx;
                      fileRef.current?.click();
                    }}
                  >
                    <IconUpload />
                  </button>
                  <button
                    type="button"
                    className="d5-ibtn"
                    title="Download receipt"
                    onClick={() => {
                      if (r.dataUrl) {
                        const a = document.createElement("a");
                        a.href = r.dataUrl;
                        a.download = `RECEIPT_${r.receiptNo ?? idx + 1}.pdf`;
                        a.click();
                      }
                      onToast(`Receipt ${r.receiptNo ?? r.label} ready.`);
                    }}
                  >
                    <IconDownload />
                  </button>
                  <button
                    type="button"
                    className="d5-ibtn del"
                    title="Delete receipt"
                    onClick={() => onDeleteReceipt(idx)}
                  >
                    <IconDelete />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl">Total Due</label>
            <div className="d5-readonly-val d5-mono"><span>{fmtINR(due)}</span></div>
          </div>
          <div className="d5-sheet-row">
            <label className="d5-row-lbl">Paid</label>
            <div className="d5-readonly-val d5-mono" style={{ background: "#f0fdf4", borderColor: "#86efac", color: "#166534" }}>
              <span>{fmtINR(paid)}</span>
            </div>
          </div>
          <div className="d5-sheet-row">
            <label className="d5-row-lbl">Balance</label>
            <div className="d5-readonly-val d5-mono" style={{ background: "#fef2f2", borderColor: "#fca5a5", color: "#dc2626" }}>
              <span>{fmtINR(balance)}</span>
            </div>
          </div>

          <div className="d5-col-sep" />

          <div className="d5-approval-card">
            <span>SALES APPROVAL (SM/GM)</span>
            <button
              type="button"
              className={`d5-btn-maroon${booking.approvals.passingOk ? " approved" : ""}`}
              onClick={() =>
                onUpdateApprovals(
                  { passingOk: !booking.approvals.passingOk },
                  !booking.approvals.passingOk
                    ? "Step 1: OK for Passing - SM/GM approved!"
                    : "Step 1: OK for Passing - SM/GM reverted."
                )
              }
            >
              {booking.approvals.passingOk ? "Approved ✓" : "Approve SM/GM"}
            </button>
          </div>

          <div className="d5-approval-card" style={!booking.approvals.passingOk && !booking.approvals.accountsOk ? { opacity: 0.65 } : undefined}>
            <span>ACCOUNTS APPROVAL *</span>
            <button
              type="button"
              className={`d5-btn-maroon${booking.approvals.accountsOk ? " approved" : ""}`}
              onClick={() => {
                if (!booking.approvals.accountsOk && !booking.approvals.passingOk) {
                  onToast("Blocked: SM/GM approval (Step 1) is required before Accounts OK.");
                  return;
                }
                if (role !== "Accounts" && role !== "Admin") {
                  onToast("Locked: Switch Role to Accounts or Admin.");
                  return;
                }
                onUpdateApprovals(
                  {
                    accountsOk: !booking.approvals.accountsOk,
                    taxPressName: !booking.approvals.accountsOk ? role : "",
                  },
                  !booking.approvals.accountsOk ? "Step 2: Accounts OK approved!" : "Accounts OK reverted."
                );
              }}
            >
              {booking.approvals.accountsOk
                ? "Approved ✓"
                : booking.approvals.passingOk
                  ? "Approve Accounts"
                  : "Pending SM/GM"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
