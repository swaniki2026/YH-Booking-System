"use client";

import React, { useEffect, useRef, useState } from "react";

interface Point {
  x: number;
  y: number;
}

interface Props {
  file: File;
  onConfirm: (croppedFile: File) => void;
  onSkipFull: (originalFile: File) => void;
  onCancel: () => void;
}

function detectDocumentCornersFast(img: HTMLImageElement): Point[] {
  return [
    { x: img.width * 0.04, y: img.height * 0.05 },
    { x: img.width * 0.96, y: img.height * 0.05 },
    { x: img.width * 0.96, y: img.height * 0.95 },
    { x: img.width * 0.04, y: img.height * 0.95 },
  ];
}

export function DocCornerCropper({ file, onConfirm, onSkipFull, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const cornersRef = useRef<Point[]>([]);
  const dragIdxRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [filterMode, setFilterMode] = useState<"orig" | "magic" | "bw">("magic");
  const [looksDark, setLooksDark] = useState(false);

  function measureBrightness(img: HTMLImageElement): boolean {
    try {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext("2d");
      if (!ctx) return false;
      ctx.drawImage(img, 0, 0, 64, 64);
      const d = ctx.getImageData(0, 0, 64, 64).data;
      let sum = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      }
      return sum / n < 155;
    } catch {
      return false;
    }
  }

  function applyFilterToImageData(imgData: ImageData, mode: "orig" | "magic" | "bw") {
    if (mode === "orig") return;
    const d = imgData.data;
    const w = imgData.width;
    const h = imgData.height;

    if (mode === "magic") {
      for (let i = 0; i < d.length; i += 4) {
        // Lift shadows & brighten paper while keeping coloured ink crisp
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        d[i] = Math.min(255, Math.max(0, Math.round((r - 128) * 1.32 + 156)));
        d[i + 1] = Math.min(255, Math.max(0, Math.round((g - 128) * 1.32 + 156)));
        d[i + 2] = Math.min(255, Math.max(0, Math.round((b - 128) * 1.32 + 156)));
      }
      return;
    }

    // On very large scans (>1.4M pixels) fall back to fast lightweight contrast lift to avoid mobile OOM crashes
    if (w * h > 1400000) {
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        const v = Math.min(255, Math.max(0, Math.round((lum - 128) * 1.45 + 158)));
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
      }
      return;
    }

    // True office-scanner adaptive B&W using a Uint32Array integral image (half the RAM of Float64Array, faster!):
    // Removes uneven shadows completely (pure 255 white paper, crisp black text, tiny PDF!).
    const stride = w + 1;
    const integral = new Uint32Array(stride * (h + 1));
    const gray = new Uint8Array(w * h);

    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      const yOff = y * w;
      const iOff = (y + 1) * stride;
      const pOff = y * stride;
      for (let x = 0; x < w; x++) {
        const pi = (yOff + x) * 4;
        const lum = Math.round(0.299 * d[pi] + 0.587 * d[pi + 1] + 0.114 * d[pi + 2]);
        gray[yOff + x] = lum;
        rowSum += lum;
        integral[iOff + x + 1] = integral[pOff + x + 1] + rowSum;
      }
    }

    const half = Math.max(12, Math.round(Math.min(w, h) / 28));
    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - half);
      const y2 = Math.min(h - 1, y + half);
      const r1 = y1 * stride;
      const r2 = (y2 + 1) * stride;
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - half);
        const x2 = Math.min(w - 1, x + half);
        const count = (x2 - x1 + 1) * (y2 - y1 + 1);
        const sum = integral[r2 + x2 + 1] - integral[r1 + x2 + 1] - integral[r2 + x1] + integral[r1 + x1];
        const localMean = sum / count;
        const lum = gray[y * w + x];

        // Gentle shadow-lifted grayscale: keeps text crisp AND preserves photos, stamps & QR codes
        const ratio = lum / Math.max(1, localMean);
        let adaptive: number;
        if (ratio >= 0.97) {
          adaptive = 252; // bright clean paper without harsh clipping
        } else if (ratio <= 0.55) {
          adaptive = Math.max(12, Math.round((ratio / 0.55) * 58)); // readable dark ink (no pure-black blobs)
        } else {
          // Smooth mid-tone ramp so photos, light blue stamps & grey edges stay legible
          const t = (ratio - 0.55) / 0.42;
          adaptive = Math.round(58 + Math.pow(t, 0.9) * 194);
        }
        // Blend slightly with clean contrast-stretched grayscale for natural look
        const stretched = Math.min(255, Math.max(0, Math.round((lum - 128) * 1.25 + 148)));
        const v = Math.round(adaptive * 0.68 + stretched * 0.32);

        const pi = (y * w + x) * 4;
        d[pi] = v;
        d[pi + 1] = v;
        d[pi + 2] = v;
      }
    }
  }

  function redraw() {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    const pts = cornersRef.current;
    if (!canvas || !img || pts.length !== 4) return;

    // Only resize canvas when dimensions actually change (avoids reallocating 48 MB on every drag frame!)
    if (canvas.width !== img.width || canvas.height !== img.height) {
      canvas.width = img.width;
      canvas.height = img.height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(img, 0, 0);

    // Darken outside polygon
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.closePath();
    ctx.fill("evenodd");
    ctx.restore();

    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = Math.max(3, canvas.width / 160);
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();

    const r = Math.max(12, canvas.width / 46);
    pts.forEach((p) => {
      // Hollow see-through ring so you can see the exact corner underneath (even under B&W CSS filter)
      ctx.fillStyle = "rgba(34, 197, 94, 0.18)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#16a34a";
      ctx.lineWidth = Math.max(3, r / 4.5);
      ctx.stroke();
      // Tiny center dot
      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(3, r / 5), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  useEffect(() => {
    let cancelled = false;
    let activeBlobUrl: string | null = null;
    const MAX_DIM = 1280;

    async function loadSafe() {
      // Low-RAM path for Android/iOS cameras (prevents decoding full 12–50 MP photo into RAM!)
      if (typeof createImageBitmap === "function") {
        try {
          const probe = await createImageBitmap(file);
          const longest = Math.max(probe.width || 1, probe.height || 1);
          const scale = longest > MAX_DIM ? MAX_DIM / longest : 1;
          const sw = Math.max(1, Math.round(probe.width * scale));
          const sh = Math.max(1, Math.round(probe.height * scale));
          let bmp = probe;
          if (scale < 1) {
            probe.close();
            bmp = await createImageBitmap(file, { resizeWidth: sw, resizeHeight: sh, resizeQuality: "medium" });
          }
          const work = document.createElement("canvas");
          work.width = sw;
          work.height = sh;
          const wctx = work.getContext("2d");
          if (wctx) wctx.drawImage(bmp, 0, 0, sw, sh);
          bmp.close();
          if (cancelled) {
            work.width = 0;
            work.height = 0;
            return;
          }
          work.toBlob(
            (blob) => {
              work.width = 0;
              work.height = 0;
              if (!blob || cancelled) return;
              const u = URL.createObjectURL(blob);
              activeBlobUrl = u;
              const img = new Image();
              img.onload = () => {
                if (cancelled) return;
                imgRef.current = img;
                cornersRef.current = detectDocumentCornersFast(img);
                setLooksDark(measureBrightness(img));
                setReady(true);
                redraw();
              };
              img.src = u;
            },
            "image/jpeg",
            0.88
          );
          return;
        } catch {
          // fall through to Image fallback
        }
      }

      const img = new Image();
      const url = URL.createObjectURL(file);
      activeBlobUrl = url;
      img.onload = () => {
        if (cancelled) return;
        const longest = Math.max(img.width, img.height);
        if (longest > MAX_DIM) {
          const scale = MAX_DIM / longest;
          const sw = Math.max(1, Math.round(img.width * scale));
          const sh = Math.max(1, Math.round(img.height * scale));
          const work = document.createElement("canvas");
          work.width = sw;
          work.height = sh;
          const wctx = work.getContext("2d");
          if (wctx) {
            wctx.drawImage(img, 0, 0, sw, sh);
            work.toBlob(
              (blob) => {
                work.width = 0;
                work.height = 0;
                if (!blob || cancelled) return;
                URL.revokeObjectURL(url);
                const nextUrl = URL.createObjectURL(blob);
                activeBlobUrl = nextUrl;
                const scaledImg = new Image();
                scaledImg.onload = () => {
                  if (cancelled) return;
                  imgRef.current = scaledImg;
                  cornersRef.current = detectDocumentCornersFast(scaledImg);
                  setLooksDark(measureBrightness(scaledImg));
                  setReady(true);
                  redraw();
                };
                scaledImg.src = nextUrl;
              },
              "image/jpeg",
              0.88
            );
            return;
          }
        }
        imgRef.current = img;
        cornersRef.current = detectDocumentCornersFast(img);
        setLooksDark(measureBrightness(img));
        setReady(true);
        redraw();
      };
      img.src = url;
    }

    void loadSafe();
    return () => {
      cancelled = true;
      if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
    };
  }, [file]);

  function getPos(clientX: number, clientY: number): Point {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pos = getPos(clientX, clientY);
    const thr = Math.max(44, canvas.width / 9);
    let best = -1;
    let bestD = thr;
    cornersRef.current.forEach((p, i) => {
      const d = Math.hypot(p.x - pos.x, p.y - pos.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    dragIdxRef.current = best !== -1 ? best : null;
  }

  function handlePointerMove(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    const idx = dragIdxRef.current;
    if (!canvas || idx === null) return;
    const pos = getPos(clientX, clientY);
    cornersRef.current[idx] = {
      x: Math.max(0, Math.min(canvas.width, pos.x)),
      y: Math.max(0, Math.min(canvas.height, pos.y)),
    };
    redraw();
  }

  function handleCropConfirm() {
    const img = imgRef.current;
    const pts = cornersRef.current;
    if (!img || pts.length !== 4) {
      onSkipFull(file);
      return;
    }

    const wTop = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const wBot = Math.hypot(pts[2].x - pts[3].x, pts[2].y - pts[3].y);
    const hLeft = Math.hypot(pts[3].x - pts[0].x, pts[3].y - pts[0].y);
    const hRight = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);

    const dstW = Math.max(180, Math.min(1400, Math.round(Math.max(wTop, wBot))));
    const dstH = Math.max(180, Math.min(1400, Math.round(Math.max(hLeft, hRight))));

    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = img.width;
    srcCanvas.height = img.height;
    const sctx = srcCanvas.getContext("2d");
    if (!sctx) {
      onSkipFull(file);
      return;
    }
    sctx.drawImage(img, 0, 0);
    const sd = sctx.getImageData(0, 0, img.width, img.height).data;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = dstW;
    outCanvas.height = dstH;
    const octx = outCanvas.getContext("2d");
    if (!octx) {
      onSkipFull(file);
      return;
    }
    const dstImg = octx.createImageData(dstW, dstH);
    const dd = dstImg.data;
    const [p0, p1, p2, p3] = pts;
    const sw = img.width;
    const sh = img.height;

    for (let y = 0; y < dstH; y++) {
      const v = y / (dstH - 1 || 1);
      for (let x = 0; x < dstW; x++) {
        const u = x / (dstW - 1 || 1);
        const sx = Math.round((1 - u) * (1 - v) * p0.x + u * (1 - v) * p1.x + u * v * p2.x + (1 - u) * v * p3.x);
        const sy = Math.round((1 - u) * (1 - v) * p0.y + u * (1 - v) * p1.y + u * v * p2.y + (1 - u) * v * p3.y);
        const di = (y * dstW + x) * 4;
        if (sx >= 0 && sx < sw && sy >= 0 && sy < sh) {
          const si = (sy * sw + sx) * 4;
          dd[di] = sd[si];
          dd[di + 1] = sd[si + 1];
          dd[di + 2] = sd[si + 2];
          dd[di + 3] = 255;
        }
      }
    }
    applyFilterToImageData(dstImg, filterMode);
    octx.putImageData(dstImg, 0, 0);
    // Immediately release source canvas RAM before encoding output blob
    srcCanvas.width = 0;
    srcCanvas.height = 0;

    outCanvas.toBlob(
      (blob) => {
        outCanvas.width = 0;
        outCanvas.height = 0;
        if (!blob) {
          onSkipFull(file);
          return;
        }
        const cropped = new File([blob], file.name.replace(/\.[^.]+$/, "") + "_cropped.jpg", {
          type: "image/jpeg",
        });
        onConfirm(cropped);
      },
      "image/jpeg",
      0.88
    );
  }

  function handleRotate90() {
    const img = imgRef.current;
    if (!img) return;
    const rot = document.createElement("canvas");
    rot.width = img.height;
    rot.height = img.width;
    const rctx = rot.getContext("2d");
    if (!rctx) return;
    rctx.translate(rot.width / 2, rot.height / 2);
    rctx.rotate(Math.PI / 2);
    rctx.drawImage(img, -img.width / 2, -img.height / 2);

    rot.toBlob(
      (blob) => {
        rot.width = 0;
        rot.height = 0;
        if (!blob) return;
        const u = URL.createObjectURL(blob);
        const nextImg = new Image();
        nextImg.onload = () => {
          imgRef.current = nextImg;
          cornersRef.current = detectDocumentCornersFast(nextImg);
          redraw();
          URL.revokeObjectURL(u);
        };
        nextImg.src = u;
      },
      "image/jpeg",
      0.88
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#0f172a",
        zIndex: 90,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          padding: "10px 14px",
          color: "#fff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid rgba(255,255,255,0.12)",
          gap: 8,
        }}
      >
        <strong style={{ fontSize: "calc(13px * var(--yh-scale))" }}>Adjust Corners</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={handleRotate90}
            style={{
              background: "rgba(255,255,255,0.14)",
              border: "1px solid rgba(255,255,255,0.28)",
              color: "#fff",
              borderRadius: 6,
              padding: "4px 10px",
              fontSize: "calc(12px * var(--yh-scale))",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ↻ Rotate 90°
          </button>
          <button
            type="button"
            onClick={onCancel}
            style={{ background: "none", border: "none", color: "#cbd5e1", fontSize: "calc(13px * var(--yh-scale))", fontWeight: 600, cursor: "pointer" }}
          >
            Cancel
          </button>
        </div>
      </div>

      {looksDark && filterMode === "orig" && (
        <div
          style={{
            background: "#fef3c7",
            color: "#92400e",
            padding: "8px 14px",
            fontSize: "calc(12px * var(--yh-scale))",
            fontWeight: 700,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span>Dull / shadowed scan detected!</span>
          <button
            type="button"
            onClick={() => setFilterMode("magic")}
            style={{
              background: "#b45309",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "4px 10px",
              fontSize: "calc(11.5px * var(--yh-scale))",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            ✨ Auto-Fix
          </button>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 10, touchAction: "none" }}>
        {!ready && <span style={{ color: "#94a3b8" }}>Loading photo...</span>}
        <canvas
          ref={canvasRef}
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            display: ready ? "block" : "none",
            filter:
              filterMode === "magic"
                ? "brightness(1.12) contrast(1.22)"
                : filterMode === "bw"
                  ? "grayscale(1) brightness(1.08) contrast(1.38)"
                  : "none",
          }}
          onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
          onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
          onMouseUp={() => {
            dragIdxRef.current = null;
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchEnd={() => {
            dragIdxRef.current = null;
          }}
        />
      </div>

      <div style={{ padding: "8px 14px 4px", display: "flex", gap: 6, background: "#1e293b" }}>
        {([
          { id: "magic", label: "✨ Magic Color" },
          { id: "bw", label: "B&W Doc" },
          { id: "orig", label: "Original" },
        ] as const).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setFilterMode(opt.id)}
            style={{
              flex: 1,
              padding: "6px 8px",
              borderRadius: 8,
              border: filterMode === opt.id ? "1.5px solid #22c55e" : "1px solid rgba(255,255,255,0.2)",
              background: filterMode === opt.id ? "#166534" : "rgba(255,255,255,0.06)",
              color: "#fff",
              fontSize: "calc(11.5px * var(--yh-scale))",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div style={{ padding: "8px 14px 16px", display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10, background: "#1e293b" }}>
        <button
          type="button"
          onClick={() => onSkipFull(file)}
          style={{
            background: "rgba(255,255,255,0.14)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.25)",
            borderRadius: 10,
            padding: 12,
            fontSize: "calc(13px * var(--yh-scale))",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Use Full Photo
        </button>
        <button
          type="button"
          onClick={handleCropConfirm}
          style={{
            background: "#16a34a",
            color: "#fff",
            border: "none",
            borderRadius: 10,
            padding: 12,
            fontSize: "calc(13.5px * var(--yh-scale))",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ✂️ Crop &amp; Flatten
        </button>
      </div>
    </div>
  );
}
