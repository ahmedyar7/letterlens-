import type { GenerativeModel } from "firebase/ai";
import { LETTER_TYPES, URGENCIES, type Amount, type Deadline, type Extraction, type ExtractionResult } from "@/types";
import { getExtractInCloud, getExtractOnDevice } from "./models";
import { getConfig } from "./config";
import { hintsFor } from "./countries";
import { DE } from "./countries/de";
import type { CountryPack } from "./countries/types";
import { EXTRACT_BAD_JSON } from "./analysis";
import { assertOnDeviceReady } from "./nano";
import { wrapLetter } from "./prompts";

/** LL-005: a request that hangs ends with "took too long" instead of a spinner forever. */
export const CLOUD_TIMEOUT_MS = 45_000;
export const DEVICE_TIMEOUT_MS = 90_000;
export const EXTRACT_TIMEOUT = "EXTRACT_TIMEOUT"; // toUserError() maps /timeout/ to "Gemini took too long to answer."

const PII_KINDS: readonly Extraction["piiSpans"][number]["kind"][] = ["name", "address", "id_number", "iban", "other"];

const EXTRACTION_KEYS: readonly (keyof Extraction)[] = ["letterType", "senderName", "summaryEn", "deadlines", "amounts", "actions", "urgency", "piiSpans"];

const isObj =(v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
/** A missing list is empty; anything else that isn't a list means the answer is broken. */
function list(v: unknown): unknown[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new Error(EXTRACT_BAD_JSON);
  return v;
}

/**
 * LL-005: the model's JSON, checked for shape. Never trusts the schema constraint alone. Throws EXTRACT_BAD_JSON
 * (no model output attached) for anything that isn't an object; fills missing fields and drops malformed items, so
 * validate() and the UI always get a complete Extraction.
 */
export function parseExtraction(raw: string): Extraction {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    // Deliberately carries NO model output (it can quote the letter). The UI maps the code to a fixed message.
    throw new Error(EXTRACT_BAD_JSON);
  }
  if (!isObj(data)) throw new Error(EXTRACT_BAD_JSON);
  // An answer with none of the expected fields isn't an extraction (a real "nothing found" still has letterType etc.).
  if (!EXTRACTION_KEYS.some((k) => k in data)) throw new Error(EXTRACT_BAD_JSON);

  const deadlines: Deadline[] = list(data.deadlines)
    .filter(isObj)
    .filter((d) => typeof d.dateIso === "string")
    .map((d) => ({ dateIso: str(d.dateIso), what: str(d.what), sourceQuote: str(d.sourceQuote) }));
  const amounts: Amount[] = list(data.amounts)
    .filter(isObj)
    .filter((a) => typeof a.value === "number" && Number.isFinite(a.value))
    .map((a) => ({ value: a.value as number, currency: str(a.currency) || "EUR", sourceQuote: str(a.sourceQuote) }));
  const piiSpans: Extraction["piiSpans"] = list(data.piiSpans)
    .filter(isObj)
    .filter((p) => typeof p.text === "string" && p.text.trim())
    .map((p) => ({ text: p.text as string, kind: oneOf(p.kind, PII_KINDS, "other") }));

  return {
    letterType: oneOf(data.letterType, LETTER_TYPES, "other"),
    senderName: str(data.senderName),
    summaryEn: str(data.summaryEn),
    deadlines,
    amounts,
    actions: list(data.actions).filter((a): a is string => typeof a === "string"),
    urgency: oneOf(data.urgency, URGENCIES, "medium"),
    piiSpans,
  };
}

async function run(model: GenerativeModel, letterText: string, mustBeOnDevice: boolean, timeoutMs: number): Promise<ExtractionResult> {
  const t0 = performance.now();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The race guarantees the timeout even if the on-device path ignores the abort signal.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(EXTRACT_TIMEOUT));
    }, timeoutMs);
  });
  try {
    const result = await Promise.race([
      model.generateContent(wrapLetter("Letter", letterText), { signal: controller.signal }),
      timeout,
    ]);
    // Second line of defence. Should never fire, because assertOnDeviceReady() runs first.
    if (mustBeOnDevice && result.response.inferenceSource !== "on_device") {
      throw new Error("ON_DEVICE_ROUTE_LEAK");
    }
    return {
      data: parseExtraction(result.response.text()),
      source: result.response.inferenceSource, // "on_device" | "in_cloud"
      ms: Math.round(performance.now() - t0),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** The model config with the letter-type keywords of the letter's country (plan.md step 3). Read at call time. */
const cfgFor = (pack: CountryPack) => ({ ...getConfig(), letterTypeHints: hintsFor(pack) });

/** ROUTE A — the letter text never leaves the device. Throws ON_DEVICE_UNAVAILABLE before any request if Nano isn't ready. */
export async function extractOnDeviceRoute(ocrText: string, pack: CountryPack = DE): Promise<ExtractionResult> {
  await assertOnDeviceReady(pack.nanoInputLang); // without this, a missing Prompt API would send the text to the cloud
  return run(getExtractOnDevice(cfgFor(pack), pack), ocrText, true, DEVICE_TIMEOUT_MS); // model built from config at call time; mode fixed in models.ts
}

/** ROUTE B — only ever pass REDACTED text here, after the user approved the consent dialog. */
export const extractInCloudRoute = (redactedText: string, pack: CountryPack = DE) =>
  run(getExtractInCloud(cfgFor(pack), pack), redactedText, false, CLOUD_TIMEOUT_MS);
