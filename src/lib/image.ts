// Browser-only image prep before OCR. Runs fully on device; no dependencies.

export const MAX_IMAGE_SIDE = 2400;

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("IMAGE_ENCODE_FAILED"))), "image/png"),
  );
}

/** Draws the bitmap at `scale` and encodes it as PNG; null if the browser has no 2D canvas. */
async function bitmapToPng(bitmap: ImageBitmap, scale: number): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvasToPng(canvas);
}

/** Downscales images whose longest side is > 2400 px (EXIF orientation respected) to PNG; otherwise returns the original. */
export async function prepareImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    if (longest <= MAX_IMAGE_SIDE) return file;
    return (await bitmapToPng(bitmap, MAX_IMAGE_SIDE / longest)) ?? file;
  } finally {
    bitmap.close();
  }
}

/**
 * P-23: an iPhone (HEIC/HEIF) photo as PNG, using only the browser's own decoder. Null where the browser or the
 * system can't decode HEIC (the caller then asks for a JPEG).
 * ponytail: no decoder library; add one (e.g. heic2any, lazy-loaded) if many users hit the JPEG message.
 */
export async function heicToPng(file: Blob): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    return await bitmapToPng(bitmap, Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height)));
  } finally {
    bitmap.close();
  }
}
