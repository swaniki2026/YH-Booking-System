"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X, ZoomIn, ZoomOut, Download, ChevronLeft, ChevronRight,
  RotateCw, RotateCcw, Maximize2, Minimize2, CheckCircle2, FileWarning,
  Loader2, SlidersHorizontal, Printer, ExternalLink, PanelLeft,
  MoveHorizontal, Sparkles, RotateCwSquare,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export type ViewerDocument = {
  id?: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes?: number;
  approved?: boolean;
  remarks?: string | null;
};

type DocumentViewerProps = {
  name: string;
  url: string;
  mimeType: string;
  sizeBytes?: number;
  approved?: boolean;
  remarks?: string | null;
  onApprove?: () => void;
  documents?: ViewerDocument[];
  onSelectDocument?: (doc: ViewerDocument) => void;
  onClose: () => void;
};

type FitMode = "page" | "width" | "custom";

const RTO_LIMIT_KB = 300;
const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200];

export function DocumentViewer(props: DocumentViewerProps) {
  return <DocumentViewerContent {...props} />;
}

function PdfThumbnail({
  pdf,
  pageNumber,
  active,
  onSelect,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  active: boolean;
  onSelect: () => void;
}) {
  const thumbRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      try {
        const proxy = await pdf.getPage(pageNumber);
        if (cancelled || !thumbRef.current) return;
        const base = proxy.getViewport({ scale: 1 });
        const scale = 96 / base.width;
        const viewport = proxy.getViewport({ scale });
        const canvas = thumbRef.current;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        renderTask = proxy.render({ canvas, canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch {
        // Ignore cancelled thumbnail renders
      }
    })();
    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [pdf, pageNumber]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex w-full flex-col items-center gap-1 rounded-lg border p-1.5 transition-colors ${
        active
          ? "border-brand bg-brand-soft"
          : "border-line bg-surface hover:border-brand/50"
      }`}
    >
      <canvas ref={thumbRef} className="w-full rounded bg-white shadow-xs" />
      <span className={`text-[10px] font-bold ${active ? "text-brand" : "text-muted"}`}>
        Page {pageNumber}
      </span>
    </button>
  );
}

function DocumentViewerContent({
  name,
  url,
  mimeType,
  sizeBytes,
  approved,
  remarks,
  onApprove,
  documents,
  onSelectDocument,
  onClose,
}: DocumentViewerProps) {
  const isImage = mimeType.startsWith("image/");
  const [fitMode, setFitMode] = useState<FitMode>("page");
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(!isImage);
  const [error, setError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [showThumbs, setShowThumbs] = useState(true);
  const [showEnhance, setShowEnhance] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(false);
  const [panning, setPanning] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const panStartRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);

  const activeDocIndex = documents?.findIndex((d) => d.url === url && d.name === name) ?? -1;
  const hasPrevDoc = Boolean(documents && onSelectDocument && activeDocIndex > 0);
  const hasNextDoc = Boolean(documents && onSelectDocument && activeDocIndex >= 0 && activeDocIndex < documents.length - 1);

  // Gently scroll the document strip only when the active tab is out of view (no jarring re-centering)
  useEffect(() => {
    const strip = stripRef.current;
    const tab = activeTabRef.current;
    if (!strip || !tab) return;
    const tabLeft = tab.offsetLeft - strip.offsetLeft;
    const tabRight = tabLeft + tab.offsetWidth;
    const viewLeft = strip.scrollLeft;
    const viewRight = viewLeft + strip.clientWidth;
    if (tabLeft < viewLeft + 8) {
      strip.scrollTo({ left: Math.max(0, tabLeft - 12), behavior: "smooth" });
    } else if (tabRight > viewRight - 8) {
      strip.scrollTo({ left: tabRight - strip.clientWidth + 12, behavior: "smooth" });
    }
  }, [activeDocIndex]);

  const rotate = useCallback((delta: 90 | -90) => {
    setRotation((r) => (((r + delta) % 360 + 360) % 360) as 0 | 90 | 180 | 270);
  }, []);

  const changeZoom = useCallback((delta: number) => {
    setFitMode("custom");
    setZoom((z) => Math.max(25, Math.min(350, z + delta)));
  }, []);

  const setExactZoom = useCallback((value: number) => {
    setFitMode("custom");
    setZoom(Math.max(25, Math.min(350, value)));
  }, []);

  const resetFit = useCallback((mode: FitMode = "page") => {
    setFitMode(mode);
    if (mode === "page") setZoom(100);
  }, []);

  const applyScanPreset = useCallback(() => {
    setShowEnhance(true);
    setBrightness(108);
    setContrast(145);
    setGrayscale(true);
  }, []);

  const resetFilters = useCallback(() => {
    setBrightness(100);
    setContrast(100);
    setGrayscale(false);
  }, []);

  const handlePrint = useCallback(() => {
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) {
      win.addEventListener("load", () => {
        try { win.print(); } catch { /* ignore cross-origin print restrictions */ }
      });
    }
  }, [url]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); changeZoom(25); }
      else if (e.key === "-") { e.preventDefault(); changeZoom(-25); }
      else if (e.key === "0") { e.preventDefault(); resetFit("page"); }
      else if (e.key.toLowerCase() === "w") { e.preventDefault(); resetFit("width"); }
      else if (e.key.toLowerCase() === "r") { e.preventDefault(); rotate(90); }
      else if (e.key.toLowerCase() === "f") { e.preventDefault(); setFullscreen((v) => !v); }
      else if (e.key === "[" && hasPrevDoc && documents && onSelectDocument) {
        e.preventDefault();
        onSelectDocument(documents[activeDocIndex - 1]);
      } else if (e.key === "]" && hasNextDoc && documents && onSelectDocument) {
        e.preventDefault();
        onSelectDocument(documents[activeDocIndex + 1]);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (!isImage && pdf && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        } else if (hasPrevDoc && documents && onSelectDocument) {
          onSelectDocument(documents[activeDocIndex - 1]);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (!isImage && pdf && page < pages) {
          setPage((p) => Math.min(pages, p + 1));
        } else if (hasNextDoc && documents && onSelectDocument) {
          onSelectDocument(documents[activeDocIndex + 1]);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, changeZoom, resetFit, rotate, isImage, pdf, page, pages, hasPrevDoc, hasNextDoc, documents, onSelectDocument, activeDocIndex]);

  // Load PDF document
  useEffect(() => {
    if (isImage) return;
    let cancelled = false;
    let task: ReturnType<typeof import("pdfjs-dist")["getDocument"]> | null = null;
    (async () => {
      try {
        setError("");
        setLoading(true);
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const loadingTask = pdfjs.getDocument({ url });
        task = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setPdf(doc);
        setPages(doc.numPages);
        setPage(1);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("This PDF could not be rendered in the viewer.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      if (task) void task.destroy();
    };
  }, [url, isImage]);

  // Render current PDF page with HiDPI + rotation + fit-to-page / fit-to-width support
  useEffect(() => {
    if (isImage || !pdf || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    (async () => {
      try {
        const proxy = await pdf.getPage(page);
        if (cancelled || !canvasRef.current) return;

        let scale = zoom / 100;
        if ((fitMode === "page" || fitMode === "width") && viewportRef.current) {
          const baseViewport = proxy.getViewport({ scale: 1, rotation });
          const availW = Math.max(320, viewportRef.current.clientWidth - 40);
          const availH = Math.max(320, viewportRef.current.clientHeight - 40);
          scale = fitMode === "width"
            ? Math.min(availW / baseViewport.width, 2.5)
            : Math.min(availW / baseViewport.width, availH / baseViewport.height, 2.2);
          setZoom(Math.round(scale * 100));
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = proxy.getViewport({ scale, rotation });
        const canvas = canvasRef.current;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const context = canvas.getContext("2d");
        if (!context) return;

        renderTask = proxy.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await renderTask.promise;
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== "RenderingCancelledException") {
          setError("Failed to render this PDF page.");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [pdf, page, zoom, fitMode, rotation, isImage, fullscreen, showThumbs]);

  // Compute fit-to-width zoom for images when fitMode === "width"
  useEffect(() => {
    if (!isImage || fitMode !== "width" || !naturalSize || !viewportRef.current) return;
    const isQuarter = rotation === 90 || rotation === 270;
    const baseW = isQuarter ? naturalSize.h : naturalSize.w;
    const availW = Math.max(300, viewportRef.current.clientWidth - 40);
    setZoom(Math.max(25, Math.min(300, Math.round((availW / baseW) * 100))));
  }, [isImage, fitMode, naturalSize, rotation, fullscreen]);

  const sizeKb = typeof sizeBytes === "number" ? Math.round(sizeBytes / 1024) : null;
  const overRtoLimit = sizeKb !== null && sizeKb > RTO_LIMIT_KB;
  const isRotatedQuarter = rotation === 90 || rotation === 270;
  const hasFilter = brightness !== 100 || contrast !== 100 || grayscale;
  const filterCss = hasFilter
    ? `brightness(${brightness}%) contrast(${contrast}%)${grayscale ? " grayscale(100%)" : ""}`
    : undefined;

  // Compute explicit layout box for zoomed/rotated images so scrollbars never clip
  const imageBoxStyle = (() => {
    if (fitMode === "page" && rotation === 0) return undefined;
    if (!naturalSize) return undefined;
    const scale = zoom / 100;
    const w = Math.round(naturalSize.w * scale);
    const h = Math.round(naturalSize.h * scale);
    return {
      width: isRotatedQuarter ? h : w,
      height: isRotatedQuarter ? w : h,
      imgW: w,
      imgH: h,
    };
  })();

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !viewportRef.current) return;
    const vp = viewportRef.current;
    const canScroll = vp.scrollWidth > vp.clientWidth || vp.scrollHeight > vp.clientHeight;
    if (!canScroll) return;
    setPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    };
    vp.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!panning || !panStartRef.current || !viewportRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    viewportRef.current.scrollLeft = panStartRef.current.scrollLeft - dx;
    viewportRef.current.scrollTop = panStartRef.current.scrollTop - dy;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!panning) return;
    setPanning(false);
    panStartRef.current = null;
    if (viewportRef.current?.hasPointerCapture(e.pointerId)) {
      viewportRef.current.releasePointerCapture(e.pointerId);
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    changeZoom(e.deltaY < 0 ? 15 : -15);
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-[300] flex items-center justify-center bg-[#0f172a]/80 backdrop-blur-[2px] ${fullscreen ? "p-0" : "p-2 sm:p-4"}`}
      onClick={onClose}
    >
      <div
        className={`flex flex-col overflow-hidden bg-surface shadow-2xl ${fullscreen ? "h-screen w-screen rounded-none" : "h-[94vh] w-full max-w-7xl rounded-xl border border-line"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {!isImage && pages > 1 ? (
              <button
                type="button"
                onClick={() => setShowThumbs((v) => !v)}
                title="Toggle page thumbnails"
                aria-label="Toggle page thumbnails"
                className={`hidden rounded-lg border p-1.5 md:inline-flex ${showThumbs ? "border-brand bg-brand-soft text-brand" : "border-line hover:bg-sunken"}`}
              >
                <PanelLeft size={16} />
              </button>
            ) : null}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate text-sm font-bold text-heading">{name}</h2>
                {documents && documents.length > 1 && activeDocIndex >= 0 ? (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-sunken px-2 py-0.5 text-[10px] font-bold text-heading num">
                    {activeDocIndex + 1} / {documents.length}
                  </span>
                ) : null}
                {sizeKb !== null ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      overRtoLimit ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                    }`}
                    title={overRtoLimit ? `Exceeds ${RTO_LIMIT_KB} KB Vahan upload target` : `Under ${RTO_LIMIT_KB} KB Vahan upload target`}
                  >
                    {overRtoLimit ? <FileWarning size={11} /> : null}
                    {sizeKb} KB {overRtoLimit ? `> ${RTO_LIMIT_KB} KB` : "· Vahan OK"}
                  </span>
                ) : null}
                {typeof approved === "boolean" ? (
                  approved ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      <CheckCircle2 size={11} /> Approved
                    </span>
                  ) : onApprove ? (
                    <button
                      type="button"
                      onClick={onApprove}
                      className="btn primary sm !h-6 !px-2.5 !text-[10px]"
                    >
                      Approve doc
                    </button>
                  ) : (
                    <span className="rounded-full bg-sunken px-2 py-0.5 text-[10px] font-bold text-muted">
                      Pending approval
                    </span>
                  )
                ) : null}
              </div>
            </div>
          </div>

          {/* PDF Pagination */}
          {!isImage && pdf ? (
            <div className="flex items-center gap-1 rounded-lg border border-line p-0.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                aria-label="Previous page"
                title="Previous page (←)"
                className="rounded-md p-1.5 hover:bg-brand hover:text-white disabled:opacity-40"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="min-w-12 text-center text-xs font-bold text-heading num">
                {page} / {pages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page >= pages}
                aria-label="Next page"
                title="Next page (→)"
                className="rounded-md p-1.5 hover:bg-brand hover:text-white disabled:opacity-40"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          ) : null}

          {/* Rotation Controls */}
          <div className="flex items-center gap-0.5 rounded-lg border border-line p-0.5">
            <button
              type="button"
              onClick={() => rotate(-90)}
              title="Rotate left (90° CCW)"
              aria-label="Rotate left"
              className="rounded-md p-1.5 hover:bg-brand hover:text-white"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              onClick={() => rotate(90)}
              title="Rotate right (R)"
              aria-label="Rotate right"
              className="rounded-md p-1.5 hover:bg-brand hover:text-white"
            >
              <RotateCw size={15} />
            </button>
          </div>

          {/* Zoom & Fit Controls */}
          <div className="flex items-center gap-0.5 rounded-lg border border-line p-0.5">
            <button
              type="button"
              onClick={() => changeZoom(-25)}
              title="Zoom out (-)"
              aria-label="Zoom out"
              className="rounded-md p-1.5 hover:bg-brand hover:text-white"
            >
              <ZoomOut size={15} />
            </button>
            <select
              aria-label="Zoom level"
              value={ZOOM_PRESETS.includes(zoom) && fitMode === "custom" ? String(zoom) : "current"}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) setExactZoom(v);
              }}
              className="h-7 cursor-pointer rounded-md bg-transparent px-1 text-center text-xs font-bold text-heading outline-none hover:bg-sunken"
            >
              {!ZOOM_PRESETS.includes(zoom) || fitMode !== "custom" ? (
                <option value="current">{zoom}%</option>
              ) : null}
              {ZOOM_PRESETS.map((p) => (
                <option key={p} value={p}>{p}%</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => changeZoom(25)}
              title="Zoom in (+)"
              aria-label="Zoom in"
              className="rounded-md p-1.5 hover:bg-brand hover:text-white"
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              onClick={() => resetFit("width")}
              title="Fit to width (W)"
              aria-label="Fit to width"
              className={`rounded-md p-1.5 ${fitMode === "width" ? "bg-brand text-white" : "hover:bg-brand hover:text-white"}`}
            >
              <MoveHorizontal size={15} />
            </button>
            <button
              type="button"
              onClick={() => resetFit("page")}
              title="Fit to screen (0)"
              aria-label="Fit to screen"
              className={`rounded-md p-1.5 ${fitMode === "page" ? "bg-brand text-white" : "hover:bg-brand hover:text-white"}`}
            >
              <RotateCwSquare size={15} />
            </button>
          </div>

          {/* Scan Enhancement Toggle */}
          <button
            type="button"
            onClick={() => setShowEnhance((v) => !v)}
            title="Enhance scan readability (brightness / contrast)"
            aria-label="Enhance scan"
            className={`rounded-lg border p-1.5 ${showEnhance || hasFilter ? "border-brand bg-brand-soft text-brand" : "border-line hover:bg-sunken"}`}
          >
            <SlidersHorizontal size={16} />
          </button>

          {/* Actions: Print, Open in Tab, Download, Fullscreen, Close */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrint}
              title="Print document"
              aria-label="Print"
              className="hidden rounded-lg border border-line p-1.5 hover:bg-brand hover:text-white sm:inline-flex"
            >
              <Printer size={16} />
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              title="Open in new tab"
              aria-label="Open in new tab"
              className="hidden rounded-lg border border-line p-1.5 hover:bg-brand hover:text-white sm:inline-flex"
            >
              <ExternalLink size={16} />
            </a>
            <a
              href={url}
              download
              target="_blank"
              rel="noreferrer"
              title="Download file"
              aria-label="Download"
              className="rounded-lg border border-line p-1.5 hover:bg-brand hover:text-white"
            >
              <Download size={16} />
            </a>
            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              title={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              aria-label="Toggle fullscreen"
              className="hidden rounded-lg border border-line p-1.5 hover:bg-brand hover:text-white sm:inline-flex"
            >
              {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close (Esc)"
              aria-label="Close viewer"
              className="rounded-lg bg-brand p-1.5 text-white hover:opacity-90"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scan Enhancement Bar */}
        {showEnhance ? (
          <div className="flex shrink-0 flex-wrap items-center gap-4 border-b border-line bg-sunken/70 px-3 py-1.5 text-[11px]">
            <label className="flex items-center gap-2 font-medium text-heading">
              Brightness <span className="w-8 text-right text-muted num">{brightness}%</span>
              <input
                type="range"
                min={70}
                max={160}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="h-1.5 w-24 accent-brand"
              />
            </label>
            <label className="flex items-center gap-2 font-medium text-heading">
              Contrast <span className="w-8 text-right text-muted num">{contrast}%</span>
              <input
                type="range"
                min={70}
                max={200}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="h-1.5 w-24 accent-brand"
              />
            </label>
            <button
              type="button"
              onClick={applyScanPreset}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold ${grayscale && contrast >= 140 ? "border-brand bg-brand text-white" : "border-line bg-surface text-heading hover:border-brand/50"}`}
            >
              <Sparkles size={11} /> B&amp;W Scan Boost
            </button>
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="text-brand hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Multi-document Switcher Strip */}
        {documents && documents.length > 1 && onSelectDocument ? (
          <div className="flex shrink-0 items-center gap-1.5 border-b border-line bg-sunken/60 px-3 py-1.5">
            <button
              type="button"
              disabled={!hasPrevDoc}
              onClick={() => hasPrevDoc && onSelectDocument(documents[activeDocIndex - 1])}
              title="Previous document ([)"
              aria-label="Previous document"
              className="shrink-0 rounded-md border border-line bg-surface p-1 text-heading hover:border-brand disabled:opacity-35"
            >
              <ChevronLeft size={14} />
            </button>
            <div ref={stripRef} className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
              {documents.map((doc, idx) => {
                const active = idx === activeDocIndex;
                return (
                  <button
                    key={`${doc.id ?? doc.name}-${idx}`}
                    ref={active ? activeTabRef : undefined}
                    type="button"
                    onClick={() => onSelectDocument(doc)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-surface text-heading hover:border-brand/50"
                    }`}
                  >
                    <span className="max-w-40 truncate">{doc.name}</span>
                    {doc.approved ? (
                      <span className={active ? "text-white" : "text-ok"}>✓</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!hasNextDoc}
              onClick={() => hasNextDoc && onSelectDocument(documents[activeDocIndex + 1])}
              title="Next document (])"
              aria-label="Next document"
              className="shrink-0 rounded-md border border-line bg-surface p-1 text-heading hover:border-brand disabled:opacity-35"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        ) : null}

        {/* Main Content Area: Optional PDF Thumbnails + Viewport */}
        <div className="relative flex min-h-0 flex-1">
          {documents && documents.length > 1 && onSelectDocument ? (
            <>
              <button
                type="button"
                disabled={!hasPrevDoc}
                onClick={() => hasPrevDoc && onSelectDocument(documents[activeDocIndex - 1])}
                title="Previous document ([)"
                aria-label="Previous document"
                className="absolute left-3 top-1/2 z-20 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/95 text-heading shadow-lg backdrop-blur-xs transition-all hover:scale-105 hover:border-brand hover:bg-brand hover:text-white disabled:pointer-events-none disabled:opacity-25"
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                disabled={!hasNextDoc}
                onClick={() => hasNextDoc && onSelectDocument(documents[activeDocIndex + 1])}
                title="Next document (])"
                aria-label="Next document"
                className="absolute right-3 top-1/2 z-20 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/95 text-heading shadow-lg backdrop-blur-xs transition-all hover:scale-105 hover:border-brand hover:bg-brand hover:text-white disabled:pointer-events-none disabled:opacity-25"
              >
                <ChevronRight size={26} />
              </button>
            </>
          ) : null}
          {!isImage && pdf && pages > 1 && showThumbs ? (
            <aside className="hidden w-32 shrink-0 flex-col gap-2 overflow-y-auto border-r border-line bg-sunken/50 p-2 md:flex">
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <PdfThumbnail
                  key={p}
                  pdf={pdf}
                  pageNumber={p}
                  active={p === page}
                  onSelect={() => setPage(p)}
                />
              ))}
            </aside>
          ) : null}

          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className={`relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-sunken p-4 select-none ${panning ? "cursor-grabbing" : "cursor-grab"}`}
          >
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-muted">
                <Loader2 size={24} className="animate-spin text-brand" />
                <span className="text-xs font-medium">Rendering document…</span>
              </div>
            ) : null}

            {error ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <p className="text-sm font-medium text-danger">{error}</p>
                <a href={url} target="_blank" rel="noreferrer" className="btn sm primary">
                  Open file in new tab
                </a>
              </div>
            ) : null}

            {!error && isImage ? (
              imageBoxStyle ? (
                <div
                  style={{ width: imageBoxStyle.width, height: imageBoxStyle.height }}
                  className="relative m-auto flex shrink-0 items-center justify-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={name}
                    draggable={false}
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                    }}
                    style={{
                      width: imageBoxStyle.imgW,
                      height: imageBoxStyle.imgH,
                      maxWidth: "none",
                      maxHeight: "none",
                      transform: rotation ? `rotate(${rotation}deg)` : undefined,
                      filter: filterCss,
                    }}
                    className="rounded-lg bg-white shadow-sm transition-transform duration-150"
                  />
                </div>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={url}
                  alt={name}
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                  }}
                  style={{
                    transform: rotation ? `rotate(${rotation}deg)` : undefined,
                    filter: filterCss,
                  }}
                  className="max-h-full max-w-full rounded-lg bg-white object-contain shadow-sm transition-transform duration-150"
                />
              )
            ) : null}

            {!error && !isImage && !loading ? (
              <canvas
                ref={canvasRef}
                style={{ filter: filterCss }}
                className="m-auto rounded-lg bg-white shadow-sm"
              />
            ) : null}
          </div>
        </div>

        {/* Bottom Status Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-3 py-1.5 text-[10px] text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span>{isImage ? "Image" : "PDF"}{naturalSize ? ` · ${naturalSize.w} × ${naturalSize.h} px` : ""}{!isImage && pages ? ` · ${pages} page${pages > 1 ? "s" : ""}` : ""}</span>
            <span>· Zoom {zoom}%</span>
            {rotation ? <span>· Rotated {rotation}°</span> : null}
            {remarks ? <span className="font-medium text-heading">· Note: {remarks}</span> : null}
          </div>
          <span className="hidden sm:inline">
            Drag to pan · Ctrl+Scroll zoom · +/- · 0 Fit · W Width · R Rotate · F Fullscreen · [ / ] Switch doc · Esc Close
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
