import { deviceCreate, extractOnDevice } from "./models";

export type NanoStatus = "available" | "downloadable" | "downloading" | "unavailable";

// Chrome's built-in Prompt API (not typed in lib.dom yet).
type LanguageModelGlobal = {
  availability(options?: unknown): Promise<NanoStatus>;
};

export async function nanoStatus(): Promise<NanoStatus> {
  const LM = (globalThis as unknown as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
  if (!LM) return "unavailable";
  try {
    return await LM.availability(deviceCreate);
  } catch {
    return "unavailable";
  }
}

/** Must be called from a click handler (Chrome requires a user gesture to start the download). */
export async function enablePrivateMode(onProgress: (pct: number) => void) {
  await extractOnDevice.initializeDeviceModel((v) => onProgress(Math.round(v * 100)));
}
