import { createWorker, type Worker } from "tesseract.js";

// Offline mode (D3.6): Tesseract's worker, core and German language data are self-hosted under /tesseract
// (worker + core copied from node_modules by scripts/copy-tesseract.mjs; public/tesseract/lang/deu.traineddata.gz
// committed), so OCR never needs a CDN and the service worker can precache everything.
//  - ABSOLUTE same-origin URLs: the paths are resolved inside the worker, not relative to the page.
//  - workerBlobURL: false: Tesseract's default blob worker runs importScripts(workerPath) from a blob: URL, where
//    relative paths break; a real same-origin worker is also controlled by the service worker when offline.
const asset = (path: string) => new URL(path, globalThis.location.origin).href;

let workerPromise: Promise<Worker> | null = null;

// The logger is fixed when the worker is created, so it forwards to whichever runOcr call is active.
// Calls share one worker and Tesseract runs them one at a time.
let onActiveProgress: ((progress: number) => void) | null = null;

function getWorker() {
  // OEM 1 = LSTM only (Tesseract's default; unchanged from Day 1), so only the -lstm core files are needed.
  workerPromise ??= createWorker("deu", 1, {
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

/** onProgress (optional) receives 0…1 while Tesseract recognises text. */
export async function runOcr(
  image: File | Blob | string,
  onProgress?: (progress: number) => void,
): Promise<{ text: string; confidence: number; ms: number }> {
  const t0 = performance.now();
  const worker = await getWorker();
  onActiveProgress = onProgress ?? null;
  try {
    const { data } = await worker.recognize(image);
    return { text: data.text.trim(), confidence: Math.round(data.confidence), ms: Math.round(performance.now() - t0) };
  } finally {
    if (onActiveProgress === onProgress) onActiveProgress = null;
  }
}
