export type CompressionResult = {
  file: File;
  originalBytes: number;
  finalBytes: number;
  exception: boolean;
  detail: string;
};

const MIN_LONG_EDGE = 1600;
const QUALITY_FLOOR = 0.72;

export async function compressImage(file: File, targetKb: number): Promise<CompressionResult> {
  const originalBytes = file.size;
  if (!file.type.startsWith("image/")) {
    return {
      file,
      originalBytes,
      finalBytes: originalBytes,
      exception: originalBytes > targetKb * 1024,
      detail: originalBytes > targetKb * 1024 ? "PDF retained at full size — approval required" : "PDF retained",
    };
  }

  const bitmap = await createImageBitmap(file);
  const longEdge = Math.max(bitmap.width, bitmap.height);
  const scale = longEdge > MIN_LONG_EDGE ? MIN_LONG_EDGE / longEdge : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return { file, originalBytes, finalBytes: originalBytes, exception: true, detail: "Compression unavailable" };
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const target = targetKb * 1024;
  let quality = 0.85;
  let blob: Blob | null = null;
  while (quality >= QUALITY_FLOOR) {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= target) break;
    quality -= 0.05;
  }
  if (!blob) blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY_FLOOR));
  if (!blob) {
    return { file, originalBytes, finalBytes: originalBytes, exception: true, detail: "Compression failed" };
  }

  const compressed = new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  const exception = compressed.size > target;
  return {
    file: compressed,
    originalBytes,
    finalBytes: compressed.size,
    exception,
    detail: exception
      ? `Stopped at legibility floor · ${Math.round(compressed.size / 1024)} KB (limit ${targetKb} KB) — approval required`
      : `Compressed ${Math.round(originalBytes / 1024)} KB → ${Math.round(compressed.size / 1024)} KB`,
  };
}
