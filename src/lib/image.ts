// Browser-only image prep before OCR. Runs fully on device; no dependencies.

export const MAX_IMAGE_SIDE = 2400;

/** Downscales images whose longest side is > 2400 px (EXIF orientation respected) to PNG; otherwise returns the original. */
export async function prepareImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    if (longest <= MAX_IMAGE_SIDE) return file;
    const scale = MAX_IMAGE_SIDE / longest;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("IMAGE_ENCODE_FAILED"))), "image/png"),
    );
  } finally {
    bitmap.close();
  }
}
