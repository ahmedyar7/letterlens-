/** The ONE list of letter types (LL-013). Schemas, parsing and the Firestore converter use it; a test checks firestore.rules. */
export const LETTER_TYPES = [
  "broadcast_fee",
  "residence_permit",
  "health_insurance",
  "tax",
  "rent",
  "utility",
  "university",
  "bank",
  "debt_collection",
  "fine",
  "jobcenter",
  "other",
] as const;
export type LetterType = (typeof LETTER_TYPES)[number];

export const URGENCIES = ["low", "medium", "high"] as const;
export type Urgency = (typeof URGENCIES)[number];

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
