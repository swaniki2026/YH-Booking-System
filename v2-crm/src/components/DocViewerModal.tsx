"use client";

import React, { useEffect, useRef, useState } from "react";
import type { BookingRecord } from "@/lib/types";
import { IconClose, IconDownload, IconUpload, IconView } from "./Icons";

export interface ViewerTarget {
  title: string;
  filename: string;
  uploaded: boolean;
  sizeKB: number;
  lowQuality?: boolean;
  subtitle: string;
  dataUrl?: string;
  docKey?: string;
}

type ZoomMode = "fit" | number;

interface Props {
  target: ViewerTarget | null;
  customer: BookingRecord;
  navIndex?: number;
  navTotal?: number;
  onNavigate?: (dir: -1 | 1) => void;
  onClose: () => void;
  onFlagLowQuality: (docKey: string) => void;
  onReupload: (docKey: string) => void;
  onDownload: (filename: string, dataUrl?: string) => void;
}

function PdfCanvasViewer({ dataUrl, zoom }: { dataUrl: string; zoom: ZoomMode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function renderPdf() {
      setStatus("loading");
      const container = containerRef.current;
      if (!container) return;
      container.innerHTML = "";

      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        let bytes: Uint8Array;
        if (dataUrl.startsWith("data:application/pdf;base64,")) {
          const b64 = dataUrl.split(",", 2)[1] || "";
          const bin = atob(b64);
          bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        } else {
          const res = await fetch(dataUrl);
          bytes = new Uint8Array(await res.arrayBuffer());
        }

        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
        if (cancelled) return;
        setPageCount(pdf.numPages);

        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          if (cancelled) return;
          const viewport = page.getViewport({ scale: 1.8 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.dataset.origW = String(viewport.width);
          canvas.dataset.origH = String(viewport.height);
          canvas.style.display = "block";
          canvas.style.margin = p > 1 ? "14px auto 0" : "0 auto";
          canvas.style.borderRadius = "6px";
          canvas.style.boxShadow = "0 4px 16px rgba(15,23,42,0.18)";
          canvas.style.background = "#ffffff";

          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          }
          if (!cancelled && containerRef.current) {
            containerRef.current.appendChild(canvas);
          }
        }
        if (!cancelled) setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }
    void renderPdf();
    return () => {
      cancelled = true;
    };
  }, [dataUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.querySelectorAll("canvas").forEach((c) => {
      const origW = Number(c.dataset.origW || c.width || 800);
      if (zoom === "fit") {
        c.style.width = "auto";
        c.style.maxWidth = "100%";
        c.style.maxHeight = "calc(94vh - 210px)";
        c.style.height = "auto";
      } else {
        c.style.maxWidth = "none";
        c.style.maxHeight = "none";
        c.style.width = `${Math.round((origW * zoom) / 100)}px`;
        c.style.height = "auto";
      }
    });
  }, [zoom, status]);

  return (
    <div style={{ width: "100%", height: "100%", overflow: "auto", textAlign: "center", padding: 12 }}>
      {status === "loading" && (
        <div style={{ padding: 36, color: "#475569", fontWeight: 600 }}>Rendering PDF inline...</div>
      )}
      {status === "error" && (
        <div style={{ padding: 36, color: "#b91c1c", fontWeight: 600 }}>
          Could not render PDF inline — use Download below to open.
        </div>
      )}
      {status === "ready" && pageCount > 1 && (
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 8 }}>
          {pageCount} Pages (Scroll to view all)
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
}

export function DocViewerModal({
  target,
  customer,
  navIndex,
  navTotal,
  onNavigate,
  onClose,
  onFlagLowQuality,
  onReupload,
  onDownload,
}: Props) {
  const [zoom, setZoom] = useState<ZoomMode>("fit");

  useEffect(() => {
    setZoom("fit");
  }, [target?.filename]);

  useEffect(() => {
    if (!target) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && onNavigate) {
        e.preventDefault();
        onNavigate(-1);
      }
      if (e.key === "ArrowRight" && onNavigate) {
        e.preventDefault();
        onNavigate(1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose, onNavigate]);

  if (!target) return null;

  const isPdf =
    Boolean(target.dataUrl?.startsWith("data:application/pdf")) ||
    Boolean(target.dataUrl?.startsWith("http") && target.filename.toLowerCase().endsWith(".pdf"));
  const canNav = Boolean(onNavigate && typeof navTotal === "number" && navTotal > 1);

  const numericZoom = zoom === "fit" ? 100 : zoom;
  function stepZoom(delta: number) {
    setZoom((prev) => {
      const cur = prev === "fit" ? 100 : prev;
      return Math.min(200, Math.max(25, cur + delta));
    });
  }

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 220, padding: 14 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* LEFT EDGE ARROW */}
      {canNav && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate?.(-1);
          }}
          title="Previous Document (←)"
          style={{
            position: "fixed",
            left: 14,
            top: "50%",
            transform: "translateY(-50%)",
            width: 46,
            height: 46,
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.4)",
            background: "rgba(15, 23, 42, 0.88)",
            color: "#fff",
            fontSize: 26,
            fontWeight: 700,
            cursor: "pointer",
            zIndex: 230,
            display: "grid",
            placeItems: "center",
            boxShadow: "0 8px 22px rgba(0,0,0,0.35)",
          }}
        >
          ‹
        </button>
      )}

      {/* RIGHT EDGE ARROW */}
      {canNav && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate?.(1);
          }}
          title="Next Document (→)"
          style={{
            position: "fixed",
            right: 14,
            top: "50%",
            transform: "translateY(-50%)",
            width: 46,
            height: 46,
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.4)",
            background: "rgba(15, 23, 42, 0.88)",
            color: "#fff",
            fontSize: 26,
            fontWeight: 700,
            cursor: "pointer",
            zIndex: 230,
            display: "grid",
            placeItems: "center",
            boxShadow: "0 8px 22px rgba(0,0,0,0.35)",
          }}
        >
          ›
        </button>
      )}

      {/* MAXIMUM VIEWPORT POPUP FRAME */}
      <div
        className="modal-card"
        style={{
          width: "min(96vw, 1480px)",
          height: "94vh",
          maxHeight: "94vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div className="modal-head" style={{ flexWrap: "wrap", gap: 10 }}>
          <div className="modal-title">
            <IconView size={18} />
            <span>
              {target.title} · {target.filename}
            </span>
            {canNav && typeof navIndex === "number" && (
              <span
                style={{
                  marginLeft: 8,
                  fontSize: 11.5,
                  fontWeight: 700,
                  background: "#f1f5f9",
                  color: "#334155",
                  padding: "2px 9px",
                  borderRadius: 999,
                }}
              >
                {navIndex + 1} / {navTotal} (← / →)
              </span>
            )}
          </div>

          {/* ZOOM TOOLBAR */}
          {target.uploaded && (
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: "auto", marginRight: 8 }}>
              <button
                type="button"
                onClick={() => stepZoom(-25)}
                title="Zoom Out"
                style={{
                  padding: "4px 9px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                −
              </button>
              {([50, 75, 100, 125] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setZoom(pct)}
                  style={{
                    padding: "4px 8px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    background: zoom === pct ? "#0f172a" : "#fff",
                    color: zoom === pct ? "#fff" : "#334155",
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {pct}%
                </button>
              ))}
              <button
                type="button"
                onClick={() => setZoom("fit")}
                style={{
                  padding: "4px 9px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: zoom === "fit" ? "#c8102e" : "#fff",
                  color: zoom === "fit" ? "#fff" : "#334155",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Fit
              </button>
              <button
                type="button"
                onClick={() => stepZoom(25)}
                title="Zoom In"
                style={{
                  padding: "4px 9px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                +
              </button>
            </div>
          )}

          <button type="button" className="modal-close" onClick={onClose} title="Close (ESC)">
            <IconClose />
          </button>
        </div>

        {/* FLEX STAGE FILLING REMAINING HEIGHT */}
        <div
          className="modal-body single-col"
          style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", padding: "10px 14px", gap: 8 }}
        >
          {target.uploaded ? (
            <>
              {target.lowQuality ? (
                <div
                  style={{
                    background: "#FEF2F2",
                    border: "1.5px solid #DC2626",
                    borderRadius: 8,
                    padding: "8px 12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    flexShrink: 0,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#991B1B" }}>
                    Low scan legibility detected — please upload a clearer scan (≤ 300 KB).
                  </div>
                  {target.docKey && (
                    <button
                      type="button"
                      className="btn-modal save"
                      style={{ height: 28, fontSize: 12 }}
                      onClick={() => onReupload(target.docKey!)}
                    >
                      Re-upload Clearer Scan
                    </button>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    background: "#ECFDF5",
                    border: "1px solid #86EFAC",
                    borderRadius: 8,
                    padding: "6px 12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#15803D",
                    flexShrink: 0,
                  }}
                >
                  <span>Scan Legibility Passed · {target.sizeKB} KB (≤ 300 KB)</span>
                  <span>{zoom === "fit" ? "Fit to Window" : `Zoom ${numericZoom}%`}</span>
                </div>
              )}

              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  border: "1.5px solid #CBD5E1",
                  borderRadius: 10,
                  background: "#e2e8f0",
                  overflow: "auto",
                  display: "flex",
                  alignItems: zoom === "fit" ? "center" : "flex-start",
                  justifyContent: "center",
                }}
              >
                {target.dataUrl && target.dataUrl.startsWith("data:image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={target.dataUrl}
                    alt={target.filename}
                    style={
                      zoom === "fit"
                        ? {
                            maxWidth: "100%",
                            maxHeight: "100%",
                            objectFit: "contain",
                            borderRadius: 6,
                            filter: target.lowQuality ? "blur(1.5px)" : "none",
                          }
                        : {
                            width: `${zoom}%`,
                            maxWidth: "none",
                            height: "auto",
                            borderRadius: 6,
                            padding: 12,
                            filter: target.lowQuality ? "blur(1.5px)" : "none",
                          }
                    }
                  />
                ) : isPdf && target.dataUrl ? (
                  <PdfCanvasViewer dataUrl={target.dataUrl} zoom={zoom} />
                ) : (
                  <div style={{ background: "#fff", borderRadius: 10, padding: 24, textAlign: "center" }}>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "#0f172a", marginBottom: 6 }}>
                      {target.title} ({target.filename})
                    </div>
                    <div style={{ fontSize: 13, color: "#475569" }}>
                      {customer.name} {customer.lastName} · {customer.bookingNo} · {target.sizeKB} KB
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "48px 20px", margin: "auto" }}>
              <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>{target.title} Not Uploaded</div>
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 14 }}>
                Upload a scan (auto-compressed to ≤ 300 KB) using the Document Vault or click below.
              </div>
              {target.docKey && (
                <button type="button" className="btn-modal save" onClick={() => onReupload(target.docKey!)}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <IconUpload size={15} /> Upload {target.title}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="modal-foot" style={{ flexShrink: 0 }}>
          {target.uploaded && target.docKey && !target.lowQuality && (
            <button
              type="button"
              className="btn-modal cancel"
              onClick={() => onFlagLowQuality(target.docKey!)}
            >
              Flag Low Quality
            </button>
          )}
          {target.uploaded && (
            <button
              type="button"
              className="btn-modal save"
              onClick={() => onDownload(target.filename, target.dataUrl)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <IconDownload size={14} /> Download
              </span>
            </button>
          )}
          <button type="button" className="btn-modal cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
