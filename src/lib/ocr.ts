import { createWorker, type Worker } from "tesseract.js";

// Day 1: Tesseract loads its worker, core and German language data from its default CDN.
// Day 3 (D3.6, offline mode): self-host these under /public/tesseract and pass
// { workerPath, corePath, langPath } as the third argument to createWorker.
let workerPromise: Promise<Worker> | null = null;

// The logger is fixed when the worker is created, so it forwards to whichever runOcr call is active.
// Calls share one worker and Tesseract runs them one at a time.
let onActiveProgress: ((progress: number) => void) | null = null;

function getWorker() {
  workerPromise ??= createWorker("deu", undefined, {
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
