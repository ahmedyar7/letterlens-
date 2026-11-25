export type LetterType =
  | "broadcast_fee"
  | "residence_permit"
  | "health_insurance"
  | "tax"
  | "rent"
  | "utility"
  | "other";

export interface Extraction {
  letterType: LetterType;
  senderName: string;
  summaryEn: string;
  deadlines: { dateIso: string; what: string; sourceQuote: string }[];
  amounts: { value: number; currency: string; sourceQuote: string }[];
  actions: string[];
  urgency: "low" | "medium" | "high";
  piiSpans: { text: string; kind: "name" | "address" | "id_number" | "iban" | "other" }[];
}

/** "on_device" | "in_cloud" — matches firebase/ai InferenceSource values */
export type Source = "on_device" | "in_cloud";

export interface ExtractionResult {
  data: Extraction;
  source: Source | undefined;
  ms: number;
}

/** One entry of public/samples/samples.json — the expected answer for each sample letter */
export interface SampleOracle {
  file: string;
  label: string;
  expectedLetterType: LetterType;
  expectedDeadline: string | null; // YYYY-MM-DD
  expectedAmount: number | null;
}
