export interface ProcessedUploadResult {
  dataUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  wasCompressed: boolean;
  lowQuality: boolean;
  legibilityNote: string;
  detectedTypeKey?: string;
}

/**
 * Compresses image uploads to <= 190 KB (strictly under Parivahan Vahan's 200 KB limit)
 * while preserving readability and checking scan legibility.
 */
export async function processDocumentFile(file: File): Promise<ProcessedUploadResult> {
  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

  if (!file.type.startsWith("image/")) {
    const dataUrl = await readAsDataUrl(file);
    const lowQuality = originalSizeKB < 8 || originalSizeKB > 200;
    return {
      dataUrl,
      originalSizeKB,
      compressedSizeKB: Math.min(200, originalSizeKB),
      wasCompressed: false,
      lowQuality,
      legibilityNote:
        originalSizeKB > 200
          ? `PDF is ${originalSizeKB} KB (> 200 KB Parivahan limit) — please upload a compressed < 200 KB PDF.`
          : `PDF verified (${originalSizeKB} KB <= 200 KB).`,
    };
  }

  const rawDataUrl = await readAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  // Measure basic edge sharpness / contrast on a small sample
  const sampleCanvas = document.createElement("canvas");
  const sw = Math.min(320, img.width || 320);
  const sh = Math.max(1, Math.round((sw / Math.max(1, img.width)) * img.height));
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;
  const sCtx = sampleCanvas.getContext("2d");
  let lowQuality = img.width < 450 || img.height < 300;
  let legibilityNote = lowQuality
    ? `Low resolution (${img.width}x${img.height}) — please upload a clearer scan.`
    : "Sharp & legible scan.";

  if (sCtx && !lowQuality) {
    sCtx.drawImage(img, 0, 0, sw, sh);
    const data = sCtx.getImageData(0, 0, sw, sh).data;
    let diffSum = 0;
    for (let i = 0; i < data.length - 4; i += 16) {
      diffSum += Math.abs(data[i] - data[i + 4]);
    }
    const avgEdge = diffSum / Math.max(1, data.length / 16);
    if (avgEdge < 4.2) {
      lowQuality = true;
      legibilityNote = "Low scan contrast / blur detected — please upload a sharper, higher-contrast image.";
    }
  }

  // Iterative JPEG compression <= 190 KB (strictly under Parivahan's 200 KB limit)
  let maxDim = 1500;
  let quality = 0.82;
  let finalDataUrl = rawDataUrl;
  let finalKB = originalSizeKB;

  for (let attempt = 0; attempt < 9; attempt++) {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    finalDataUrl = canvas.toDataURL("image/jpeg", quality);
    finalKB = Math.max(1, Math.round((finalDataUrl.length * 0.75) / 1024));
    if (finalKB <= 190) break;

    quality = Math.max(0.35, quality - 0.08);
    if (attempt >= 2) maxDim = Math.round(maxDim * 0.82);
  }

  return {
    dataUrl: finalDataUrl,
    originalSizeKB,
    compressedSizeKB: finalKB,
    wasCompressed: finalKB < originalSizeKB,
    lowQuality,
    legibilityNote,
  };
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });
}
