import type { GenerativeModel } from "firebase/ai";
import type { Extraction, ExtractionResult } from "@/types";
import { getExtractInCloud, getExtractOnDevice } from "./models";
import { EXTRACT_BAD_JSON } from "./analysis";
import { assertOnDeviceReady } from "./nano";

async function run(model: GenerativeModel, letterText: string, mustBeOnDevice: boolean): Promise<ExtractionResult> {
  const t0 = performance.now();
  const result = await model.generateContent(`Letter:\n"""${letterText}"""`);
  // Second line of defence. Should never fire, because assertOnDeviceReady() runs first.
  if (mustBeOnDevice && result.response.inferenceSource !== "on_device") {
    throw new Error("ON_DEVICE_ROUTE_LEAK");
  }
  const raw = result.response.text();
  let data: Extraction;
  try {
    data = JSON.parse(raw) as Extraction;
  } catch {
    // Deliberately carries NO model output (it can quote the letter). The UI maps the code to a fixed message.
    throw new Error(EXTRACT_BAD_JSON);
  }
  return {
    data,
    source: result.response.inferenceSource, // "on_device" | "in_cloud"
    ms: Math.round(performance.now() - t0),
  };
}

/** ROUTE A — the letter text never leaves the device. Throws ON_DEVICE_UNAVAILABLE before any request if Nano isn't ready. */
export async function extractOnDeviceRoute(ocrText: string): Promise<ExtractionResult> {
  await assertOnDeviceReady(); // without this, a missing Prompt API would send the text to the cloud
  return run(getExtractOnDevice(), ocrText, true); // model built from config at call time; mode fixed in models.ts
}

/** ROUTE B — only ever pass REDACTED text here, after the user approved the consent dialog. */
export const extractInCloudRoute = (redactedText: string) => run(getExtractInCloud(), redactedText, false);
