"use client";

import React, { useMemo } from "react";
import type { ApprovalsState, BookingRecord, DocumentItem, UserRole } from "@/lib/types";
import { evaluateSmartKycAndRto } from "@/lib/model-master";
import { SharedTabDocRow } from "./SharedTabDocRow";

interface DocVaultTabProps {
  booking: BookingRecord;
  role: UserRole;
  onViewDoc: (doc: DocumentItem) => void;
  onUploadDocFile: (doc: DocumentItem, file: File) => void;
  onDownloadDoc: (doc: DocumentItem) => void;
  onDeleteDoc: (doc: DocumentItem) => void;
  onOpenQr: () => void;
  onUpdateApprovals: (patch: Partial<ApprovalsState>, msg: string) => void;
  onToast: (msg: string) => void;
}

export function DocVaultTab({
  booking,
  role,
  onViewDoc,
  onUploadDocFile,
  onDownloadDoc,
  onDeleteDoc,
  onOpenQr,
  onUpdateApprovals,
  onToast,
}: DocVaultTabProps) {
  const kycEval = useMemo(() => evaluateSmartKycAndRto(booking), [booking]);

  // Move any uploaded OPTIONAL document up into the top section automatically!
  const { topDocs, optionalDocs } = useMemo(() => {
    const top: DocumentItem[] = [];
    const opt: DocumentItem[] = [];
    for (const d of booking.docs) {
      const isReq = kycEval.requiredKeys.has(d.key);
      if (isReq || d.uploaded) top.push(d);
      else opt.push(d);
    }
    return { topDocs: top, optionalDocs: opt };
  }, [booking.docs, kycEval]);

  const submitted = Boolean(booking.approvals.parivahanSubmittedAt);

  return (
    <div className="d5-chamber" style={{ padding: "12px 18px" }}>
      <div className="d5-chamber-hd" style={{ marginBottom: 8, paddingBottom: 8 }}>
        <div className="d5-chamber-title">
          <span className="d5-ico-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
          </span>
          Tab 4 · Doc Vault
        </div>
        <div className="d5-inline-row">
          <span className={`d5-tag ${kycEval.readyCount >= kycEval.requiredCount ? "ok" : "miss"}`}>
            {kycEval.readyCount}/{kycEval.requiredCount} Required · 200 KB max
          </span>
          <button type="button" className="d5-btn-red" onClick={onOpenQr}>
            Customer KYC / QR
          </button>
        </div>
      </div>

      <div className="d5-vault-scroll">
        <div className="d5-vault-sec-lbl" style={{ marginTop: 0 }}>
          Required Documents ({topDocs.length})
        </div>
        <div className="d5-rto-grid">
          {topDocs.map((doc) => {
            const isReq = kycEval.requiredKeys.has(doc.key);
            return (
              <SharedTabDocRow
                key={doc.key}
                doc={doc}
                label={doc.name}
                badge={isReq ? doc.catLabel : "OPT"}
                isOptional={!isReq}
                compact
                onView={onViewDoc}
                onUploadFile={onUploadDocFile}
                onDownload={onDownloadDoc}
                onDelete={onDeleteDoc}
                onMissingToast={onToast}
              />
            );
          })}
        </div>

        <div className="d5-vault-sec-lbl">
          Optional Documents ({optionalDocs.length})
        </div>
        <div className="d5-opt-grid">
          {optionalDocs.map((doc) => (
            <SharedTabDocRow
              key={doc.key}
              doc={doc}
              label={doc.name}
              badge={doc.catLabel}
              isOptional
              compact
              onView={onViewDoc}
              onUploadFile={onUploadDocFile}
              onDownload={onDownloadDoc}
              onDelete={onDeleteDoc}
              onMissingToast={onToast}
            />
          ))}
        </div>
      </div>

      <div className="d5-chamber-ft">
        <span style={{ fontSize: "calc(12px * var(--yh-scale))", color: "#475569" }}>
          {submitted
            ? `Parivahan Submitted ✓ by ${booking.approvals.parivahanSubmittedBy || role}`
            : "Once all docs are submitted on Parivahan Vahan 4.0, mark submitted:"}
        </span>
        <button
          type="button"
          className={`d5-btn-ok${submitted ? " done" : ""}`}
          onClick={() => {
            if (submitted) {
              onUpdateApprovals(
                { parivahanSubmittedAt: undefined, parivahanSubmittedBy: undefined },
                "Parivahan Submitted flag reverted."
              );
            } else {
              onUpdateApprovals(
                { parivahanSubmittedAt: new Date().toISOString(), parivahanSubmittedBy: role },
                "Marked Parivahan Submitted ✓!"
              );
            }
          }}
        >
          {submitted ? "Submitted ✓ (Undo)" : "Parivahan Submitted ✓"}
        </button>
      </div>
    </div>
  );
}
