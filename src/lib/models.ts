import { getGenerativeModel, InferenceMode } from "firebase/ai";
import { ai } from "./firebase";
import { extractionJsonSchema, extractionSchema } from "./schema";

export const EXTRACT_SYSTEM = `You read official German letters for international students in Germany.
Return ONLY JSON matching the schema.
- summaryEn: max 2 short sentences in plain English.
- deadlines and amounts: copy the exact German words from the letter into sourceQuote.
- dateIso: format YYYY-MM-DD. If the letter says "within N days", compute it from the letter date if one is printed; otherwise leave that deadline out.
- actions: short imperative sentences, e.g. "Register online", "Pay 55.08 EUR".
- piiSpans: the recipient's name, street address, and any account, reference, customer or ID numbers.
- Never invent data. Leave out anything that is not in the letter.
Letter type hints (German keywords): broadcast_fee = Rundfunkbeitrag, Beitragsservice; residence_permit = Ausländerbehörde, Aufenthaltstitel; health_insurance = Krankenkasse; tax = Finanzamt, Steuer; rent = Miete, Vermieter, Mieterhöhung; utility = Stadtwerke, Strom, Gas.`;

// Languages must match what you pass to LanguageModel.availability() in nano.ts.
export const deviceCreate = {
  expectedInputs: [{ type: "text" as const, languages: ["en", "de"] }],
  expectedOutputs: [{ type: "text" as const, languages: ["en"] }],
};

// ROUTE A — private extraction. Never falls back to the cloud.
export const extractOnDevice = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: {
    createOptions: {
      ...deviceCreate,
      initialPrompts: [{ role: "system", content: [{ type: "text", value: EXTRACT_SYSTEM }] }],
    },
    // Plain JSON Schema for Chrome (see schema.ts). The cloud route below uses the firebase Schema.
    promptOptions: { responseConstraint: extractionJsonSchema },
  },
});

// ROUTE B — cloud extraction. Only call with REDACTED text, after user consent (built on Day 2).
export const extractInCloud = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: {
    model: "gemini-3.5-flash-lite",
    systemInstruction: EXTRACT_SYSTEM,
    generationConfig: { responseMimeType: "application/json", responseSchema: extractionSchema },
  },
});

// Day 1 smoke test for the cloud path + App Check.
export const smokeCloud = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: { model: "gemini-3.5-flash-lite" },
});
