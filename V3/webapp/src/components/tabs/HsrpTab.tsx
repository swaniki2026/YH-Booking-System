"use client";

import React from "react";
import type { ApprovalsState, BookingRecord, DocumentItem, UserRole } from "@/lib/types";
import { SharedTabDocRow } from "./SharedTabDocRow";

interface HsrpTabProps {
  booking: BookingRecord;
  role: UserRole;
  onPatch: (patch: Partial<BookingRecord>) => void;
  onUpdateApprovals: (patch: Partial<ApprovalsState>, msg: string) => void;
  onViewDoc: (doc: DocumentItem) => void;
  onUploadDocFile: (doc: DocumentItem, file: File) => void;
  onDownloadDoc: (doc: DocumentItem) => void;
  onDeleteDoc: (doc: DocumentItem) => void;
  onToast: (msg: string) => void;
}

export function HsrpTab({
  booking,
  role,
  onPatch,
  onUpdateApprovals,
  onViewDoc,
  onUploadDocFile,
  onDownloadDoc,
  onDeleteDoc,
  onToast,
}: HsrpTabProps) {
  const delivered = Boolean(booking.approvals.deliveredAt);
  const taxDoc = booking.docs.find((d) => d.key === "tax");
  const dishaDoc = booking.docs.find((d) => d.key === "disha_pic");
  const hsrpDoc = booking.docs.find((d) => d.key === "hsrp");

  return (
    <div className="d5-chamber">
      <div className="d5-chamber-hd">
        <div className="d5-chamber-title">
          <span className="d5-ico-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          Tab 6 · HSRP
        </div>
        <span className="d5-tag opt">Post-passing stage</span>
      </div>

      {/* Exact Google Sheet order: Left 1→3, Right 4→5 (+ Order Date & Recd Date) */}
      <div className="d5-cols-2">
        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">1</span>Tax Paid Y/N</label>
            <div className={`d5-approval-card${booking.approvals.taxPaid ? " approved" : ""}`}>
              <span>{booking.approvals.taxPaid ? "TAX PAID: YES" : "TAX PAID: NO"}</span>
              <div className="d5-inline-row">
                <button
                  type="button"
                  className={`d5-btn-maroon${booking.approvals.taxPaid ? " approved" : ""}`}
                  onClick={() => {
                    if (!booking.approvals.accountsOk) {
                      onToast("Blocked: Accounts OK is mandatory before marking Tax Paid.");
                      return;
                    }
                    onUpdateApprovals({ taxPaid: true }, "Tax Paid marked YES.");
                  }}
                >
                  Yes
                </button>
                <button
                  type="button"
                  className="d5-btn-soft"
                  onClick={() => onUpdateApprovals({ taxPaid: false }, "Tax Paid marked NO.")}
                >
                  No
                </button>
              </div>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">2</span>Upload Pic</label>
            <SharedTabDocRow
              doc={taxDoc}
              label="Tax Receipt"
              onView={onViewDoc}
              onUploadFile={onUploadDocFile}
              onDownload={onDownloadDoc}
              onDelete={onDeleteDoc}
              onMissingToast={onToast}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">3</span>Enter Number</label>
            <input
              className="d5-mono"
              value={booking.hsrpPlateNumber || ""}
              placeholder="e.g. MH-12-AB-1234"
              onChange={(e) => onPatch({ hsrpPlateNumber: e.target.value.toUpperCase() })}
            />
          </div>
        </div>

        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">4</span>HSRP Order</label>
            <div className="d5-col-stack" style={{ gap: 6 }}>
              <SharedTabDocRow
                doc={dishaDoc}
                label="Disha Portal Pic"
                onView={onViewDoc}
                onUploadFile={onUploadDocFile}
                onDownload={onDownloadDoc}
                onDelete={onDeleteDoc}
                onMissingToast={onToast}
              />
              <label className="d5-inline-row" style={{ fontSize: 11.5, color: "#475569", fontWeight: 700 }}>
                <span style={{ whiteSpace: "nowrap" }}>Order Date:</span>
                <input
                  type="date"
                  style={{ flex: 1, height: 32 }}
                  value={booking.approvals.hsrpOrderDate || ""}
                  onChange={(e) =>
                    onUpdateApprovals(
                      { hsrpOrderDate: e.target.value, hsrpOrdered: Boolean(e.target.value || booking.approvals.hsrpOrdered) },
                      e.target.value ? "HSRP Order Date saved." : "HSRP Order Date cleared."
                    )
                  }
                />
              </label>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">5</span>Recd Pic</label>
            <div className="d5-col-stack" style={{ gap: 6 }}>
              <SharedTabDocRow
                doc={hsrpDoc}
                label="Physical HSRP Plate Pic"
                onView={onViewDoc}
                onUploadFile={onUploadDocFile}
                onDownload={onDownloadDoc}
                onDelete={onDeleteDoc}
                onMissingToast={onToast}
              />
              <label className="d5-inline-row" style={{ fontSize: 11.5, color: "#475569", fontWeight: 700 }}>
                <span style={{ whiteSpace: "nowrap" }}>Recd Date:</span>
                <input
                  type="date"
                  style={{ flex: 1, height: 32 }}
                  value={booking.approvals.hsrpRecdDate || ""}
                  onChange={(e) =>
                    onUpdateApprovals(
                      { hsrpRecdDate: e.target.value, hsrpOrdered: Boolean(e.target.value || booking.approvals.hsrpOrdered) },
                      e.target.value ? "HSRP Received Date saved!" : "HSRP Received Date cleared."
                    )
                  }
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="d5-chamber-ft" style={{ marginTop: "auto" }}>
        <span style={{ fontSize: 12, color: "#475569" }}>
          {delivered
            ? `Vehicle Delivered ✓ by ${booking.approvals.deliveredBy || role}`
            : "Once HSRP plate is received & fitted, close the booking and remove it from the active Work Queue:"}
        </span>
        <button
          type="button"
          className={`d5-btn-ok${delivered ? " done" : ""}`}
          onClick={() => {
            if (delivered) {
              onUpdateApprovals(
                { deliveredAt: undefined, deliveredBy: undefined },
                "Delivered status reverted — booking returned to Work Queue."
              );
            } else {
              onUpdateApprovals(
                { deliveredAt: new Date().toISOString(), deliveredBy: role },
                "Vehicle marked Delivered ✓ — removed from active Work Queue!"
              );
            }
          }}
        >
          {delivered ? "Delivered ✓ (Undo)" : "Mark Delivered ✓"}
        </button>
      </div>
    </div>
  );
}
