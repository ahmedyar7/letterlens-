import { COUNTRIES, type Country } from "@/types";
import { EXPLAIN_LANGUAGES, isExplainLang, type ExplainLang } from "./languages";
import {
  DEFAULT_LETTER_TYPE_HINTS,
  EXPLAIN_PROMPT,
  EXTRACT_PROMPT_TEMPLATE,
  HINT_TYPES,
  type HintType,
  type LetterTypeHints,
} from "./prompts";

// Remote Config (D3.5, plan §4.7). Rules:
//  - It may change model NAMES and prompt TEXT. It never decides WHICH inference mode a call uses: AppConfig has no
//    such field, and every mode is a literal in models.ts. The letter is never part of a config template.
//  - It never blocks or breaks the app: getConfig() is synchronous and returns validated in-code defaults until
//    Remote Config has loaded; offline it uses the last activated values; every bad value falls back to its default.
//  - Pure at import time (no Firebase import), so it can be unit-tested. initConfig() imports firebase.ts dynamically
//    only to keep this module pure; firebase.ts is in the main chunk anyway (other modules import it statically). Only
//    firebase/remote-config ends up in its own chunk.

export const CONFIG_KEYS = [
  "extract_prompt",
  "explain_prompt",
  "explain_model",
  "extract_cloud_model",
  "letter_type_hints",
  "explain_languages",
  "enabled_countries",
] as const;
export type ConfigKey = (typeof CONFIG_KEYS)[number];

// gemini-3.5-flash-lite (same as extraction): gemini-3.7-flash returned persistent 500s for this project (1 Dec).
export const DEFAULT_EXPLAIN_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_EXTRACT_CLOUD_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_LANGUAGES: ExplainLang[] = EXPLAIN_LANGUAGES.map((l) => l.code);

/** Remote Config defaults, as Remote Config stores them (strings; JSON keys as JSON text). */
export const CONFIG_DEFAULTS: Record<ConfigKey, string> = {
  extract_prompt: EXTRACT_PROMPT_TEMPLATE,
  explain_prompt: EXPLAIN_PROMPT,
  explain_model: DEFAULT_EXPLAIN_MODEL,
  extract_cloud_model: DEFAULT_EXTRACT_CLOUD_MODEL,
  letter_type_hints: JSON.stringify(DEFAULT_LETTER_TYPE_HINTS),
  explain_languages: JSON.stringify(DEFAULT_LANGUAGES),
  enabled_countries: JSON.stringify(COUNTRIES),
};

/** What the rest of the app reads. Model names and prompt text only: there is no inference-mode field. */
export interface AppConfig {
  /** extraction system prompt template, with {{letter_type_hints}} */
  extractPrompt: string;
  explainPrompt: string;
  explainModel: string;
  extractCloudModel: string;
  letterTypeHints: LetterTypeHints;
  /** which Explain languages to offer, in order; always a non-empty subset of EXPLAIN_LANGUAGES */
  explainLanguages: ExplainLang[];
  /** plan.md step 6: countries offered in the picker; a subset of COUNTRIES that always includes "de" */
  enabledCountries: Country[];
}

// ---- validation (each key falls back to its own default) ----

const MODEL_RE = /^gemini-[a-z0-9][a-z0-9.-]*$/;
const RETIRED_MODEL_RE = /^gemini-(1|2)[.-]/; // Gemini 1.x / 2.x are shut down
const MODEL_MAX = 64;
const PROMPT_MAX = 8_000;
const HINT_WORD_RE = /^[^\n{}]{1,40}$/;
const HINT_WORDS_MAX = 10;

function modelName(value: string | undefined, fallback: string): string {
  const v = value?.trim() ?? "";
  return v.length <= MODEL_MAX && MODEL_RE.test(v) && !RETIRED_MODEL_RE.test(v) ? v : fallback;
}

function prompt(value: string | undefined, fallback: string): string {
  return value !== undefined && value.trim() !== "" && value.length <= PROMPT_MAX ? value : fallback;
}

function parseJson(value: string | undefined): unknown {
  if (value === undefined) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/** Object of known letter types → arrays of short keywords. Unknown types are ignored; any malformed entry → default. */
function letterTypeHints(value: string | undefined): LetterTypeHints {
  const data = parseJson(value);
  if (typeof data !== "object" || data === null || Array.isArray(data)) return DEFAULT_LETTER_TYPE_HINTS;
  const out: LetterTypeHints = {};
  for (const type of HINT_TYPES) {
    const words: unknown = (data as Record<string, unknown>)[type];
    if (words === undefined) continue;
    if (
      !Array.isArray(words) ||
      words.length > HINT_WORDS_MAX ||
      !words.every((w): w is string => typeof w === "string" && HINT_WORD_RE.test(w.trim()))
    ) {
      return DEFAULT_LETTER_TYPE_HINTS;
    }
    out[type as HintType] = words.map((w) => w.trim());
  }
  // Types missing from the value keep the built-in words: an older published list must not leave a newer type
  // without keywords (false "Please verify" in checkLetterType, no hints in the prompt).
  return { ...DEFAULT_LETTER_TYPE_HINTS, ...out };
}

/** JSON array of language codes, filtered to the allow-list in languages.ts, deduped; empty → default. */
function explainLanguages(value: string | undefined): ExplainLang[] {
  const data = parseJson(value);
  if (!Array.isArray(data)) return DEFAULT_LANGUAGES;
  const codes = [...new Set(data.filter(isExplainLang))];
  return codes.length ? codes : DEFAULT_LANGUAGES;
}

/**
 * JSON array of country codes, filtered to COUNTRIES, deduped. Germany is always on: it is the fallback for a country
 * that is switched off (e.g. after a redaction problem), so the app can never end up with no country.
 */
function enabledCountries(value: string | undefined): Country[] {
  const data = parseJson(value);
  if (!Array.isArray(data)) return [...COUNTRIES];
  const on = new Set<unknown>(["de", ...data]);
  return COUNTRIES.filter((c) => on.has(c));
}

/** Turns raw Remote Config strings into a safe AppConfig. Missing or invalid keys use their defaults. */
export function validateConfig(raw: Partial<Record<ConfigKey, string>>): AppConfig {
  return {
    extractPrompt: prompt(raw.extract_prompt, EXTRACT_PROMPT_TEMPLATE),
    explainPrompt: prompt(raw.explain_prompt, EXPLAIN_PROMPT),
    explainModel: modelName(raw.explain_model, DEFAULT_EXPLAIN_MODEL),
    extractCloudModel: modelName(raw.extract_cloud_model, DEFAULT_EXTRACT_CLOUD_MODEL),
    letterTypeHints: letterTypeHints(raw.letter_type_hints),
    explainLanguages: explainLanguages(raw.explain_languages),
    enabledCountries: enabledCountries(raw.enabled_countries),
  };
}

// ---- runtime ----

let current: AppConfig = validateConfig({});

/** Synchronous; the validated defaults until Remote Config has loaded. Read it at CALL time, not at import. */
export const getConfig = (): AppConfig => current;

let started = false;

/**
 * Fire-and-forget, once per page load (StrictMode-safe). Never awaited by rendering.
 * 1. ensureInitialized(): last activated values from IndexedDB (works offline).
 * 2. fetchAndActivate(): new values, 3 s timeout; skipped while offline.
 */
export function initConfig(): void {
  if (started) return;
  started = true;
  void (async () => {
    try {
      const [{ app }, rc] = await Promise.all([import("./firebase"), import("firebase/remote-config")]);
      if (!(await rc.isSupported())) return;
      const remoteConfig = rc.getRemoteConfig(app);
      remoteConfig.settings.fetchTimeoutMillis = 3_000;
      remoteConfig.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 60_000 : 3_600_000;
      remoteConfig.defaultConfig = { ...CONFIG_DEFAULTS };
      const snapshot = () => {
        current = validateConfig(Object.fromEntries(CONFIG_KEYS.map((k) => [k, rc.getString(remoteConfig, k)])));
      };

      await rc.ensureInitialized(remoteConfig);
      snapshot();
      if (navigator.onLine === false) return;
      await rc.fetchAndActivate(remoteConfig);
      snapshot();
    } catch {
      // Offline, blocked or not set up: keep the current (default or last activated) values. Never log values.
      console.debug("LetterLens: Remote Config not loaded; using built-in defaults.");
    }
  })();
}

// ---- template for `firebase deploy --only remoteconfig` (kept in sync by config.test.ts) ----

const JSON_KEYS: ReadonlySet<ConfigKey> = new Set(["letter_type_hints", "explain_languages", "enabled_countries"]);

const DESCRIPTIONS: Record<ConfigKey, string> = {
  extract_prompt: "Extraction system prompt (Routes A + B). Keep {{letter_type_hints}}; {{letter_language}} and {{letter_country}} name the letter's language and country (default German, Germany). The letter is added by the app.",
  explain_prompt: "Explain more system prompt (Route C). {{letter_language}} and {{letter_country}} name the letter's language and country (default German, Germany). The redacted letter is added by the app.",
  explain_model: "Cloud model for Explain more. gemini-* only; 1.x/2.x are rejected.",
  extract_cloud_model: "Cloud model for Route B extraction. gemini-* only; 1.x/2.x are rejected.",
  letter_type_hints: "German keywords per letter type, filled into {{letter_type_hints}}.",
  explain_languages: 'Explain more languages to offer, in order. Allowed: "ur", "ar", "tr", "en".',
  enabled_countries: 'Countries offered under "Letter from". Allowed: "de", "at", "fr", "es", "it", "nl". "de" is always on; a country left out falls back to Germany.',
};

export function buildRemoteConfigTemplate() {
  return {
    parameters: Object.fromEntries(
      CONFIG_KEYS.map((k) => [
        k,
        { defaultValue: { value: CONFIG_DEFAULTS[k] }, valueType: JSON_KEYS.has(k) ? "JSON" : "STRING", description: DESCRIPTIONS[k] },
      ]),
    ),
  };
}
