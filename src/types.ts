export type LetterType =
  | "broadcast_fee"
  | "residence_permit"
  | "health_insurance"
  | "tax"
  | "rent"
  | "utility"
  | "other";

export type Urgency = "low" | "medium" | "high";

export interface Deadline {
  dateIso: string;
  what: string;
  sourceQuote: string;
}

export interface Amount {
  value: number;
  currency: string;
  sourceQuote: string;
}

export interface Extraction {
  letterType: LetterType;
  senderName: string;
  summaryEn: string;
  deadlines: Deadline[];
  amounts: Amount[];
  actions: string[];
  urgency: Urgency;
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
  /** one line, shown in the "Try a sample" picker */
  description?: string;
  expectedLetterType: LetterType;
  expectedDeadline: string | null; // YYYY-MM-DD
  expectedAmount: number | null;
}
