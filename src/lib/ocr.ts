import { createWorker, type Worker } from "tesseract.js";
import { DE } from "./countries/de";

// Offline mode (D3.6): Tesseract's worker, core and language data are self-hosted under /tesseract
// (worker + core copied from node_modules by scripts/copy-tesseract.mjs; public/tesseract/lang/deu.traineddata.gz
// committed), so OCR never needs a CDN. German is precached; French (fra) downloads from this site the first time a
// French letter is read (plan.md step 4.1), and is cached by the browser after that.
//  - ABSOLUTE same-origin URLs: the paths are resolved inside the worker, not relative to the page.
//  - workerBlobURL: false: Tesseract's default blob worker runs importScripts(workerPath) from a blob: URL, where
//    relative paths break; a real same-origin worker is also controlled by the service worker when offline.
const asset = (path: string) => new URL(path, globalThis.location.origin).href;

let workerPromise: Promise<Worker> | null = null;
let workerLang: string | null = null;

// The logger is fixed when the worker is created, so it forwards to whichever runOcr call is active.
// Calls share one worker and Tesseract runs them one at a time.
let onActiveProgress: ((progress: number) => void) | null = null;

async function getWorker(lang: string) {
  // plan.md step 4: one worker for one language. A letter in another language replaces it (a read of the old
  // language still running is cancelled; reads run one at a time anyway).
  if (workerPromise && workerLang !== lang) await cancelOcr();
  workerLang = lang;
  // OEM 1 = LSTM only (Tesseract's default; unchanged from Day 1), so only the -lstm core files are needed.
  workerPromise ??= createWorker(lang, 1, {
    workerPath: asset("/tesseract/worker.min.js"),
    corePath: asset("/tesseract"),
    langPath: asset("/tesseract/lang"),
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === "recognizing text") onActiveProgress?.(m.progress);
    },
  }).catch((e: unknown) => {
    workerPromise = null; // if startup failed (e.g. offline), the next runOcr call retries instead of failing until reload
    throw e;
  });
  return workerPromise;
}

export const OCR_CANCELLED = "OCR_CANCELLED";

// LL-017: the reads waiting on the current worker. cancelOcr() rejects them, because a terminated worker never answers.
const pendingReads = new Set<(e: Error) => void>();

/** onProgress (optional) receives 0…1 while Tesseract recognises text. `lang`: Tesseract data name from the pack. */
export async function runOcr(
  image: File | Blob | string,
  onProgress?: (progress: number) => void,
  lang: string = DE.ocrLang,
): Promise<{ text: string; confidence: number; ms: number }> {
  const t0 = performance.now();
  const worker = await getWorker(lang);
  onActiveProgress = onProgress ?? null;
  let rejectRead!: (e: Error) => void;
  const cancelled = new Promise<never>((_, reject) => (rejectRead = reject));
  pendingReads.add(rejectRead);
  try {
    const { data } = await Promise.race([worker.recognize(image), cancelled]);
    return { text: data.text.trim(), confidence: Math.round(data.confidence), ms: Math.round(performance.now() - t0) };
  } finally {
    pendingReads.delete(rejectRead);
    if (onActiveProgress === onProgress) onActiveProgress = null;
  }
}

/**
 * P-17: reads the pages one after another (one Tesseract worker) and joins them with a blank line, in order.
 * Progress runs 0 → 1 over all pages; confidence is the average.
 */
export async function runOcrPages(
  images: (Blob | string)[],
  onProgress?: (progress: number) => void,
  lang: string = DE.ocrLang,
): Promise<{ text: string; confidence: number; ms: number }> {
  const pages: { text: string; confidence: number; ms: number }[] = [];
  for (const [i, image] of images.entries()) {
    pages.push(await runOcr(image, onProgress && ((p) => onProgress((i + p) / images.length)), lang));
  }
  return {
    text: pages.map((p) => p.text).filter(Boolean).join("\n\n"),
    confidence: Math.round(pages.reduce((sum, p) => sum + p.confidence, 0) / pages.length),
    ms: pages.reduce((sum, p) => sum + p.ms, 0),
  };
}

/**
 * LL-017: stops a running read. Tesseract can't abort one recognize() call, so the worker is terminated (freeing its
 * WASM memory) and the next runOcr starts a new one instead of queueing behind the abandoned image.
 */
export async function cancelOcr(): Promise<void> {
  const current = workerPromise;
  if (!current) return;
  workerPromise = null;
  onActiveProgress = null;
  for (const reject of pendingReads) reject(new Error(OCR_CANCELLED));
  pendingReads.clear();
  try {
    await (await current).terminate();
  } catch {
    // startup failed or already gone: nothing to stop
  }
}
