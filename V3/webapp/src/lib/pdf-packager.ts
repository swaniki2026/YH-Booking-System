export interface PackagedPdfResult {
  pdfDataUrl: string;
  sizeKB: number;
  pageCount: number;
  wasConvertedFromImage: boolean;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image"));
    img.src = src;
  });
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

interface JpegPage {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
}

/**
 * Wraps 1 or more JPEG pages into a single valid multi-page PDF 1.4 document.
 */
function wrapJpegsInPdf(pages: JpegPage[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let len = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    len += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    len += b.length;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  // Obj 1: Catalog
  offsets.push(len);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages root (kids start at obj 3, 3 objects per page: Page, Image, Content)
  const kidRefs = pages.map((_, idx) => `${3 + idx * 3} 0 R`).join(" ");
  offsets.push(len);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kidRefs}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((p, idx) => {
    const pageObj = 3 + idx * 3;
    const imgObj = pageObj + 1;
    const contentObj = pageObj + 2;

    // Page object
    offsets.push(len);
    pushStr(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.width} ${p.height}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );

    // Image XObject
    offsets.push(len);
    pushStr(
      `${imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr("\nendstream\nendobj\n");

    // Content stream
    const contentStream = `q\n${p.width} 0 0 ${p.height} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets.push(len);
    pushStr(`${contentObj} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);
  });

  const xrefOffset = len;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const merged = new Uint8Array(len);
  let pos = 0;
  for (const p of parts) {
    merged.set(p, pos);
    pos += p.length;
  }
  return merged;
}

function freeCanvas(canvas: HTMLCanvasElement) {
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // ignore
  }
}

async function decodeDownscaled(file: File, maxDim: number): Promise<HTMLCanvasElement> {
  // Fast low-RAM path: decode directly at reduced size (avoids 12–50 MP bitmap RAM spikes on mobile!)
  if (typeof createImageBitmap === "function") {
    try {
      const probe = await createImageBitmap(file);
      const longest = Math.max(probe.width || 1, probe.height || 1);
      if (longest > maxDim) {
        const scale = maxDim / longest;
        const tw = Math.max(1, Math.round(probe.width * scale));
        const th = Math.max(1, Math.round(probe.height * scale));
        probe.close();
        const bmp = await createImageBitmap(file, { resizeWidth: tw, resizeHeight: th, resizeQuality: "medium" });
        const c = document.createElement("canvas");
        c.width = tw;
        c.height = th;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, tw, th);
          ctx.drawImage(bmp, 0, 0, tw, th);
        }
        bmp.close();
        return c;
      }
      const c = document.createElement("canvas");
      c.width = probe.width;
      c.height = probe.height;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, probe.width, probe.height);
        ctx.drawImage(probe, 0, 0);
      }
      probe.close();
      return c;
    } catch {
      // fall through to ObjectURL + Image fallback
    }
  }

  const objUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objUrl);
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round((img.width || 1200) * scale));
    const h = Math.max(1, Math.round((img.height || 1600) * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    }
    return c;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Converts 1 or more photos (e.g. Aadhaar Front + Back) into a single <= 185 KB multi-page PDF
 * (strictly under Parivahan Vahan's 200 KB limit with a safe cushion).
 * Memory-safe for mobile: decodes each photo once at reduced size and frees every canvas immediately.
 */
export async function packageFilesAsPdfUnder200KB(files: File[]): Promise<PackagedPdfResult> {
  if (files.length === 1 && !files[0].type.startsWith("image/")) {
    const dataUrl = await readAsDataUrl(files[0]);
    const sizeKB = Math.max(1, Math.round(files[0].size / 1024));
    return {
      pdfDataUrl: dataUrl,
      sizeKB,
      pageCount: 1,
      wasConvertedFromImage: false,
    };
  }

  const imageFiles = files.filter((f) => f.type.startsWith("image/"));
  const initialMaxDim = imageFiles.length > 1 ? 1050 : 1300;
  const sourceCanvases: HTMLCanvasElement[] = [];
  for (const f of imageFiles) {
    sourceCanvases.push(await decodeDownscaled(f, initialMaxDim));
  }

  let maxDim = initialMaxDim;
  let quality = sourceCanvases.length > 1 ? 0.68 : 0.78;
  let finalPdfBytes: Uint8Array = new Uint8Array(0);

  try {
    for (let attempt = 0; attempt < 12; attempt++) {
      const jpegPages: JpegPage[] = [];
      for (const src of sourceCanvases) {
        const scale = Math.min(1, maxDim / Math.max(src.width || 1, src.height || 1));
        const w = Math.max(1, Math.round(src.width * scale));
        const h = Math.max(1, Math.round(src.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(src, 0, 0, w, h);
          const jpegDataUrl = canvas.toDataURL("image/jpeg", quality);
          const jpegBytes = base64ToBytes(jpegDataUrl.split(",", 2)[1] || "");
          jpegPages.push({ jpegBytes, width: w, height: h });
        }
        freeCanvas(canvas);
      }

      finalPdfBytes = wrapJpegsInPdf(jpegPages);
      if (finalPdfBytes.length <= 185 * 1024) break;
      quality = Math.max(0.28, quality - 0.08);
      if (attempt >= 1) maxDim = Math.max(580, Math.round(maxDim * 0.8));
    }
  } finally {
    sourceCanvases.forEach(freeCanvas);
  }

  const pdfDataUrl = `data:application/pdf;base64,${bytesToBase64(finalPdfBytes)}`;
  const sizeKB = Math.max(1, Math.round(finalPdfBytes.length / 1024));

  return {
    pdfDataUrl,
    sizeKB,
    pageCount: imageFiles.length,
    wasConvertedFromImage: true,
  };
}

export async function packageFileAsPdfUnder200KB(file: File): Promise<PackagedPdfResult> {
  return packageFilesAsPdfUnder200KB([file]);
}
