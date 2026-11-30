import type { InferenceSource } from "firebase/ai";
import type { Extraction } from "@/types";
import type { NanoStatus } from "./nano";
import { restore, type PiiKind, type RedactionMap } from "./redact";
import type { ValidatedExtraction } from "./validate";

// Pure analysis logic (no React, no Firebase runtime). The hook in src/hooks/useLetterAnalysis.ts drives it.
// Architecture (plan §3): OCR → nanoStatus() → Route A (ONLY_ON_DEVICE) or consent → redact() → Route B → validate().

export type AnalysisInput =
  | { kind: "image"; image: Blob; name: string }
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

/** Friendly message from error codes / names / messages only. Never returns the error's own text (it may quote model output). */
export function toUserError(err: unknown): { message: string; retryable: boolean } {
  const e = (typeof err === "object" && err !== null ? err : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const customStatus = (e.customErrorData as Record<string, unknown> | undefined)?.status;
  const name = str(e.name);
  const haystack = [name, str(e.code), str(e.status), str(customStatus), err instanceof Error ? err.message : str(err)]
    .join(" ")
    .toLowerCase();
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;

  if (haystack.includes(EXTRACT_BAD_JSON.toLowerCase())) {
    return { message: "The answer came back in a format we couldn't read. Try again.", retryable: true };
  }
  if (/\b429\b|quota|resource[_-]exhausted|rate.?limit/.test(haystack)) {
    return { message: "The cloud model is busy. Try again in a minute.", retryable: true };
  }
  if (/app.?check|\b403\b|permission[_-]denied/.test(haystack)) {
    return { message: "Security check failed. Reload the page.", retryable: false };
  }
  if (offline || /offline|network|failed to fetch|fetch-error/.test(haystack)) {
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
