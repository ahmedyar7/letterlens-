import type { CountryPack } from "./countries/types";
import { deviceCreateFor, deviceDownloadModel } from "./models";

type Lang = CountryPack["nanoInputLang"];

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

// Test switch (Part A, finding 10): Chrome flags and the Nano model are shared by every Chrome profile,
// so Route B can't be tested on a Nano machine without it. "?nano=off" makes the app behave as if Nano
// were unavailable for this tab session; "?nano=on" turns that off again.
// This switch can only force the MORE cautious path (consent + redaction + cloud). It never skips consent
// or redaction, and it can never make the app treat Nano as available.
const NANO_OVERRIDE_KEY = "letterlens.nanoOverride";

function readNanoOverrideFromUrl() {
  try {
    const value = new URLSearchParams(globalThis.location?.search ?? "").get("nano");
    if (value === "off") sessionStorage.setItem(NANO_OVERRIDE_KEY, "off");
    else if (value === "on") sessionStorage.removeItem(NANO_OVERRIDE_KEY);
  } catch {
    // no window / storage blocked: no override
  }
}
readNanoOverrideFromUrl();

/** True while "?nano=off" is active in this tab, so the UI can show a test-mode banner. */
export function isNanoOverridden(): boolean {
  try {
    return sessionStorage.getItem(NANO_OVERRIDE_KEY) === "off";
  } catch {
    return false;
  }
}

/** Chrome normally answers within a second. If it can't reach its model service it may never answer (found on Day 5). */
export const AVAILABILITY_TIMEOUT_MS = 8_000;

/** Chrome's answer, or "no_answer" after the time limit. A failed check counts as "unavailable". */
/** `lang`: the letter's language (plan.md step 4). Chrome answers per language, e.g. "unavailable" for French only. */
async function askChrome(LM: LanguageModelGlobal, lang: Lang = "de"): Promise<NanoStatus | "no_answer"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"no_answer">((resolve) => {
    timer = setTimeout(() => resolve("no_answer"), AVAILABILITY_TIMEOUT_MS);
  });
  try {
    return await Promise.race([LM.availability(deviceCreateFor(lang)), timeout]);
  } catch {
    return "unavailable";
  } finally {
    clearTimeout(timer);
  }
}

/** No answer in time counts as "unavailable": only ever the MORE cautious path (consent + redaction). */
export async function nanoStatus(lang: Lang = "de"): Promise<NanoStatus> {
  if (isNanoOverridden()) return "unavailable"; // don't touch LanguageModel at all
  const LM = getLanguageModel();
  if (!LM) return "unavailable";
  const answer = await askChrome(LM, lang);
  return answer === "no_answer" ? "unavailable" : answer;
}

/** Thrown when Chrome has the Prompt API but doesn't answer. Carries no letter content. */
export const PROMPT_API_NO_ANSWER = "PROMPT_API_NO_ANSWER";

/**
 * Call it before a PREFER_ON_DEVICE request (the checklist). There the SDK asks Chrome itself, without a time limit, so
 * it would wait forever if Chrome never answers. Only checks THAT Chrome answers: which route runs stays the SDK's
 * choice, and a model that has started is never cut off. Without the Prompt API the SDK doesn't ask, so there is nothing
 * to wait for. Ignores "?nano=off" on purpose: that switch doesn't reach the SDK.
 */
export async function assertPromptApiAnswers(): Promise<void> {
  const LM = getLanguageModel();
  if (LM && (await askChrome(LM)) === "no_answer") throw new Error(PROMPT_API_NO_ANSWER);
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
export async function assertOnDeviceReady(lang: Lang = "de"): Promise<void> {
  if (!hasPromptApi()) throw new Error("ON_DEVICE_UNAVAILABLE: no-prompt-api");
  const status = await nanoStatus(lang);
  if (status !== "available") throw new Error(`ON_DEVICE_UNAVAILABLE: ${status}`);
}

/** Must be called from a click handler (Chrome requires a user gesture to start the download). */
export async function enablePrivateMode(onProgress: (pct: number) => void) {
  await deviceDownloadModel.initializeDeviceModel((v) => onProgress(Math.round(v * 100)));
}
