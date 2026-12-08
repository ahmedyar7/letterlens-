import { getGenerativeModel, InferenceMode, Schema, type GenerativeModel } from "firebase/ai";
import { DEFAULT_EXTRACT_CLOUD_MODEL, getConfig, type AppConfig } from "./config";
import { DE } from "./countries/de";
import { ai } from "./firebase";
import { CHECKLIST_PROMPT, renderExtractPrompt } from "./prompts";
import { checklistJsonSchema, checklistSchema, extractionJsonSchema, extractionSchema } from "./schema";

// Models are built at CALL time from the validated config (model names + prompt text; see config.ts), so a
// Remote Config change applies without a code change. The inference MODE of every model is a literal in this
// file and never comes from config. Prompt texts live in prompts.ts (defaults) and Remote Config.

// Languages must match what you pass to LanguageModel.availability() in nano.ts.
export const deviceCreate = {
  expectedInputs: [{ type: "text" as const, languages: ["en", DE.nanoInputLang] }],
  expectedOutputs: [{ type: "text" as const, languages: ["en"] }],
};

// Stable on-device instance, used ONLY by enablePrivateMode() → initializeDeviceModel() to download Gemini Nano.
// Same createOptions as extraction, no prompt; never used to generate content.
export const deviceDownloadModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: { createOptions: deviceCreate },
});

// One instance per (model, prompt) combination; config changes are rare, so this stays tiny.
const cache = new Map<string, GenerativeModel>();
function memo(key: string, create: () => GenerativeModel): GenerativeModel {
  let model = cache.get(key);
  if (!model) {
    model = create();
    cache.set(key, model);
  }
  return model;
}

/** ROUTE A — private extraction. ONLY_ON_DEVICE, never falls back. Call only after assertOnDeviceReady() (extract.ts). */
export function getExtractOnDevice(cfg: AppConfig = getConfig()): GenerativeModel {
  const system = renderExtractPrompt(cfg.extractPrompt, cfg.letterTypeHints);
  return memo(`extract-device\u0000${system}`, () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          ...deviceCreate,
          initialPrompts: [{ role: "system", content: [{ type: "text", value: system }] }],
        },
        // Plain JSON Schema for Chrome (see schema.ts). The cloud route uses the firebase Schema.
        promptOptions: { responseConstraint: extractionJsonSchema },
      },
    }),
  );
}

/** ROUTE B — cloud extraction. ONLY_IN_CLOUD. Only call with REDACTED text, after user consent. */
export function getExtractInCloud(cfg: AppConfig = getConfig()): GenerativeModel {
  const system = renderExtractPrompt(cfg.extractPrompt, cfg.letterTypeHints);
  return memo(`extract-cloud\u0000${cfg.extractCloudModel}\u0000${system}`, () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: cfg.extractCloudModel,
        systemInstruction: system,
        generationConfig: { responseMimeType: "application/json", responseSchema: extractionSchema },
      },
    }),
  );
}

export const explainSchema = Schema.object({
  properties: {
    explanation: Schema.string(),
    replyDe: Schema.string(),
  },
});

// ROUTE C — Explain more. ONLY_IN_CLOUD, never PREFER_*: Urdu/Arabic output isn't supported on-device, and the
// input is a whole letter. Only ever call it with redactForCloud() output, after the user approved the preview.
export function makeExplainModel(cfg: AppConfig = getConfig()): GenerativeModel {
  return memo(`explain\u0000${cfg.explainModel}\u0000${cfg.explainPrompt}`, () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: cfg.explainModel,
        systemInstruction: cfg.explainPrompt,
        generationConfig: { responseMimeType: "application/json", responseSchema: explainSchema },
      },
    }),
  );
}

// P-07 — Explain more in English on the device. ONLY_ON_DEVICE, never PREFER_*. Gets the REDACTED text only (same
// input as the cloud), so CLAUDE.md rule 1 is unchanged. Only the explanation: the German reply needs German output,
// which deviceCreate doesn't declare, so it stays a cloud step. Call only after assertOnDeviceReady() (explain.ts).
export function getExplainOnDevice(cfg: AppConfig = getConfig()): GenerativeModel {
  return memo(`explain-device\u0000${cfg.explainPrompt}`, () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          ...deviceCreate,
          initialPrompts: [{ role: "system", content: [{ type: "text", value: cfg.explainPrompt }] }],
        },
        promptOptions: {
          responseConstraint: { type: "object", properties: { explanation: { type: "string" } }, required: ["explanation"] },
        },
      },
    }),
  );
}

// CHECKLIST — automatic hybrid (D3.4).
// PREFER_ON_DEVICE is allowed only because the input comes from buildChecklistInput(), which contains no letter text.
// (The ChecklistInput type makes that a compile-time rule: see runChecklist in checklistRun.ts.)
// SDK behaviour: uses the cloud whenever Gemini Nano isn't "available" (also "downloadable"; no download is started),
// and does NOT fall back to the cloud if the on-device call throws.
export function getChecklistModel(cfg: AppConfig = getConfig()): GenerativeModel {
  return memo(`checklist\u0000${cfg.extractCloudModel}`, () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          ...deviceCreate,
          initialPrompts: [{ role: "system", content: [{ type: "text", value: CHECKLIST_PROMPT }] }],
        },
        promptOptions: { responseConstraint: checklistJsonSchema },
      },
      inCloudParams: {
        model: cfg.extractCloudModel,
        systemInstruction: CHECKLIST_PROMPT,
        generationConfig: { responseMimeType: "application/json", responseSchema: checklistSchema },
      },
    }),
  );
}

// Day 1 smoke test for the cloud path + App Check (Dev Lab only).
export const smokeCloud = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: { model: DEFAULT_EXTRACT_CLOUD_MODEL },
});
