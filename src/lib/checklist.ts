import type { Extraction } from "@/types";
import { LETTER_TYPE_LABEL } from "./labels";
import { packFor } from "./countries";
import { layer2Spans } from "./pii";
import { PLACEHOLDER_PATTERN, redact, restore, type PiiKind, type RedactionMap, type UserProfile } from "./redact";
import type { ValidatedExtraction } from "./validate";

// Checklist (D3.4): the "automatic hybrid" call. Its model uses PREFER_ON_DEVICE, so the SDK may send the input to
// the cloud WITHOUT asking. That is only acceptable because the input contains NO letter text (CLAUDE.md rule 3):
//  - built from an explicit ALLOW-LIST of extracted facts (letter type label, deadline dates + "what", amount
//    values + currency, actions), never by spreading objects;
//  - never: sourceQuote (real letter sentences), summaryEn, senderName (can be a private landlord), piiSpans,
//    the OCR text, urgency;
//  - "what" and actions are written by the model and can still contain an IBAN or reference number, so the whole
//    input then goes through redaction (profile + layer 1 + validated layer-2 spans) anyway.
// Pure module: no Firebase, no logging.

/** A string that came out of buildChecklistInput(). Only this type may reach the checklist model. */
export type ChecklistInput = string & { readonly __brand: "ChecklistInput" };

const MAX_DEADLINES = 10;
const MAX_AMOUNTS = 10;
const MAX_ACTIONS = 10;
const MAX_FIELD_CHARS = 200;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY_RE = /^[A-Z€$£]{1,4}$/;

/** One line, length-capped. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD_CHARS);

export interface ChecklistRequest {
  /** the only thing sent to the checklist model */
  input: ChecklistInput;
  /** placeholder → original; memory only, held in useChecklist's ref for one run (CLAUDE.md rule 5) */
  map: RedactionMap;
}

/** buildChecklistRequest() without the map: the exact string the model receives. */
export function buildChecklistInput(
  x: ValidatedExtraction,
  opts: ChecklistOptions,
): ChecklistInput {
  return buildChecklistRequest(x, opts).input;
}

export interface ChecklistOptions {
  profile: UserProfile;
  piiSpans: Extraction["piiSpans"];
  text: string;
  /** Route B: the values the consent-step redaction removed (spansFromMap). Restored output loses their context (LL-006). */
  knownSpans?: { text: string; kind: PiiKind }[];
}

/** Builds the checklist input from the allow-list (see top of file) and keeps the redaction map for restoring. */
export function buildChecklistRequest(x: ValidatedExtraction, opts: ChecklistOptions): ChecklistRequest {
  const lines: string[] = [`Letter type: ${LETTER_TYPE_LABEL[x.letterType] ?? LETTER_TYPE_LABEL.other}`];

  const deadlines = x.deadlines.slice(0, MAX_DEADLINES);
  if (deadlines.length) {
    lines.push("Deadlines:");
    for (const d of deadlines) {
      // dateIso is model output too: only a real YYYY-MM-DD string may pass.
      const date = ISO_DATE_RE.test(d.dateIso) ? d.dateIso : "unknown date";
      lines.push(`- ${date}: ${oneLine(d.what)}${d.check.ok ? "" : " (please verify)"}`);
    }
  }

  const amounts = x.amounts.filter((a) => Number.isFinite(a.value)).slice(0, MAX_AMOUNTS);
  if (amounts.length) {
    lines.push("Amounts:");
    for (const a of amounts) {
      const currency = CURRENCY_RE.test(a.currency) ? ` ${a.currency}` : "";
      lines.push(`- ${Number(a.value.toFixed(2))}${currency}`);
    }
  }

  const actions = x.actions.map(oneLine).filter(Boolean).slice(0, MAX_ACTIONS);
  if (actions.length) {
    lines.push("Actions:");
    for (const a of actions) lines.push(`- ${a}`);
  }

  // The OCR text is used ONLY to validate the layer-2 spans locally; it is never part of the result.
  const pack = packFor(x.country);
  const extraSpans = [...layer2Spans(opts.piiSpans, opts.text, { pack }).spans, ...(opts.knownSpans ?? [])].sort(
    (a, b) => b.text.length - a.text.length,
  );
  const { redacted, map } = redact(lines.join("\n"), { profile: opts.profile, extraSpans, pack });
  return { input: redacted as ChecklistInput, map };
}

const PLACEHOLDER_RE = new RegExp(PLACEHOLDER_PATTERN);

/**
 * Puts the real details back into the checklist items, on the device (Day 4 Part A, finding 8). Placeholders the
 * map doesn't know (e.g. the model changed one) stay as they are and are reported, so the card can say so.
 */
export function restoreChecklistItems(items: string[], map: RedactionMap): { items: string[]; leftoverPlaceholders: boolean } {
  const restored = items.map((item) => restore(item, map));
  return { items: restored, leftoverPlaceholders: restored.some((item) => PLACEHOLDER_RE.test(item)) };
}

/** Thrown when the model's answer isn't the expected JSON. Deliberately carries NO model output. */
export const CHECKLIST_BAD_JSON = "CHECKLIST_BAD_JSON";

const MAX_ITEMS = 8;
const MAX_ITEM_CHARS = 140;

/** JSON { items: string[] } → up to 8 trimmed items of ≤ 140 characters. */
export function parseChecklist(raw: string): string[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(CHECKLIST_BAD_JSON);
  }
  const items = typeof data === "object" && data !== null ? (data as Record<string, unknown>).items : undefined;
  if (!Array.isArray(items)) throw new Error(CHECKLIST_BAD_JSON);
  const out = items
    .filter((i): i is string => typeof i === "string")
    .map((i) => i.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((i) => (i.length > MAX_ITEM_CHARS ? `${i.slice(0, MAX_ITEM_CHARS - 1)}…` : i))
    .slice(0, MAX_ITEMS);
  if (!out.length) throw new Error(CHECKLIST_BAD_JSON);
  return out;
}
