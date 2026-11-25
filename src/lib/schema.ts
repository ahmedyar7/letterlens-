import { Schema } from "firebase/ai";

// One schema for both routes:
//  - on-device → onDeviceParams.promptOptions.responseConstraint
//  - cloud     → inCloudParams.generationConfig.responseSchema
// Keep it small: the on-device limit is 9,216 tokens (input + output).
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
