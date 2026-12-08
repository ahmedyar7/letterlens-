import type { Extraction } from "@/types";
import { DE } from "./countries/de";
import type { CountryPack } from "./countries/types";
import { findGermanDates } from "./dates";
import { PLACEHOLDER_LABELS, redact, type PiiKind, type RedactResult, type UserProfile } from "./redact";
import { escapeRe } from "./text";
import { findQuote } from "./textmatch";
import { amountSpellings } from "./validate";

// Redaction layer 2 (plan §4.5; Day 3 Part A, finding 1). Pure module: no React, no Firebase, no logging.
//
// Gemini Nano returns piiSpans on Route A. They are suggestions from a small model and can be wrong, so every
// span is checked against the OCR text before it is used. Layer 1 (profile + patterns in redact.ts) always runs
// as well, so a dropped span never weakens redaction. Route B has no local model, so its piiSpans are [] and
// only layer 1 applies.
//
// redactForCloud() is THE entry point for every cloud-bound text from Day 3 on (Explain more, checklist).

export type ModelPiiKind = Extraction["piiSpans"][number]["kind"];

/** The model's span kinds (schema.ts) → the redactor's kinds (redact.ts). Unknown kinds fall back to "id". */
export const MODEL_KIND_TO_PII: Record<ModelPiiKind, PiiKind> = {
  name: "name",
  address: "address",
  iban: "iban",
  id_number: "id",
  other: "id",
};

export interface Layer2Span {
  text: string;
  kind: PiiKind;
}

export interface Layer2 {
  /** Validated spans: exact slices of the OCR text, longest first. */
  spans: Layer2Span[];
  dropped: {
    /** not found in the OCR text (exactly, or within the fuzzy tolerance) */
    notInText: number;
    /** contains a date or an amount: removing it would break the explanation */
    dateOrAmount: number;
    /** < 3 or > 80 characters, more than 2 lines, or not a string */
    badLength: number;
    /** just a placeholder word ("IBAN", "Name"): it would match inside "[IBAN_1]" and break restore() */
    reserved: number;
  };
}

const MIN_CHARS = 3;
const MAX_CHARS = 80;
const MAX_LINES = 2;

const WORD_CHAR = /[\p{L}\p{N}]/u;
const ISO_DATE_RE = /\d{4}-\d{2}-\d{2}/;
// German decimals ("55,08"), English decimals not part of a dotted date/number ("55.08"), "€", "EUR", "Euro".
const MONEY_RE = /\d,\d{2}(?!\d)|\d\.\d{2}(?![\d.])|€|(?<!\p{L})(?:EUR|Euro)(?!\p{L})/iu;
const RESERVED = new Set(PLACEHOLDER_LABELS.map((label) => label.toLowerCase()));


function isBadLength(s: string): boolean {
  return s.length < MIN_CHARS || s.length > MAX_CHARS || s.split(/\r\n|\r|\n/).length > MAX_LINES;
}

const isReserved = (s: string) => RESERVED.has(s.toLowerCase());

/** One regex per spelling of each extracted amount ("55,08", "55.08", …), not inside a longer number. */
function amountRegexes(amounts: number[] = []): RegExp[] {
  return amounts
    .filter((v) => Number.isFinite(v) && v > 0)
    .flatMap((v) => amountSpellings(v))
    // a space in a spelling ("1 234,56", plan.md step 4.3) also matches the no-break spaces French letters use
    .map((s) => new RegExp(String.raw`(?<![\d.,])${escapeRe(s).replaceAll(" ", "[ \\t\\u00A0\\u202F]")}(?!\d|[.,]\d)`));
}

function hasDateOrAmount(s: string, amountRes: RegExp[], pack: CountryPack): boolean {
  return findGermanDates(s, pack).length > 0 || ISO_DATE_RE.test(s) || MONEY_RE.test(s) || amountRes.some((re) => re.test(s));
}

/** A fuzzy match can start or end mid-word; widen it so redact()'s whole-word match still hits. */
function widenToWords(text: string, start: number, end: number): [number, number] {
  let s = start;
  let e = end;
  while (s > 0 && WORD_CHAR.test(text[s - 1]) && WORD_CHAR.test(text[s])) s--;
  while (e < text.length && WORD_CHAR.test(text[e - 1]) && WORD_CHAR.test(text[e])) e++;
  return [s, e];
}

/**
 * Validates the model's piiSpans against the OCR text. Rules, in order:
 *  a. trimmed length 3–80 and ≤ 2 lines (badLength); not just a placeholder word (reserved)
 *  b. located with findQuote(); the ORIGINAL slice is used, so OCR typos / line breaks in the real text are what
 *     gets redacted (notInText if not found)
 *  c. no date or amount inside (dateOrAmount)
 *  d. kind mapped via MODEL_KIND_TO_PII; deduped case-insensitively; longest first
 */
export function layer2Spans(
  piiSpans: Extraction["piiSpans"],
  text: string,
  opts: { amounts?: number[]; pack?: CountryPack } = {},
): Layer2 {
  const pack = opts.pack ?? DE;
  const dropped = { notInText: 0, dateOrAmount: 0, badLength: 0, reserved: 0 };
  const amountRes = amountRegexes(opts.amounts);
  const byKey = new Map<string, Layer2Span>();

  for (const span of piiSpans) {
    const raw = span && typeof span.text === "string" ? span.text.trim() : "";
    if (isBadLength(raw)) {
      dropped.badLength += 1;
      continue;
    }
    if (isReserved(raw)) {
      dropped.reserved += 1;
      continue;
    }

    const match = findQuote(raw, text);
    if (!match) {
      dropped.notInText += 1;
      continue;
    }
    const [start, end] = match.exact ? [match.start, match.end] : widenToWords(text, match.start, match.end);
    const slice = text.slice(start, end).trim();
    if (isBadLength(slice)) {
      dropped.badLength += 1;
      continue;
    }
    if (isReserved(slice)) {
      dropped.reserved += 1;
      continue;
    }
    if (hasDateOrAmount(raw, amountRes, pack) || hasDateOrAmount(slice, amountRes, pack)) {
      dropped.dateOrAmount += 1;
      continue;
    }

    const key = slice.replace(/\s+/g, " ").toLowerCase();
    if (!byKey.has(key)) {
      const kind = (MODEL_KIND_TO_PII as Partial<Record<string, PiiKind>>)[span.kind] ?? "id";
      byKey.set(key, { text: slice, kind });
    }
  }

  // Longest first, so "Ayesha Khan" becomes one placeholder before a lone "Khan" is handled.
  const spans = [...byKey.values()].sort((a, b) => b.text.length - a.text.length);
  return { spans, dropped };
}

export interface CloudRedaction extends RedactResult {
  layer2: Layer2;
}

/**
 * Redaction for EVERY text that may leave the device: layer 1 (profile + patterns) plus validated layer-2 spans.
 * The returned map must stay in memory for one request only (CLAUDE.md rule 5).
 */
export function redactForCloud(
  text: string,
  opts: { profile: UserProfile; piiSpans?: Extraction["piiSpans"]; amounts?: number[]; pack?: CountryPack },
): CloudRedaction {
  const layer2 = layer2Spans(opts.piiSpans ?? [], text, { amounts: opts.amounts, pack: opts.pack });
  return { ...redact(text, { profile: opts.profile, extraSpans: layer2.spans, pack: opts.pack }), layer2 };
}
