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
  const sw = 180;
  const sh = Math.max(1, Math.round((sw / Math.max(1, img.width)) * img.height));
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d");
  if (!ctx) {
    return [
      { x: img.width * 0.08, y: img.height * 0.12 },
      { x: img.width * 0.92, y: img.height * 0.12 },
      { x: img.width * 0.92, y: img.height * 0.88 },
      { x: img.width * 0.08, y: img.height * 0.88 },
    ];
  }
  ctx.drawImage(img, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let cnt = 0;
  for (let x = 0; x < sw; x += 4) {
    for (const y of [2, sh - 3]) {
      const i = (y * sw + x) * 4;
      bgR += data[i];
      bgG += data[i + 1];
      bgB += data[i + 2];
      cnt++;
    }
  }
  bgR /= Math.max(1, cnt);
  bgG /= Math.max(1, cnt);
  bgB /= Math.max(1, cnt);

  let minX = sw;
  let maxX = 0;
  let minY = sh;
  let maxY = 0;
  let hits = 0;
  for (let y = 4; y < sh - 4; y++) {
    for (let x = 4; x < sw - 4; x++) {
      const i = (y * sw + x) * 4;
      const diff = Math.abs(data[i] - bgR) + Math.abs(data[i + 1] - bgG) + Math.abs(data[i + 2] - bgB);
      const gx = Math.abs(data[i] - data[i - 4]);
      const gy = Math.abs(data[i] - data[i - sw * 4]);
      if (diff > 55 || gx + gy > 42) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        hits++;
      }
    }
  }

  if (hits < 50 || maxX - minX < 25 || maxY - minY < 25) {
    return [
      { x: img.width * 0.08, y: img.height * 0.12 },
      { x: img.width * 0.92, y: img.height * 0.12 },
      { x: img.width * 0.92, y: img.height * 0.88 },
      { x: img.width * 0.08, y: img.height * 0.88 },
    ];
  }

  const sx = img.width / sw;
  const sy = img.height / sh;
  const pad = 6;
  const x1 = Math.max(0, (minX - pad) * sx);
  const y1 = Math.max(0, (minY - pad) * sy);
  const x2 = Math.min(img.width, (maxX + pad) * sx);
  const y2 = Math.min(img.height, (maxY + pad) * sy);
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

export function DocCornerCropper({ file, onConfirm, onSkipFull, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const cornersRef = useRef<Point[]>([]);
  const dragIdxRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);

  function redraw() {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    const pts = cornersRef.current;
    if (!canvas || !img || pts.length !== 4) return;

    canvas.width = img.width;
    canvas.height = img.height;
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

    const r = Math.max(18, canvas.width / 24);
    pts.forEach((p) => {
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(3, r / 4);
      ctx.stroke();
    });
  }

  useEffect(() => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      imgRef.current = img;
      cornersRef.current = detectDocumentCornersFast(img);
      setReady(true);
      redraw();
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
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
    octx.putImageData(dstImg, 0, 0);

    outCanvas.toBlob(
      (blob) => {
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
      0.92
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
        }}
      >
        <strong style={{ fontSize: 14 }}>Adjust Corners (Auto-Detected)</strong>
        <button
          type="button"
          onClick={onCancel}
          style={{ background: "none", border: "none", color: "#cbd5e1", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
        >
          Cancel
        </button>
      </div>

      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 10, touchAction: "none" }}>
        {!ready && <span style={{ color: "#94a3b8" }}>Detecting edges...</span>}
        <canvas
          ref={canvasRef}
          style={{ maxWidth: "100%", maxHeight: "100%", display: ready ? "block" : "none" }}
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

      <div style={{ padding: "10px 14px 16px", display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10, background: "#1e293b" }}>
        <button
          type="button"
          onClick={() => onSkipFull(file)}
          style={{
            background: "rgba(255,255,255,0.14)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.25)",
            borderRadius: 10,
            padding: 12,
            fontSize: 13,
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
            fontSize: 13.5,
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
