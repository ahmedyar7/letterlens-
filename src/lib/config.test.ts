import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import {
  buildRemoteConfigTemplate,
  CONFIG_DEFAULTS,
  CONFIG_KEYS,
  DEFAULT_EXPLAIN_MODEL,
  DEFAULT_EXTRACT_CLOUD_MODEL,
  getConfig,
  validateConfig,
  type AppConfig,
} from "./config";
import { DEFAULT_LETTER_TYPE_HINTS, EXPLAIN_PROMPT, EXTRACT_PROMPT_TEMPLATE, renderExtractPrompt } from "./prompts";

// The extraction prompt as it was hard-coded until Day 3 (tuned on Day 1). The config defaults must render to it
// exactly, so moving the prompt into Remote Config doesn't change extraction behaviour.
const DAY1_EXTRACT_SYSTEM = `You read official German letters for international students in Germany.
Return ONLY JSON matching the schema.
- summaryEn: max 2 short sentences in plain English.
- deadlines and amounts: copy the exact German words from the letter into sourceQuote.
- dateIso: format YYYY-MM-DD. If the letter says "within N days", compute it from the letter date if one is printed; otherwise leave that deadline out.
- actions: short imperative sentences, e.g. "Register online", "Pay 55.08 EUR".
- piiSpans: the recipient's name, street address, and any account, reference, customer or ID numbers.
- Never invent data. Leave out anything that is not in the letter.
Letter type hints (German keywords): broadcast_fee = Rundfunkbeitrag, Beitragsservice; residence_permit = Ausländerbehörde, Aufenthalt, Einwanderung; health_insurance = Krankenkasse, Krankenversicherung; tax = Finanzamt, Steuer; rent = Miete, Vermieter, Mieterhöhung; utility = Stadtwerke, Strom, Gas; university = Universität, Hochschule, Studierendensekretariat, Semesterbeitrag, Rückmeldung, Exmatrikulation; bank = Girokonto, Kontoführung, Kontoauszug, Kreditkarte; debt_collection = Inkasso, Hauptforderung; fine = Bußgeld, Bussgeld, Verwarnungsgeld, Ordnungswidrigkeit, Anhörungsbogen; jobcenter = Jobcenter, Bürgergeld, Arbeitsagentur, Agentur für Arbeit.`;

// Compile-time check: adding a field to AppConfig breaks this until the list below is updated on purpose.
// There must never be a field that selects an inference mode.
const APP_CONFIG_FIELDS: Record<keyof AppConfig, true> = {
  extractPrompt: true,
  explainPrompt: true,
  explainModel: true,
  extractCloudModel: true,
  letterTypeHints: true,
  explainLanguages: true,
  enabledCountries: true,
};

describe("getConfig before Remote Config loads", () => {
  it("returns the in-code defaults", () => {
    expect(getConfig()).toEqual({
      extractPrompt: EXTRACT_PROMPT_TEMPLATE,
      explainPrompt: EXPLAIN_PROMPT,
      explainModel: "gemini-3.5-flash-lite",
      extractCloudModel: "gemini-3.5-flash-lite",
      letterTypeHints: DEFAULT_LETTER_TYPE_HINTS,
      explainLanguages: ["ur", "ar", "tr", "en"],
      enabledCountries: ["de", "at", "fr", "es", "it", "nl"],
    });
  });

  it("renders exactly the Day 1 extraction prompt", () => {
    const c = getConfig();
    expect(renderExtractPrompt(c.extractPrompt, c.letterTypeHints, DE)).toBe(DAY1_EXTRACT_SYSTEM);
  });

  it("has no field that could choose an inference mode", () => {
    const keys = Object.keys(getConfig()).sort();
    expect(keys).toEqual(Object.keys(APP_CONFIG_FIELDS).sort());
    // Split camelCase / snake_case keys into words: "explainModel" → explain, model (fine); "inferenceMode" → not.
    // ("cloud" is allowed: extract_cloud_model names the model Route B uses; it doesn't choose the route.)
    const ROUTING_WORDS = new Set(["mode", "inference", "device", "prefer", "only", "route"]);
    const words = (key: string) => key.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase().split("_");
    for (const k of [...keys, ...CONFIG_KEYS]) {
      expect(words(k).filter((w) => ROUTING_WORDS.has(w))).toEqual([]);
    }
  });

  it("doesn't define enable_image_on_device (no code behind it)", () => {
    expect(Object.keys(CONFIG_DEFAULTS)).not.toContain("enable_image_on_device");
  });
});

describe("validateConfig — model names", () => {
  it("accepts current Gemini models", () => {
    expect(validateConfig({ explain_model: "gemini-3.5-flash-lite" }).explainModel).toBe("gemini-3.5-flash-lite");
    expect(validateConfig({ extract_cloud_model: "gemini-3.7-flash" }).extractCloudModel).toBe("gemini-3.7-flash");
  });

  it.each(["gemini-2.5-flash", "gemini-1.5-pro", "gemini-2-flash", "gpt-4o", "", "  ", "Gemini-3.7-flash", "gemini-3.7-flash; DROP"])(
    "falls back to the default for %j",
    (bad) => {
      const c = validateConfig({ explain_model: bad, extract_cloud_model: bad });
      expect(c.explainModel).toBe(DEFAULT_EXPLAIN_MODEL);
      expect(c.extractCloudModel).toBe(DEFAULT_EXTRACT_CLOUD_MODEL);
    },
  );
});

describe("validateConfig — prompts", () => {
  it("accepts a normal prompt", () => {
    expect(validateConfig({ explain_prompt: "Explain simply." }).explainPrompt).toBe("Explain simply.");
  });

  it("falls back for an empty or a 9,000-character prompt", () => {
    expect(validateConfig({ explain_prompt: "" }).explainPrompt).toBe(EXPLAIN_PROMPT);
    expect(validateConfig({ extract_prompt: "   " }).extractPrompt).toBe(EXTRACT_PROMPT_TEMPLATE);
    expect(validateConfig({ extract_prompt: "x".repeat(9_000) }).extractPrompt).toBe(EXTRACT_PROMPT_TEMPLATE);
  });
});

describe("validateConfig — JSON keys", () => {
  it("falls back for malformed JSON", () => {
    const c = validateConfig({ letter_type_hints: "{not json", explain_languages: "[ur," });
    expect(c.letterTypeHints).toEqual(DEFAULT_LETTER_TYPE_HINTS);
    expect(c.explainLanguages).toEqual(["ur", "ar", "tr", "en"]);
  });

  it("falls back for the wrong shape", () => {
    expect(validateConfig({ letter_type_hints: "[1,2]" }).letterTypeHints).toEqual(DEFAULT_LETTER_TYPE_HINTS);
    expect(validateConfig({ letter_type_hints: '{"tax": "Finanzamt"}' }).letterTypeHints).toEqual(DEFAULT_LETTER_TYPE_HINTS);
    expect(validateConfig({ letter_type_hints: '{"tax": ["{{x}}"]}' }).letterTypeHints).toEqual(DEFAULT_LETTER_TYPE_HINTS);
    expect(validateConfig({ explain_languages: '"ur"' }).explainLanguages).toEqual(["ur", "ar", "tr", "en"]);
  });

  it("uses valid hints, ignores unknown letter types, and keeps the defaults for types the value leaves out", () => {
    const c = validateConfig({ letter_type_hints: '{"tax": [" Finanzamt ", "Bescheid"], "parking": ["Knöllchen"]}' });
    expect(c.letterTypeHints).toEqual({ ...DEFAULT_LETTER_TYPE_HINTS, tax: ["Finanzamt", "Bescheid"] });
    expect(c.letterTypeHints).not.toHaveProperty("parking");
    expect(renderExtractPrompt("{{letter_type_hints}}", c.letterTypeHints, DE)).toContain("tax = Finanzamt, Bescheid;");
  });

  // An older published list (before P-19) must not leave the new types without keywords.
  it("fills in letter types that an older Remote Config value doesn't have", () => {
    const old = { broadcast_fee: ["Rundfunkbeitrag"], residence_permit: ["Ausländerbehörde"], health_insurance: ["Krankenkasse"], tax: ["Finanzamt"], rent: ["Miete"], utility: ["Stadtwerke"] };
    const c = validateConfig({ letter_type_hints: JSON.stringify(old) });
    expect(c.letterTypeHints.university).toEqual(DEFAULT_LETTER_TYPE_HINTS.university);
    expect(c.letterTypeHints.health_insurance).toEqual(["Krankenkasse"]);
  });

  it("filters languages to the allow-list, deduped, in config order", () => {
    expect(validateConfig({ explain_languages: '["xx", "en", "ur", "en"]' }).explainLanguages).toEqual(["en", "ur"]);
    expect(validateConfig({ explain_languages: '["xx"]' }).explainLanguages).toEqual(["ur", "ar", "tr", "en"]);
  });

  it("plan.md step 6: enabled_countries is filtered to COUNTRIES and always keeps Germany", () => {
    expect(validateConfig({ enabled_countries: '["fr", "xx", "fr"]' }).enabledCountries).toEqual(["de", "fr"]);
    expect(validateConfig({ enabled_countries: "[]" }).enabledCountries).toEqual(["de"]);
    expect(validateConfig({ enabled_countries: "{bad" }).enabledCountries).toEqual(["de", "at", "fr", "es", "it", "nl"]);
  });
});

describe("remoteconfig.template.json", () => {
  it("mirrors CONFIG_DEFAULTS (regenerate with: npx vitest run -u src/lib/config.test.ts)", async () => {
    const template = buildRemoteConfigTemplate();
    expect(Object.keys(template.parameters)).toEqual([...CONFIG_KEYS]);
    await expect(`${JSON.stringify(template, null, 2)}\n`).toMatchFileSnapshot("../../remoteconfig.template.json");
  });
});
