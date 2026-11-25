import { deviceCreate, extractOnDevice } from "./models";

export type NanoStatus = "available" | "downloadable" | "downloading" | "unavailable";

// Chrome's built-in Prompt API (not typed in lib.dom yet).
type LanguageModelGlobal = {
  availability(options?: unknown): Promise<NanoStatus>;
};

function getLanguageModel(): LanguageModelGlobal | undefined {
  return (globalThis as unknown as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
}

/** True if Chrome exposes the Prompt API (globalThis.LanguageModel). */
export function hasPromptApi(): boolean {
  return getLanguageModel() !== undefined;
}

export async function nanoStatus(): Promise<NanoStatus> {
  const LM = getLanguageModel();
  if (!LM) return "unavailable";
  try {
    return await LM.availability(deviceCreate);
  } catch {
    return "unavailable";
  }
}

/**
 * Guard for EVERY on-device call. Call it right before generateContent.
 *
 * firebase/ai (13.4.0) creates no ChromeAdapter when globalThis.LanguageModel is missing.
 * Without an adapter, callCloudOrDevice sends the request to the cloud, EVEN in ONLY_ON_DEVICE mode.
 * That would send unredacted letter text to Gemini. So we only allow the call when the model is
 * ready right now ("available"). The SDK would also wait for a download; we don't.
 *
 * Throws "ON_DEVICE_UNAVAILABLE: <status>" (status "no-prompt-api" if LanguageModel is missing).
 */
export async function assertOnDeviceReady(): Promise<void> {
  if (!hasPromptApi()) throw new Error("ON_DEVICE_UNAVAILABLE: no-prompt-api");
  const status = await nanoStatus();
  if (status !== "available") throw new Error(`ON_DEVICE_UNAVAILABLE: ${status}`);
}

/** Must be called from a click handler (Chrome requires a user gesture to start the download). */
export async function enablePrivateMode(onProgress: (pct: number) => void) {
  await extractOnDevice.initializeDeviceModel((v) => onProgress(Math.round(v * 100)));
}
