import type { Source } from "@/types";
import { LANGUAGE_BY_CODE, type ExplainLang } from "./languages";
import { makeExplainModel } from "./models";
import { wrapLetter } from "./prompts";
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

/** Both fields must be non-empty strings. Any problem → Error(EXPLAIN_BAD_JSON), never the raw text. */
export function parseExplanation(raw: string): Explanation {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(EXPLAIN_BAD_JSON);
  }
  if (typeof data !== "object" || data === null) throw new Error(EXPLAIN_BAD_JSON);
  const { explanation, replyDe } = data as Record<string, unknown>;
  if (typeof explanation !== "string" || !explanation.trim() || typeof replyDe !== "string" || !replyDe.trim()) {
    throw new Error(EXPLAIN_BAD_JSON);
  }
  return { explanation: explanation.trim(), replyDe: replyDe.trim() };
}

/** ROUTE C. Only pass redactForCloud() output here, and only after the user approved the preview. */
export async function explainInCloud(redactedText: string, lang: ExplainLang): Promise<ExplainResult> {
  const t0 = performance.now();
  // Model name + system prompt from Remote Config (validated); the mode is fixed to ONLY_IN_CLOUD in models.ts.
  const result = await makeExplainModel().generateContent(buildExplainPrompt(redactedText, lang));
  const parsed = parseExplanation(result.response.text());
  return { ...parsed, source: result.response.inferenceSource, ms: Math.round(performance.now() - t0) };
}

// A placeholder the model kept, altered ("[Name 1]", "[NAME-1]") or invented, still visible after restore().
const LEFTOVER_RE = new RegExp(String.raw`\[\s*(?:${PLACEHOLDER_LABELS.join("|")})[\s_-]*\d+\s*\]`, "i");

/** Puts the user's details back into BOTH fields, locally. Flags placeholders that couldn't be restored. */
export function restoreExplanation(x: Explanation, map: RedactionMap): Explanation & { leftoverPlaceholders: boolean } {
  const explanation = restore(x.explanation, map);
  const replyDe = restore(x.replyDe, map);
  return { explanation, replyDe, leftoverPlaceholders: LEFTOVER_RE.test(explanation) || LEFTOVER_RE.test(replyDe) };
}
