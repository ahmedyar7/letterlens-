import type { InferenceSource } from "firebase/ai";
import type { Extraction } from "@/types";
import type { NanoStatus } from "./nano";
import { restore, type PiiKind, type RedactionMap } from "./redact";
import type { ValidatedExtraction } from "./validate";

// Pure analysis logic (no React, no Firebase runtime). The hook in src/hooks/useLetterAnalysis.ts drives it.
// Architecture (plan §3): OCR → nanoStatus() → Route A (ONLY_ON_DEVICE) or consent → redact() → Route B → validate().

export type AnalysisInput =
  /** P-17: one photo per page, in reading order (1 to MAX_PAGES) */
  | { kind: "image"; images: Blob[] }
  | { kind: "text"; text: string }
  | { kind: "sample"; sampleId: string; imageUrl: string };

export type ConsentReason = "unavailable" | "downloadable" | "downloading" | "device_error";

export type Route = "A" | "B";

export interface AnalysisResult {
  input: { kind: AnalysisInput["kind"]; sampleId?: string };
  /** original OCR or pasted text (shown on screen, never sent raw) */
  text: string;
  /** null for pasted text */
  ocrConfidence: number | null;
  route: Route;
  /** from the SDK's inferenceSource; the badge shows THIS, not the intended route */
  source: InferenceSource;
  sourceMismatch: boolean;
  ms: { ocr: number | null; model: number };
  extraction: ValidatedExtraction;
  /** Route A only ([] on Route B); memory only; input to redactForCloud() (layer 2) in pii.ts */
  piiSpans: Extraction["piiSpans"];
  /** Route B only */
  redactionCounts: Record<PiiKind, number> | null;
  /** Route B: what the consent-step redaction removed (spansFromMap), so later cloud calls re-redact it (LL-006). Memory only. */
  knownSpans: { text: string; kind: PiiKind }[];
  truncated: boolean;
}

export type AnalysisState =
  | { phase: "idle" }
  | { phase: "reading"; runId: number; progress: number | null }
  | { phase: "extracting"; runId: number; route: Route; startedAt: number }
  | {
      phase: "needs_consent";
      runId: number;
      reason: ConsentReason;
      /** sample letters use the fictional recipient, so the preview doesn't nag about Settings */
      inputKind: AnalysisInput["kind"];
      text: string;
      redactedText: string;
      counts: Record<PiiKind, number>;
      deviceError?: string;
    }
  | { phase: "done"; runId: number; result: AnalysisResult }
  | { phase: "error"; runId: number; message: string; retryable: boolean };

export type AnalysisAction =
  | { type: "start"; runId: number }
  | { type: "progress"; runId: number; progress: number }
  | { type: "extracting"; runId: number; route: Route; startedAt: number }
  | {
      type: "needs_consent";
      runId: number;
      reason: ConsentReason;
      inputKind: AnalysisInput["kind"];
      text: string;
      redactedText: string;
      counts: Record<PiiKind, number>;
      deviceError?: string;
    }
  | { type: "approve"; runId: number; startedAt: number }
  | { type: "cancel"; runId: number }
  | { type: "done"; runId: number; result: AnalysisResult }
  | { type: "error"; runId: number; message: string; retryable: boolean }
  | { type: "reset" };

export const MIN_TEXT_CHARS = 40;
/** The on-device limit is 9,216 tokens including prompt and output. */
export const MAX_DEVICE_CHARS = 12_000;
/** P-17: photos per letter. The text limits below still apply to all pages together. */
export const MAX_PAGES = 5;
/** LL-009: longest text LetterLens reads at all (a long letter is ~6,000). Longer input is refused, never sent. */
export const MAX_INPUT_CHARS = 20_000;
export const TOO_MUCH_TEXT = `This text is too long. LetterLens reads one letter of up to ${MAX_INPUT_CHARS.toLocaleString("en")} characters: paste only the letter.`;

/** Non-space characters, for the MIN_TEXT_CHARS check. */
export const visibleChars = (text: string) => text.replace(/\s/g, "").length;

export function decideRoute(status: NanoStatus | undefined): { route: "A" } | { route: "consent"; reason: ConsentReason } {
  if (status === "available") return { route: "A" };
  if (status === "downloadable" || status === "downloading") return { route: "consent", reason: status };
  return { route: "consent", reason: "unavailable" };
}

// Enum fields hold fixed values, never letter text; leave them untouched.
const ENUM_KEYS = new Set(["letterType", "urgency", "kind"]);

function restoreDeep(value: unknown, map: RedactionMap): unknown {
  if (typeof value === "string") return restore(value, map);
  if (Array.isArray(value)) return value.map((v) => restoreDeep(v, map));
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = ENUM_KEYS.has(k) ? v : restoreDeep(v, map);
    return out;
  }
  return value;
}

/**
 * Route B: the cloud only saw redacted text, so its quotes and summary contain [NAME_1] etc.
 * Restore EVERY string (deep copy) before validation, or quotes never match the original (Part A, finding 2).
 */
export function restoreExtraction(extraction: Extraction, map: RedactionMap): Extraction {
  return restoreDeep(extraction, map) as Extraction;
}

/**
 * Every action except start/reset carries the runId of the run that produced it. Actions from an older
 * run are ignored (StrictMode double effects, double clicks, a result arriving after cancel; finding 14).
 */
export function analysisReducer(state: AnalysisState, action: AnalysisAction): AnalysisState {
  if (action.type === "reset") return { phase: "idle" };
  if (action.type === "start") return { phase: "reading", runId: action.runId, progress: null };
  if (state.phase === "idle" || action.runId !== state.runId) return state;

  switch (action.type) {
    case "progress":
      return state.phase === "reading" ? { ...state, progress: action.progress } : state;
    case "extracting":
      return { phase: "extracting", runId: action.runId, route: action.route, startedAt: action.startedAt };
    case "needs_consent":
      return {
        phase: "needs_consent",
        runId: action.runId,
        reason: action.reason,
        inputKind: action.inputKind,
        text: action.text,
        redactedText: action.redactedText,
        counts: action.counts,
        deviceError: action.deviceError,
      };
    case "approve":
      return state.phase === "needs_consent"
        ? { phase: "extracting", runId: action.runId, route: "B", startedAt: action.startedAt }
        : state;
    case "cancel":
      return state.phase === "needs_consent" ? { phase: "idle" } : state;
    case "done":
      return { phase: "done", runId: action.runId, result: action.result };
    case "error":
      return { phase: "error", runId: action.runId, message: action.message, retryable: action.retryable };
  }
}

/** Thrown by extract.ts when the model's answer isn't valid JSON. Carries no model output. */
export const EXTRACT_BAD_JSON = "EXTRACT_BAD_JSON";

/** The HTTP status of a failed request: customErrorData.status (Firebase), or the "[404 ...]" the AI SDK puts in the message. */
function httpStatus(e: Record<string, unknown>): number | undefined {
  const status = (e.customErrorData as Record<string, unknown> | undefined)?.status;
  if (typeof status === "number") return status;
  const m = typeof e.message === "string" ? /\[(\d{3})\b/.exec(e.message) : null;
  return m ? Number(m[1]) : undefined;
}

/**
 * Friendly message from error codes / names / messages only. Never returns the error's own text (it may quote model output).
 * `dev`: on the dev server App Check uses a debug token per browser profile. It is new after "Clear site data", and every
 * cloud call fails until it is registered, so the message says what to do instead of only "Reload".
 */
export function toUserError(err: unknown, dev: boolean = import.meta.env.DEV): { message: string; retryable: boolean } {
  const e = (typeof err === "object" && err !== null ? err : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const http = httpStatus(e);
  const name = str(e.name);
  const haystack = [name, str(e.code), str(e.status), str(http), err instanceof Error ? err.message : str(err)]
    .join(" ")
    .toLowerCase();
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;

  if (haystack.includes(EXTRACT_BAD_JSON.toLowerCase())) {
    return { message: "The answer came back in a format we couldn't read. Try again.", retryable: true };
  }
  // Before App Check: its own network failures ("appCheck/fetch-network-error") are a connection problem.
  if (offline || /fetch-network-error/.test(haystack)) {
    return { message: "You're offline. Cloud mode needs internet.", retryable: true };
  }
  if (http === 429 || /\b429\b|quota|resource[_-]exhausted|rate.?limit/.test(haystack)) {
    return { message: "The cloud model is busy. Try again in a minute.", retryable: true };
  }
  // LL-016: Firestore's bare "permission-denied" is a rules rejection (e.g. a field it doesn't accept), not App Check.
  if (str(e.code) === "permission-denied" && !/app.?check/.test(haystack)) {
    return { message: "This change wasn't allowed, so it couldn't be saved. Reload the page and try again.", retryable: false };
  }
  if (http === 401 || http === 403 || /app.?check|\b403\b|permission[_-]denied|unauthenticated/.test(haystack)) {
    return dev
      ? {
          message:
            "Security check failed: this browser's App Check debug token isn't registered. Register it in Firebase console → App Check → Apps → Manage debug tokens, then try again.",
          retryable: true, // the debug token is exchanged again on the next call, so no reload is needed
        }
      : {
          message: "Security check failed. Reload the page, and turn off ad or script blockers for this site.",
          retryable: false,
        };
  }
  // A real HTTP answer from the server is never "offline", although the AI SDK's code for it is "fetch-error".
  if (http === 404) return { message: "This Gemini model isn't available right now. Try again later.", retryable: true };
  if (http !== undefined && http >= 500) {
    return { message: "Gemini is overloaded right now. Try again in a moment.", retryable: true };
  }
  if (name === "AbortError" || /timeout|timed out/.test(haystack)) {
    return { message: "Gemini took too long to answer. Try again.", retryable: true };
  }
  if (/response-error/.test(haystack)) {
    return { message: "Gemini couldn't answer for this letter. Try again.", retryable: true };
  }
  if (http === undefined && /offline|network|failed to fetch/.test(haystack)) {
    return { message: "You're offline. Cloud mode needs internet.", retryable: true };
  }
  if (name === "NotSupportedError" || /notsupported/.test(haystack)) {
    return { message: "The private model can't handle this text.", retryable: false };
  }
  if (/on_device_unavailable|on_device_route_leak/.test(haystack)) {
    return { message: "The private model isn't ready on this device.", retryable: false };
  }
  return { message: "Something went wrong.", retryable: true };
}

/**
 * OCR runs on the device, so "Cloud mode needs internet" would be wrong here (D4.2).
 * The reader's files come from the server on the very first visit; after that the service worker has them.
 */
export function toOcrError(online: boolean): { message: string; retryable: boolean } {
  return online
    ? { message: "We couldn't read this image. Try a flatter, brighter photo, or paste the text.", retryable: true }
    : {
        message: "The letter reader needs internet the first time it starts. Connect once, then it also works offline.",
        retryable: true,
      };
}
