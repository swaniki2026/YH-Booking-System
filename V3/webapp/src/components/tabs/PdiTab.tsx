"use client";

import React from "react";
import type { AccessoryItem, ApprovalsState, BookingRecord, DocumentItem, UserRole } from "@/lib/types";
import { SharedTabDocRow } from "./SharedTabDocRow";

const fmtINR = (n: number) => `₹ ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

interface PdiTabProps {
  booking: BookingRecord;
  role: UserRole;
  accessories: AccessoryItem[];
  stdAccTotal: number;
  optAccTotal: number;
  onViewDoc: (doc: DocumentItem) => void;
  onUploadDocFile: (doc: DocumentItem, file: File) => void;
  onDownloadDoc: (doc: DocumentItem) => void;
  onDeleteDoc: (doc: DocumentItem) => void;
  onUpdateApprovals: (patch: Partial<ApprovalsState>, msg: string) => void;
  onToast: (msg: string) => void;
}

export function PdiTab({
  booking,
  role,
  accessories,
  stdAccTotal,
  optAccTotal,
  onViewDoc,
  onUploadDocFile,
  onDownloadDoc,
  onDeleteDoc,
  onUpdateApprovals,
  onToast,
}: PdiTabProps) {
  const pdiDone = Boolean(booking.approvals.pdiCompletedAt);
  const valOf = (key: string) => booking.pricing.find((p) => p.key === key)?.val ?? 0;
  const ridingGearVal = valOf("gear") || valOf("helmets") || 0;
  const ewRequired = Boolean(booking.ewSelected ?? valOf("ew") > 0);
  const rsaRequired = Boolean(booking.rsaSelected ?? valOf("rsa") > 0);
  const accBillRequired = accessories.some((a) => a.checked);

  const ewDoc = booking.docs.find((d) => d.key === "ew_doc");
  const rsaDoc = booking.docs.find((d) => d.key === "rsa_doc");
  const accBillDoc = booking.docs.find((d) => d.key === "acc_bill");

  return (
    <div className="d5-chamber">
      <div className="d5-chamber-hd">
        <div className="d5-chamber-title">
          <span className="d5-ico-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
          </span>
          Tab 5 · PDI (Post-RTO Submission)
        </div>
        <span className="d5-tag opt">Mandatory * only when selected in Tab 2</span>
      </div>

      {/* Exact Google Sheet order: Left 1→3, Right 4→6 */}
      <div className="d5-cols-2">
        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">1</span>Std Acc</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(stdAccTotal)}</span>
              <span className="d5-tag">From Tab 2</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">2</span>Optional</label>
            <div className="d5-readonly-val d5-mono">
              <span>{fmtINR(optAccTotal)}</span>
              <span className="d5-tag">From Tab 2</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl">
              <span className="d5-step-num">3</span>EW{ewRequired ? " *" : ""}
            </label>
            <SharedTabDocRow
              doc={ewDoc}
              label="Extended Warranty Doc"
              badge={ewRequired ? "REQ" : "N/A"}
              isOptional={!ewRequired}
              onView={onViewDoc}
              onUploadFile={onUploadDocFile}
              onDownload={onDownloadDoc}
              onDelete={onDeleteDoc}
              onMissingToast={onToast}
            />
          </div>
        </div>

        <div className="d5-col-stack">
          <div className="d5-sheet-row">
            <label className="d5-row-lbl">
              <span className="d5-step-num">4</span>RSA{rsaRequired ? " *" : ""}
            </label>
            <SharedTabDocRow
              doc={rsaDoc}
              label="Roadside Assistance Doc"
              badge={rsaRequired ? "REQ" : "N/A"}
              isOptional={!rsaRequired}
              onView={onViewDoc}
              onUploadFile={onUploadDocFile}
              onDownload={onDownloadDoc}
              onDelete={onDeleteDoc}
              onMissingToast={onToast}
            />
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl"><span className="d5-step-num">5</span>Riding Gear</label>
            <div className="d5-readonly-val d5-mono">
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {booking.ridingGearName ? `${booking.ridingGearName} · ` : ""}
                {fmtINR(ridingGearVal)}
              </span>
              <span className="d5-tag">From Tab 2</span>
            </div>
          </div>

          <div className="d5-sheet-row">
            <label className="d5-row-lbl">
              <span className="d5-step-num">6</span>Acc Bill{accBillRequired ? " *" : ""}
            </label>
            <SharedTabDocRow
              doc={accBillDoc}
              label="Accessories Bill"
              badge={accBillRequired ? "REQ" : "N/A"}
              isOptional={!accBillRequired}
              onView={onViewDoc}
              onUploadFile={onUploadDocFile}
              onDownload={onDownloadDoc}
              onDelete={onDeleteDoc}
              onMissingToast={onToast}
            />
          </div>
        </div>
      </div>

      <div className="d5-chamber-ft" style={{ marginTop: "auto" }}>
        <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#475569" }}>
          {pdiDone
            ? `PDI Completed ✓ by ${booking.approvals.pdiCompletedBy || role}`
            : "Once accessories fitting & applicable proofs (EW/RSA/Acc Bill) are done, hand off to HSRP / Delivery:"}
        </span>
        <button
          type="button"
          className={`d5-btn-ok${pdiDone ? " done" : ""}`}
          onClick={() => {
            if (pdiDone) {
              onUpdateApprovals(
                { pdiCompletedAt: undefined, pdiCompletedBy: undefined },
                "PDI Completed flag reverted."
              );
            } else {
              onUpdateApprovals(
                { pdiCompletedAt: new Date().toISOString(), pdiCompletedBy: role },
                "PDI marked Complete ✓ — handed off to HSRP / Delivery!"
              );
            }
          }}
        >
          {pdiDone ? "PDI Complete ✓ (Undo)" : "PDI Complete ✓"}
        </button>
      </div>
    </div>
  );
}
