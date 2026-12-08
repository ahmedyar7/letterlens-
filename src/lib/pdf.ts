// P-22: a PDF letter becomes page images (for the same on-device OCR as photos) plus its text layer, if it has one.
// Runs fully on the device. pdf.js is loaded only when a PDF is picked, so it never slows down the first visit.
// A password-protected PDF rejects with a PasswordException (the caller says so; we never ask for the password).
import { canvasToPng, MAX_IMAGE_SIDE } from "./image";

export interface PdfPage {
  image: Blob;
  /** the PDF's own text for this page; "" for a scanned page without a text layer */
  text: string;
}

/** Reads up to `maxPages` pages. `total` is the page count of the whole file, so the caller can say what was left out. */
export async function readPdf(data: Blob, maxPages: number): Promise<{ pages: PdfPage[]; total: number }> {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  // No scripting option: pdf.js 6 has no PDF JavaScript in this build and no eval for fonts (the CVE-2024-4367 path).
  const task = pdfjs.getDocument({ data: new Uint8Array(await data.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const pages: PdfPage[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      // About 2400 px on the long side, like a good photo: sharp enough for OCR, small enough for memory.
      const viewport = page.getViewport({ scale: Math.min(4, MAX_IMAGE_SIDE / Math.max(base.width, base.height)) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const content = await page.getTextContent();
      const text = content.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join("");
      pages.push({ image: await canvasToPng(canvas), text });
      page.cleanup();
    }
    return { pages, total: doc.numPages };
  } finally {
    await task.destroy();
  }
}
