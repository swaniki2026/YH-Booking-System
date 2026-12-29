"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DocCornerCropper } from "@/components/DocCornerCropper";
import type { BookingRecord } from "@/lib/types";
import { evaluateSmartKycAndRto, getClientFolderName } from "@/lib/model-master";
import { packageFilesAsPdfUnder300KB } from "@/lib/pdf-packager";

function PhoneCaptureInner() {
  const params = useSearchParams();
  const token = params.get("t") || "";
  const bookingParam = params.get("b") || "";

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [folderName, setFolderName] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const [capturedFiles, setCapturedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [pdfDataUrl, setPdfDataUrl] = useState<string>("");
  const [sizeKB, setSizeKB] = useState<number>(0);
  const [selectedDocKey, setSelectedDocKey] = useState<string>("");
  const [aiGuessKey, setAiGuessKey] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [pendingCrop, setPendingCrop] = useState<{ file: File; append: boolean } | null>(null);

  const camRef = useRef<HTMLInputElement>(null);
  const addPageCamRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const qs = token ? `t=${encodeURIComponent(token)}` : `b=${encodeURIComponent(bookingParam || "DEC-0001-BHAGAT")}`;
        const res = await fetch(`/api/v2/capture/token?${qs}`);
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          booking?: BookingRecord;
          folderName?: string;
          expiresAt?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.ok || !data.booking) {
          setErrMsg(data.error || "Link expired or invalid.");
          return;
        }
        setBooking(data.booking);
        setFolderName(data.folderName || getClientFolderName(data.booking));
        setExpiresAt(data.expiresAt || "");
      } catch {
        if (!cancelled) setErrMsg("Could not connect to Yash Honda server.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token, bookingParam]);

  const kycEval = useMemo(() => (booking ? evaluateSmartKycAndRto(booking) : null), [booking]);

  const sortedDocs = useMemo(() => {
    if (!booking || !kycEval) return [];
    return [...booking.docs].sort((a, b) => {
      const score = (d: typeof a) => {
        if (d.key === aiGuessKey) return 0;
        if (!d.uploaded && kycEval.requiredKeys.has(d.key)) return 1;
        if (!d.uploaded) return 2;
        return 3;
      };
      return score(a) - score(b);
    });
  }, [booking, kycEval, aiGuessKey]);

  async function rebuildPdf(nextFiles: File[]) {
    if (nextFiles.length === 0 || !booking) return;
    setBusy(true);
    try {
      const urls = nextFiles.map((f) => (f.type.startsWith("image/") ? URL.createObjectURL(f) : "PDF"));
      setCapturedFiles(nextFiles);
      setPreviewUrls(urls);
      setActivePageIdx(urls.length - 1);

      const packaged = await packageFilesAsPdfUnder300KB(nextFiles);
      setPdfDataUrl(packaged.pdfDataUrl);
      setSizeKB(packaged.sizeKB);

      if (!selectedDocKey) {
        const firstMissing =
          booking.docs.find((d) => !d.uploaded && kycEval?.requiredKeys.has(d.key)) ?? booking.docs[0];
        if (firstMissing) {
          setSelectedDocKey(firstMissing.key);
          setAiGuessKey(firstMissing.key);
        }
      }
      setToast(
        nextFiles.length > 1
          ? `Combined ${nextFiles.length} pages into 1 PDF (${packaged.sizeKB} KB <= 300 KB).`
          : `PDF ready (${packaged.sizeKB} KB <= 300 KB). Tap "+ Add Back" if 2-sided.`
      );
    } catch {
      setToast("Could not process file. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePickedFiles(e: React.ChangeEvent<HTMLInputElement>, append: boolean) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;
    if (picked.length === 1 && picked[0].type.startsWith("image/")) {
      setPendingCrop({ file: picked[0], append });
      return;
    }
    const nextFiles = append ? [...capturedFiles, ...picked] : picked;
    await rebuildPdf(nextFiles);
  }

  function resetCapture() {
    setCapturedFiles([]);
    setPreviewUrls([]);
    setPdfDataUrl("");
    setSizeKB(0);
    setActivePageIdx(0);
  }

  async function handleSubmitUpload() {
    if (!booking || !selectedDocKey || !pdfDataUrl) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v2/capture/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token || undefined,
          bookingNo: booking.bookingNo,
          docKey: selectedDocKey,
          pdfDataUrl,
          sizeKB,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        filename?: string;
        booking?: BookingRecord;
      };
      if (!res.ok || !data.ok || !data.booking) {
        setToast(data.error || "Upload failed");
        return;
      }
      setBooking(data.booking);
      setToast(`Saved ${data.filename} (${capturedFiles.length}p · ${sizeKB} KB) into ${folderName}/`);
      resetCapture();
      setSelectedDocKey("");
    } catch {
      setToast("Network error while uploading.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f8fafc", color: "#0f172a" }}>
        Loading Phone Assist...
      </div>
    );
  }

  if (errMsg || !booking) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f8fafc" }}>
        <div style={{ maxWidth: 360, background: "#fff", borderRadius: 16, padding: 20, textAlign: "center", border: "1px solid #fecaca" }}>
          <div style={{ fontWeight: 700, fontSize: 16, color: "#b91c1c" }}>Link Unavailable</div>
          <p style={{ fontSize: 13, color: "#475569", marginTop: 8 }}>{errMsg || "Please request a new QR code from Desktop Cockpit."}</p>
        </div>
      </div>
    );
  }

  const customerName = [booking.name, booking.middleName, booking.lastName].filter(Boolean).join(" ").trim();
  const selectedDoc = booking.docs.find((d) => d.key === selectedDocKey);
  const expText = expiresAt
    ? `Valid till ${new Date(expiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}`
    : "6h / 9 PM IST";
  const currentPreview = previewUrls[activePageIdx] || "";

  return (
    <div style={{ height: "100dvh", display: "flex", flexDirection: "column", background: "#f8fafc", overflow: "hidden" }}>
      <header style={{ background: "linear-gradient(90deg, #b80d28 0%, #d41432 100%)", color: "#fff", padding: "10px 14px", flexShrink: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 600, opacity: 0.9 }}>
          <span>YASH HONDA · PHONE ASSIST</span>
          <span>{expText}</span>
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{customerName}</div>
        <div
          style={{
            marginTop: 4,
            display: "inline-block",
            background: "rgba(0,0,0,0.24)",
            padding: "3px 8px",
            borderRadius: 6,
            fontFamily: "ui-monospace, monospace",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {folderName}/
        </div>
      </header>

      <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => handlePickedFiles(e, false)} />
      <input ref={addPageCamRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => handlePickedFiles(e, true)} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple style={{ display: "none" }} onChange={(e) => handlePickedFiles(e, false)} />

      {!pdfDataUrl ? (
        <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 12.5,
            }}
          >
            <span style={{ fontWeight: 600, color: "#334155" }}>Mandatory Docs Ready</span>
            <span
              style={{
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: 999,
                fontSize: 11.5,
                background: kycEval?.readyCount === kycEval?.requiredCount ? "#dcfce7" : "#fee2e2",
                color: kycEval?.readyCount === kycEval?.requiredCount ? "#15803d" : "#b91c1c",
              }}
            >
              {kycEval?.readyCount ?? 0} / {kycEval?.requiredCount ?? 0} Uploaded
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, margin: "auto 0" }}>
            <button
              type="button"
              disabled={busy}
              onClick={() => camRef.current?.click()}
              style={{
                background: "#c8102e",
                color: "#fff",
                border: "none",
                borderRadius: 18,
                padding: "24px 18px",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: 14,
                boxShadow: "0 10px 24px rgba(184, 13, 40, 0.25)",
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: 28 }}>📷</span>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>Take Photo</div>
                <div style={{ fontSize: 12, opacity: 0.88, marginTop: 2 }}>Supports Front + Back in 1 PDF (≤ 300 KB)</div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              style={{
                background: "#fff",
                color: "#0f172a",
                border: "2px solid #cbd5e1",
                borderRadius: 18,
                padding: "24px 18px",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: 14,
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: 28 }}>📁</span>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>Upload File</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>Pick 1 or multiple images (WhatsApp / Gallery / PDF)</div>
              </div>
            </button>
          </div>

          <div style={{ textAlign: "center", fontSize: 11.5, color: "#475569", background: "#e2e8f0", padding: "9px 10px", borderRadius: 10, fontWeight: 600 }}>
            Front + Back photos are merged into one PDF (≤ 300 KB) &amp; saved to this customer&apos;s folder.
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
          {/* TOP 70% PREVIEW */}
          <div style={{ flex: 7, background: "#1e293b", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "44px 14px 14px", minHeight: 0 }}>
            <div style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, zIndex: 2 }}>
              <span style={{ background: "#15803d", color: "#fff", fontSize: 11, fontWeight: 700, padding: "5px 9px", borderRadius: 999 }}>
                {capturedFiles.length}p PDF · {sizeKB} KB ✓
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => addPageCamRef.current?.click()}
                  style={{ background: "#0284c7", color: "#fff", border: "none", fontSize: 11, fontWeight: 700, padding: "5px 10px", borderRadius: 999, cursor: "pointer" }}
                >
                  ➕ Add Back / Page
                </button>
                <button
                  type="button"
                  onClick={resetCapture}
                  style={{ background: "rgba(15,23,42,0.85)", color: "#fff", border: "1px solid rgba(255,255,255,0.35)", fontSize: 11, fontWeight: 600, padding: "5px 10px", borderRadius: 999, cursor: "pointer" }}
                >
                  🔄 Retake
                </button>
              </div>
            </div>

            {currentPreview && currentPreview !== "PDF" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentPreview}
                alt={`Page ${activePageIdx + 1}`}
                style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 10, border: "2px solid #22c55e", objectFit: "contain" }}
              />
            ) : (
              <div style={{ background: "#fff", padding: 24, borderRadius: 12, textAlign: "center", fontWeight: 700 }}>
                PDF Document Ready ({sizeKB} KB)
              </div>
            )}

            {previewUrls.length > 1 && (
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                {previewUrls.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePageIdx(idx)}
                    style={{
                      padding: "3px 9px",
                      borderRadius: 999,
                      border: "none",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: idx === activePageIdx ? "#22c55e" : "rgba(255,255,255,0.22)",
                      color: idx === activePageIdx ? "#052e16" : "#fff",
                    }}
                  >
                    Page {idx + 1} {idx === 0 ? "(Front)" : idx === 1 ? "(Back)" : ""}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* BOTTOM 30% DOC PICKER */}
          <div style={{ flex: 3.3, background: "#fff", borderTop: "2px solid #cbd5e1", padding: "10px 12px", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 0 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                <span>Select Document Type:</span>
                <span style={{ color: "#15803d" }}>Tap slot below</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, overflowY: "auto", maxHeight: 96 }}>
                {sortedDocs.map((d) => {
                  const isReq = kycEval?.requiredKeys.has(d.key);
                  const bg = d.uploaded ? "#dcfce7" : isReq ? "#fee2e2" : "#ffedd5";
                  const col = d.uploaded ? "#166534" : isReq ? "#991b1b" : "#9a3412";
                  const sel = selectedDocKey === d.key;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setSelectedDocKey(d.key)}
                      style={{
                        border: sel ? "2px solid #0f172a" : "1px solid rgba(0,0,0,0.12)",
                        background: bg,
                        color: col,
                        borderRadius: 8,
                        padding: "6px 9px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {d.name} {d.uploaded ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={busy || !selectedDoc}
              onClick={handleSubmitUpload}
              style={{
                width: "100%",
                marginTop: 8,
                background: "#15803d",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: 12,
                fontSize: 13.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {busy ? "Uploading..." : `Upload as ${selectedDoc?.name || "Document"} (${capturedFiles.length}p .pdf)`}
            </button>
          </div>
        </div>
      )}

      {pendingCrop && (
        <DocCornerCropper
          file={pendingCrop.file}
          onCancel={() => setPendingCrop(null)}
          onSkipFull={(orig) => {
            const append = pendingCrop.append;
            setPendingCrop(null);
            void rebuildPdf(append ? [...capturedFiles, orig] : [orig]);
          }}
          onConfirm={(cropped) => {
            const append = pendingCrop.append;
            setPendingCrop(null);
            void rebuildPdf(append ? [...capturedFiles, cropped] : [cropped]);
          }}
        />
      )}

      {toast && (
        <div
          onClick={() => setToast("")}
          style={{
            position: "fixed",
            bottom: 14,
            left: 14,
            right: 14,
            background: "#0f172a",
            color: "#fff",
            padding: "10px 12px",
            borderRadius: 10,
            fontSize: 12,
            fontWeight: 600,
            zIndex: 50,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function PhoneCapturePage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading Phone Assist...</div>}>
      <PhoneCaptureInner />
    </Suspense>
  );
}
