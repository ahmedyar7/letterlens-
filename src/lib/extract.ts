import type { GenerativeModel } from "firebase/ai";
import type { Extraction, ExtractionResult } from "@/types";
import { extractInCloud, extractOnDevice } from "./models";

async function run(model: GenerativeModel, letterText: string): Promise<ExtractionResult> {
  const t0 = performance.now();
  const result = await model.generateContent(`Letter:\n"""${letterText}"""`);
  const raw = result.response.text();
  let data: Extraction;
  try {
    data = JSON.parse(raw) as Extraction;
  } catch {
    throw new Error(`Model did not return valid JSON:\n${raw.slice(0, 500)}`);
  }
  return {
    data,
    source: result.response.inferenceSource, // "on_device" | "in_cloud"
    ms: Math.round(performance.now() - t0),
  };
}

/** ROUTE A — the letter text never leaves the device. */
export const extractOnDeviceRoute = (ocrText: string) => run(extractOnDevice, ocrText);

/** ROUTE B — only ever pass REDACTED text here (redaction + consent dialog come on Day 2). */
export const extractInCloudRoute = (redactedText: string) => run(extractInCloud, redactedText);
