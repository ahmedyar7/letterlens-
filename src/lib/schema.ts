import { Schema } from "firebase/ai";

// Two copies of the SAME schema, one per route. Why they differ:
//  - cloud     → inCloudParams.generationConfig.responseSchema takes a firebase `Schema`.
//  - on-device → onDeviceParams.promptOptions.responseConstraint is handed to Chrome's Prompt API,
//                which expects PLAIN JSON Schema. A firebase `Schema` serializes with a non-standard
//                "nullable": false on every node, so on-device uses extractionJsonSchema below.
// Keep both in sync with `Extraction` in src/types.ts.
// Keep them small: the on-device limit is 9,216 tokens (input + output).
export const extractionSchema = Schema.object({
  properties: {
    letterType: Schema.enumString({
      enum: ["broadcast_fee", "residence_permit", "health_insurance", "tax", "rent", "utility", "other"],
    }),
    senderName: Schema.string(),
    summaryEn: Schema.string(),
    deadlines: Schema.array({
      items: Schema.object({
        properties: {
          dateIso: Schema.string(),
          what: Schema.string(),
          sourceQuote: Schema.string(),
        },
      }),
    }),
    amounts: Schema.array({
      items: Schema.object({
        properties: {
          value: Schema.number(),
          currency: Schema.string(),
          sourceQuote: Schema.string(),
        },
      }),
    }),
    actions: Schema.array({ items: Schema.string() }),
    urgency: Schema.enumString({ enum: ["low", "medium", "high"] }),
    piiSpans: Schema.array({
      items: Schema.object({
        properties: {
          text: Schema.string(),
          kind: Schema.enumString({ enum: ["name", "address", "id_number", "iban", "other"] }),
        },
      }),
    }),
  },
});

// Plain JSON Schema for Chrome's responseConstraint: no "nullable", and every object lists ALL its properties in "required".
export const extractionJsonSchema = {
  type: "object",
  properties: {
    letterType: {
      type: "string",
      enum: ["broadcast_fee", "residence_permit", "health_insurance", "tax", "rent", "utility", "other"],
    },
    senderName: { type: "string" },
    summaryEn: { type: "string" },
    deadlines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          dateIso: { type: "string" },
          what: { type: "string" },
          sourceQuote: { type: "string" },
        },
        required: ["dateIso", "what", "sourceQuote"],
      },
    },
    amounts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          value: { type: "number" },
          currency: { type: "string" },
          sourceQuote: { type: "string" },
        },
        required: ["value", "currency", "sourceQuote"],
      },
    },
    actions: { type: "array", items: { type: "string" } },
    urgency: { type: "string", enum: ["low", "medium", "high"] },
    piiSpans: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          kind: { type: "string", enum: ["name", "address", "id_number", "iban", "other"] },
        },
        required: ["text", "kind"],
      },
    },
  },
  required: ["letterType", "senderName", "summaryEn", "deadlines", "amounts", "actions", "urgency", "piiSpans"],
} as const;

// Checklist (D3.4): { items: string[] }. Firebase Schema for the cloud side, plain JSON Schema for Chrome.
export const checklistSchema = Schema.object({
  properties: {
    items: Schema.array({ items: Schema.string() }),
  },
});

export const checklistJsonSchema = {
  type: "object",
  properties: {
    items: { type: "array", items: { type: "string" } },
  },
  required: ["items"],
} as const;
