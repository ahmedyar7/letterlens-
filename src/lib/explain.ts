import type { Source } from "@/types";
import { LANGUAGE_BY_CODE, type ExplainLang } from "./languages";
import { MAX_DEVICE_CHARS } from "./analysis";
import { DEVICE_TIMEOUT_MS, EXTRACT_TIMEOUT } from "./extract";
import { getExplainOnDevice, makeExplainModel } from "./models";
import { assertOnDeviceReady } from "./nano";
import { wrapLetter } from "./prompts";
import { DE } from "./countries/de";
import type { CountryPack } from "./countries/types";
import { PLACEHOLDER_LABELS, restore, type RedactionMap } from "./redact";

export { EXPLAIN_LANGUAGES, LANGUAGE_BY_CODE, type ExplainLang, type ExplainLanguage } from "./languages";

// Explain more (D3.3, Route C in plan §3). A NEW cloud call with the same rules as Route B:
// redactForCloud() → RedactionPreviewDialog → explicit approval for EVERY request → explainInCloud().
// The answer is restored locally. Explanations are never stored (Firestore, storage) and never logged.

export interface Explanation {
  explanation: string;
  replyDe: string;
}

export interface ExplainResult extends Explanation {
  source: Source | undefined;
  ms: number;
}

/** Thrown when the model's answer isn't the expected JSON. Deliberately carries NO model output (finding 17). */
export const EXPLAIN_BAD_JSON = "EXPLAIN_BAD_JSON";

/** The user message, built in code. The letter is only ever the REDACTED text; the system prompt comes from config. */
export function buildExplainPrompt(redactedText: string, lang: ExplainLang): string {
  const l = LANGUAGE_BY_CODE[lang];
  return `Language: ${l.name} (${l.code})\n${wrapLetter("Letter (redacted)", redactedText)}`;
}

/**
 * Both fields must be non-empty strings (only the explanation when `withReply` is false: the on-device answer).
 * Any problem → Error(EXPLAIN_BAD_JSON), never the raw text.
 */
export function parseExplanation(raw: string, withReply = true): Explanation {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(EXPLAIN_BAD_JSON);
  }
  if (typeof data !== "object" || data === null) throw new Error(EXPLAIN_BAD_JSON);
  const { explanation, replyDe } = data as Record<string, unknown>;
  if (typeof explanation !== "string" || !explanation.trim()) throw new Error(EXPLAIN_BAD_JSON);
  if (!withReply) return { explanation: explanation.trim(), replyDe: "" };
  if (typeof replyDe !== "string" || !replyDe.trim()) throw new Error(EXPLAIN_BAD_JSON);
  return { explanation: explanation.trim(), replyDe: replyDe.trim() };
}

/** ROUTE C. Only pass redactForCloud() output here, and only after the user approved the preview. */
export async function explainInCloud(redactedText: string, lang: ExplainLang, pack: CountryPack = DE): Promise<ExplainResult> {
  const t0 = performance.now();
  // Model name + system prompt from Remote Config (validated); the mode is fixed to ONLY_IN_CLOUD in models.ts.
  const result = await makeExplainModel(undefined, pack).generateContent(buildExplainPrompt(redactedText, lang));
  const parsed = parseExplanation(result.response.text());
  return { ...parsed, source: result.response.inferenceSource, ms: Math.round(performance.now() - t0) };
}

/**
 * P-07: English explanation with Gemini Nano. Gets the same REDACTED text as the cloud (cut like Route A), so no
 * preview is needed: nothing leaves the device. No reply draft (replyDe is ""). Never falls back to the cloud.
 * `pack`: the letter's country (plan.md step 4); the explanation is always English.
 */
export async function explainOnDevice(redactedText: string, signal?: AbortSignal, pack: CountryPack = DE): Promise<ExplainResult> {
  await assertOnDeviceReady(pack.nanoInputLang); // without it the SDK would send ONLY_ON_DEVICE requests to the cloud (nano.ts)
  const t0 = performance.now();
  // Abort on timeout or Cancel, so Nano stops instead of competing with the next run for the GPU.
  const controller = new AbortController();
  signal?.addEventListener("abort", () => controller.abort());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(EXTRACT_TIMEOUT));
    }, DEVICE_TIMEOUT_MS);
  });
  try {
    const prompt = buildExplainPrompt(redactedText.slice(0, MAX_DEVICE_CHARS), "en");
    const result = await Promise.race([getExplainOnDevice(undefined, pack).generateContent(prompt, { signal: controller.signal }), timeout]);
    if (result.response.inferenceSource !== "on_device") throw new Error("ON_DEVICE_ROUTE_LEAK");
    const parsed = parseExplanation(result.response.text(), false);
    return { ...parsed, source: "on_device", ms: Math.round(performance.now() - t0) };
  } finally {
    clearTimeout(timer);
  }
}

// A placeholder the model kept, altered ("[Name 1]", "[NAME-1]") or invented, still visible after restore().
const LEFTOVER_RE = new RegExp(String.raw`\[\s*(?:${PLACEHOLDER_LABELS.join("|")})[\s_-]*\d+\s*\]`, "i");

/** Puts the user's details back into BOTH fields, locally. Flags placeholders that couldn't be restored. */
export function restoreExplanation(x: Explanation, map: RedactionMap): Explanation & { leftoverPlaceholders: boolean } {
  const explanation = restore(x.explanation, map);
  const replyDe = restore(x.replyDe, map);
  return { explanation, replyDe, leftoverPlaceholders: LEFTOVER_RE.test(explanation) || LEFTOVER_RE.test(replyDe) };
}
