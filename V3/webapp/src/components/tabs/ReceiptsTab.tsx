"use client";

import React, { useRef, useState } from "react";
import type { ApprovalsState, BookingRecord, ReceiptItem, ReceiptMode, UserRole } from "@/lib/types";
import { formatDateDDMMYYYY, todayDDMMYYYY, toISODate } from "@/lib/booking-utils";
import { DatePicker } from "../DatePicker";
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
  const [sendBackFrom, setSendBackFrom] = useState<"SM/GM" | "Accounts" | null>(null);
  const [sendBackNote, setSendBackNote] = useState("");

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
            <div style={{ padding: 18, border: "1px dashed #cbd5e1", borderRadius: 10, color: "#64748b", textAlign: "center", fontSize: "calc(13px * var(--yh-scale))" }}>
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
                  <DatePicker
                    compact
                    style={{ width: 98, height: 30 }}
                    value={toISODate(r.date || todayDDMMYYYY())}
                    onChange={(iso) => onReceiptChange(idx, { date: iso ? formatDateDDMMYYYY(iso) : "" })}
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

          {booking.approvals.sentBackReason && (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 9,
                background: "#fffbeb",
                border: "1.5px solid #f59e0b",
                color: "#92400e",
                fontSize: "calc(12px * var(--yh-scale))",
                fontWeight: 700,
              }}
            >
              ↩ Sent back to Sales Exec by {booking.approvals.sentBackBy || "Reviewer"}: {booking.approvals.sentBackReason}
            </div>
          )}

          <div className={`d5-approval-card${booking.approvals.passingOk ? " approved" : ""}`}>
            <span>SALES APPROVAL (SM/GM)</span>
            <div className="d5-inline-row">
              {!booking.approvals.passingOk && (
                <button
                  type="button"
                  className="d5-btn-soft"
                  onClick={() => {
                    setSendBackFrom("SM/GM");
                    setSendBackNote("");
                  }}
                >
                  ↩ Send Back
                </button>
              )}
              <button
                type="button"
                className={`d5-btn-maroon${booking.approvals.passingOk ? " approved" : ""}`}
                onClick={() =>
                  onUpdateApprovals(
                    !booking.approvals.passingOk
                      ? { passingOk: true, sentBackReason: undefined, sentBackBy: undefined, sentBackAt: undefined }
                      : { passingOk: false },
                    !booking.approvals.passingOk
                      ? "Step 1: OK for Passing - SM/GM approved!"
                      : "Step 1: OK for Passing - SM/GM reverted."
                  )
                }
              >
                {booking.approvals.passingOk ? "Approved ✓" : "Approve SM/GM"}
              </button>
            </div>
          </div>

          <div
            className={`d5-approval-card${booking.approvals.accountsOk ? " approved" : ""}`}
            style={!booking.approvals.passingOk && !booking.approvals.accountsOk ? { opacity: 0.65 } : undefined}
          >
            <span>ACCOUNTS APPROVAL *</span>
            <div className="d5-inline-row">
              {booking.approvals.passingOk && !booking.approvals.accountsOk && (
                <button
                  type="button"
                  className="d5-btn-soft"
                  onClick={() => {
                    if (role !== "Accounts" && role !== "Admin") {
                      onToast("Locked: Switch Role to Accounts or Admin.");
                      return;
                    }
                    setSendBackFrom("Accounts");
                    setSendBackNote("");
                  }}
                >
                  ↩ Send Back
                </button>
              )}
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
                    !booking.approvals.accountsOk
                      ? { accountsOk: true, taxPressName: role, sentBackReason: undefined, sentBackBy: undefined, sentBackAt: undefined }
                      : { accountsOk: false, taxPressName: "" },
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

          {sendBackFrom && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                background: "#fff5f6",
                border: "1.5px solid #fca5a5",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <strong style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#991b1b" }}>
                Send back to Sales Exec (from {sendBackFrom}) — reason:
              </strong>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Receipt unclear / balance mismatch / update PAN"
                value={sendBackNote}
                onChange={(e) => setSendBackNote(e.target.value)}
                style={{
                  height: 32,
                  border: "1px solid #cbd5e1",
                  borderRadius: 7,
                  padding: "0 10px",
                  fontSize: "calc(12.5px * var(--yh-scale))",
                }}
              />
              <div className="d5-inline-row" style={{ justifyContent: "flex-end" }}>
                <button type="button" className="d5-btn-soft" onClick={() => setSendBackFrom(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="d5-btn-red"
                  onClick={() => {
                    const reason = sendBackNote.trim() || "Needs update by Sales Exec";
                    onUpdateApprovals(
                      {
                        passingOk: false,
                        accountsOk: false,
                        sentBackReason: reason,
                        sentBackBy: sendBackFrom,
                        sentBackAt: new Date().toISOString(),
                      },
                      `Sent back to Sales Exec by ${sendBackFrom}: ${reason}`
                    );
                    setSendBackFrom(null);
                    setSendBackNote("");
                  }}
                >
                  Confirm Send Back
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
