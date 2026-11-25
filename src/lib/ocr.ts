import { createWorker, type Worker } from "tesseract.js";

// Day 1: Tesseract loads its worker, core and German language data from its default CDN.
// Day 3 (D3.6, offline mode): self-host these under /public/tesseract and pass
// { workerPath, corePath, langPath } as the third argument to createWorker.
let workerPromise: Promise<Worker> | null = null;

function getWorker() {
  workerPromise ??= createWorker("deu");
  return workerPromise;
}

export async function runOcr(image: File | Blob | string): Promise<{ text: string; confidence: number; ms: number }> {
  const t0 = performance.now();
  const worker = await getWorker();
  const { data } = await worker.recognize(image);
  return { text: data.text.trim(), confidence: Math.round(data.confidence), ms: Math.round(performance.now() - t0) };
}
