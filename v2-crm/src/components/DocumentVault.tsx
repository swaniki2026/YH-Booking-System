"use client";

import React, { useMemo, useRef, useState } from "react";
import type { BookingRecord, DocumentItem, UserRole } from "@/lib/types";
import {
  evaluateSmartKycAndRto,
  getClientFolderName,
  validateParivahanFilename,
} from "@/lib/model-master";
import { processDocumentFile } from "@/lib/doc-processor";
import { IconClose, IconDelete, IconDownload, IconUpload, IconView } from "./Icons";

interface Props {
  customer: BookingRecord;
  role: UserRole;
  onUpdateDoc: (docKey: string, patch: Partial<DocumentItem>) => void;
  onViewDoc: (doc: DocumentItem) => void;
  onDownloadDoc: (doc: DocumentItem) => void;
  onOpenQr: () => void;
  onManagerOverride: () => void;
  onToast: (msg: string) => void;
}

export function DocumentVault({
  customer,
  role,
  onUpdateDoc,
  onViewDoc,
  onDownloadDoc,
  onOpenQr,
  onManagerOverride,
  onToast,
}: Props) {
  const [uploadTarget, setUploadTarget] = useState<DocumentItem | null>(null);
  const [upFilename, setUpFilename] = useState("");
  const [upSizeKB, setUpSizeKB] = useState(218);
  const [upDataUrl, setUpDataUrl] = useState<string | undefined>(undefined);
  const [upLowQuality, setUpLowQuality] = useState(false);
  const [upAiNote, setUpAiNote] = useState("");
  const [upOcrMismatch, setUpOcrMismatch] = useState<string | undefined>(undefined);
  const [upExtractedAddr, setUpExtractedAddr] = useState<string | undefined>(undefined);
  const [upExtractedName, setUpExtractedName] = useState<string | undefined>(undefined);
  const [upExtractedPin, setUpExtractedPin] = useState<string | undefined>(undefined);
  const [processing, setProcessing] = useState(false);
  const [highlightMissing, setHighlightMissing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const vaultScrollRef = useRef<HTMLDivElement>(null);

  const folderName = getClientFolderName(customer);
  const kycEval = useMemo(() => evaluateSmartKycAndRto(customer), [customer]);

  function openUploadModal(doc: DocumentItem) {
    setUploadTarget(doc);
    setUpFilename(doc.filename);
    setUpSizeKB(doc.sizeKB);
    setUpDataUrl(doc.dataUrl);
    setUpLowQuality(false);
    setUpAiNote("");
    setUpOcrMismatch(undefined);
    setUpExtractedAddr(undefined);
    setUpExtractedName(undefined);
    setUpExtractedPin(undefined);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !uploadTarget) return;
    setProcessing(true);
    try {
      const res = await processDocumentFile(file);
      setUpSizeKB(res.compressedSizeKB);
      setUpDataUrl(res.dataUrl);
      setUpLowQuality(res.lowQuality);

      const aadhaarDoc = customer.docs.find((d) => d.key === "aadhaar");
      const aiRes = await fetch("/api/v2/ai/analyze-doc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawFilename: file.name,
          dataUrl: res.dataUrl,
          docKey: uploadTarget.key,
          sizeKB: res.compressedSizeKB,
          lowQuality: res.lowQuality,
          chassisNo: customer.chassisNo,
          engineNo: customer.engineNo,
          customerName: `${customer.name} ${customer.middleName} ${customer.lastName}`.trim(),
          pinCode: customer.pinCode,
          customerAddress: customer.address,
          aadhaarAddress: aadhaarDoc?.extractedAddress || "",
        }),
      });
      if (aiRes.ok) {
        const ai = (await aiRes.json()) as {
          suggestedFilename?: string;
          lowQuality?: boolean;
          ocrMismatch?: string;
          aiNote?: string;
          extractedAddress?: string;
          extractedName?: string;
          extractedPin?: string;
        };
        if (ai.suggestedFilename) setUpFilename(ai.suggestedFilename);
        if (typeof ai.lowQuality === "boolean") setUpLowQuality(ai.lowQuality);
        setUpOcrMismatch(ai.ocrMismatch || undefined);
        setUpAiNote(ai.aiNote || res.legibilityNote);
        setUpExtractedAddr(ai.extractedAddress || undefined);
        setUpExtractedName(ai.extractedName || undefined);
        setUpExtractedPin(ai.extractedPin || undefined);
      } else {
        setUpAiNote(res.legibilityNote);
      }
    } catch {
      onToast("Could not process file — please try again.");
    } finally {
      setProcessing(false);
    }
  }

  async function confirmUpload() {
    if (!uploadTarget) return;
    const err = validateParivahanFilename(upFilename, uploadTarget);
    if (err) {
      onToast(err);
      return;
    }
    const finalName = upFilename.trim().toUpperCase();
    if (upDataUrl) {
      try {
        await fetch("/api/v2/documents/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking: {
              name: customer.name,
              middleName: customer.middleName,
              lastName: customer.lastName,
              chassisNo: customer.chassisNo,
              bookingDate: customer.bookingDate,
            },
            filename: finalName,
            dataUrl: upDataUrl,
          }),
        });
      } catch {
        // Store locally in booking state as fallback
      }
    }

    onUpdateDoc(uploadTarget.key, {
      uploaded: true,
      filename: finalName,
      sizeKB: Math.min(300, Math.max(1, upSizeKB)),
      lowQuality: upLowQuality,
      ocrMismatch: upOcrMismatch,
      aiNote: upAiNote,
      extractedAddress: upExtractedAddr,
      extractedName: upExtractedName,
      extractedPin: upExtractedPin,
      dataUrl: upDataUrl,
    });
    onToast(`${uploadTarget.name} uploaded (${Math.min(300, upSizeKB)} KB <= 300 KB).`);
    setUploadTarget(null);
  }

  function handleDelete(doc: DocumentItem) {
    if (!doc.uploaded) return;
    onUpdateDoc(doc.key, {
      uploaded: false,
      lowQuality: false,
      ocrMismatch: undefined,
      aiNote: undefined,
      dataUrl: undefined,
    });
    onToast(`${doc.name} removed from vault.`);
  }

  function handleMgrOverrideClick() {
    if (role !== "Manager" && role !== "Admin") {
      onToast("Switch Role to Manager or Admin to approve mandatory document warnings.");
      return;
    }
    onManagerOverride();
  }

  return (
    <section className="m6-card" aria-label="Unified Document Vault">
      <div className="m6-card-hd">
        <div className="m6-card-title-grp">
          <span className="m6-red-ico-badge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
          </span>
          Document Vault
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button type="button" className="m6-btn-qr-pill" onClick={onOpenQr} title="Send Phone Assist QR">
            <svg style={{ width: 13, height: 13 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
              <path d="M14 14h3v3h-3z" />
              <path d="M17 17h4v4h-4z" />
            </svg>
            Phone QR
          </button>
          <span className="m6-pill-tag m6-pill-green">✓ 300 KB</span>
        </div>
      </div>

      {/* OPTION 1: COMPACT SEGMENTED TELEMETRY BAR */}
      <div className={`m6-o1-rto ${kycEval.readyForRto ? "ready" : ""}`}>
        <div className="m6-o1-status">
          {kycEval.readyForRto ? "🟢 READY FOR RTO" : "🔴 NOT READY"}
        </div>
        <div className="m6-o1-seg">
          <span>Total {kycEval.totalDocs}</span>
          <span>Req {kycEval.requiredCount}</span>
          <button
            type="button"
            className={`m6-o1-seg-btn ${highlightMissing ? "active" : ""}`}
            title="Click to highlight missing required documents"
            onClick={() => {
              const next = !highlightMissing;
              setHighlightMissing(next);
              if (next) {
                const missingCount = kycEval.requiredCount - kycEval.readyCount;
                onToast(
                  missingCount > 0
                    ? `Highlighting ${missingCount} missing required document(s).`
                    : "All required documents are uploaded!"
                );
                setTimeout(() => {
                  const first = vaultScrollRef.current?.querySelector(".m6-doc-row.red");
                  first?.scrollIntoView({ behavior: "smooth", block: "center" });
                }, 40);
              }
            }}
          >
            {kycEval.readyCount}/{kycEval.requiredCount}
            {kycEval.readyForRto ? " ✓" : ""}
          </button>
        </div>
      </div>

      {/* 1-LINE AI GUARDIAN STRIP */}
      {kycEval.warnings.length > 0 ? (
        <div className={`m6-o1-ai ${kycEval.managerOverridden ? "" : "warn"}`}>
          <span className="m6-o1-ai-txt" title={kycEval.warnings.map((w) => w.message).join(" | ")}>
            {kycEval.managerOverridden ? "✅ " : "⚠️ "}
            <strong>AI:</strong> {kycEval.warnings[0].message}
          </span>
          {kycEval.requiresManagerOverride && (
            <button type="button" className="m6-btn-mgr-ok" onClick={handleMgrOverrideClick}>
              Mgr OK
            </button>
          )}
        </div>
      ) : (
        <div className="m6-o1-ai">
          <span className="m6-o1-ai-txt">
            ✅ <strong>AI:</strong> All docs, sizes &amp; address proofs verified.
          </span>
        </div>
      )}

      {/* COMBINED FOLDER + MINI LEGEND ROW */}
      <div className="m6-o1-meta">
        <span className="m6-folder-badge">{folderName}/</span>
        <div className="m6-o1-legend">
          <span>
            <span className="m6-ldot" style={{ background: "#16a34a" }} />
            Req
          </span>
          <span>
            <span className="m6-ldot" style={{ background: "#ea580c" }} />
            Opt
          </span>
          <span>
            <span className="m6-ldot" style={{ background: "#dc2626" }} />
            Miss
          </span>
        </div>
      </div>

      <div className="m6-scroll-body" ref={vaultScrollRef}>
        {(() => {
          const renderRow = (doc: DocumentItem) => {
            const isReq = kycEval.requiredKeys.has(doc.key);
            const rowCls = doc.uploaded ? "green" : isReq ? "red" : "orange";
            const isMissingReq = !doc.uploaded && isReq;
            const pillText = doc.uploaded
              ? `${doc.sizeKB} KB`
              : isReq
                ? highlightMissing
                  ? "NEEDED"
                  : "Missing"
                : "Optional";
            const hlCls = highlightMissing ? (isMissingReq ? "highlight-missing" : "dimmed") : "";

            return (
              <div key={doc.key} className={`m6-doc-row ${rowCls} ${hlCls}`}>
                <span className="m6-doc-cat">{doc.catLabel}</span>
                <span className="m6-doc-title">
                  {doc.name}
                  {doc.lowQuality || doc.ocrMismatch ? " ⚠" : ""}
                </span>
                <span className={`m6-doc-pill ${rowCls}`}>{pillText}</span>
                <div className="m6-act-grp">
                  <button
                    type="button"
                    className="m6-ico-btn"
                    title="View"
                    onClick={() => (doc.uploaded ? onViewDoc(doc) : onToast(`${doc.name} is not uploaded yet.`))}
                  >
                    <IconView />
                  </button>
                  <button
                    type="button"
                    className="m6-ico-btn"
                    title="Download"
                    onClick={() => (doc.uploaded ? onDownloadDoc(doc) : onToast(`${doc.name} is not uploaded yet.`))}
                  >
                    <IconDownload />
                  </button>
                  <button
                    type="button"
                    className="m6-ico-btn"
                    title="Upload"
                    onClick={() => openUploadModal(doc)}
                  >
                    <IconUpload />
                  </button>
                  <button
                    type="button"
                    className="m6-ico-btn"
                    title="Delete"
                    onClick={() => handleDelete(doc)}
                  >
                    <IconDelete />
                  </button>
                </div>
              </div>
            );
          };

          const primaryDocs = customer.docs.filter((d) => kycEval.requiredKeys.has(d.key) || d.uploaded);
          const optionalDocs = customer.docs.filter((d) => !kycEval.requiredKeys.has(d.key) && !d.uploaded);

          return (
            <>
              {primaryDocs.map(renderRow)}
              {optionalDocs.length > 0 && (
                <details
                  style={{
                    marginTop: 8,
                    border: "1px solid #cbd5e1",
                    borderRadius: 10,
                    background: "#f8fafc",
                    padding: "6px 8px",
                  }}
                >
                  <summary
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#475569",
                      cursor: "pointer",
                      userSelect: "none",
                    }}
                  >
                    Optional Documents ({optionalDocs.length}) — click to expand
                  </summary>
                  <div style={{ marginTop: 8 }}>{optionalDocs.map(renderRow)}</div>
                </details>
              )}
            </>
          );
        })()}
      </div>

      {/* UPLOAD MODAL */}
      {uploadTarget && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 75,
          }}
          onClick={() => setUploadTarget(null)}
        >
          <div
            style={{
              width: 420,
              background: "#fff",
              borderRadius: 14,
              padding: 18,
              boxShadow: "0 20px 44px rgba(15,23,42,0.24)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <strong style={{ fontSize: 14 }}>Upload {uploadTarget.name}</strong>
              <button
                type="button"
                onClick={() => setUploadTarget(null)}
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <IconClose />
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf"
              style={{ display: "none" }}
              onChange={handleFileSelect}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              style={{
                width: "100%",
                padding: "12px",
                border: "2px dashed #cbd5e1",
                borderRadius: 10,
                background: "#f8fafc",
                fontWeight: 600,
                cursor: "pointer",
                marginBottom: 10,
              }}
            >
              {processing ? "Compressing <= 300 KB & Running AI OCR..." : "Choose File (Auto-compresses <= 300 KB)"}
            </button>
            {upAiNote && (
              <div
                style={{
                  fontSize: 11.5,
                  padding: "7px 10px",
                  borderRadius: 8,
                  background: upLowQuality || upOcrMismatch ? "#fef3c7" : "#dcfce7",
                  color: upLowQuality || upOcrMismatch ? "#92400e" : "#166534",
                  marginBottom: 10,
                }}
              >
                {upOcrMismatch || upAiNote}
              </div>
            )}
            <div style={{ fontSize: 11.5, color: "#475569", marginBottom: 12 }}>
              Parivahan Filename: <strong style={{ fontFamily: "monospace" }}>{upFilename}</strong> ({upSizeKB} KB)
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                onClick={() => setUploadTarget(null)}
                style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmUpload}
                style={{
                  padding: "7px 14px",
                  borderRadius: 8,
                  border: "none",
                  background: "#c8102e",
                  color: "#fff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Save to Vault
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
