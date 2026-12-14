import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import type { Extraction, SampleOracle } from "@/types";
import { scoreRow, toMarkdown } from "./score";
import { validate } from "./validate";

// All letter text is fictional.
const OCR = "Datum: 20.11.2026\nBitte zahlen Sie 55,08 Euro bis zum 15.12.2026.";
const now = new Date(2026, 10, 27);
const sample: SampleOracle = {
  file: "x.png",
  label: "Sample",
  expectedLetterType: "broadcast_fee",
  expectedDeadline: "2026-12-15",
  expectedAmount: 55.08,
};

function extraction(over: Partial<Extraction> = {}): Extraction {
  return {
    letterType: "broadcast_fee",
    senderName: "",
    summaryEn: "",
    deadlines: [{ dateIso: "2026-12-15", what: "Pay", sourceQuote: "bis zum 15.12.2026" }],
    amounts: [{ value: 55.08, currency: "EUR", sourceQuote: "55,08 Euro" }],
    actions: [],
    urgency: "high",
    piiSpans: [],
    ...over,
  };
}

describe("scoreRow", () => {
  it("counts a found and verified answer", () => {
    expect(scoreRow(sample, validate(extraction(), OCR, now, undefined, DE))).toEqual({
      typeOk: true,
      deadlineOk: true,
      deadlineVerified: true,
      amountOk: true,
      amountVerified: true,
    });
  });

  it("separates 'found' from 'verified': the right date with a quote not in the letter", () => {
    const v = validate(extraction({ deadlines: [{ dateIso: "2026-12-15", what: "Pay", sourceQuote: "steht nicht im Brief" }] }), OCR, now, undefined, DE);
    const s = scoreRow(sample, v);
    expect(s.deadlineOk).toBe(true);
    expect(s.deadlineVerified).toBe(false);
  });

  it("a wrong type or missing amount fails; no expected amount passes", () => {
    const v = validate(extraction({ letterType: "tax", amounts: [] }), OCR, now, undefined, DE);
    expect(scoreRow(sample, v)).toMatchObject({ typeOk: false, amountOk: false, amountVerified: false });
    expect(scoreRow({ ...sample, expectedAmount: null }, v)).toMatchObject({ amountOk: true, amountVerified: true });
  });
});

describe("toMarkdown", () => {
  it("prints one row per run, errors, totals and the median time", () => {
    const score = scoreRow(sample, validate(extraction(), OCR, now, undefined, DE));
    const md = toMarkdown("B", [
      { label: "One", score, source: "in_cloud", ms: 900 },
      { label: "Two", score: null },
      { label: "Three", score, source: "in_cloud", ms: 1500 },
    ]);
    expect(md).toContain("| One | ✅ | ✅ | ✅ | ✅ | ✅ | in_cloud | 900 |");
    expect(md).toContain("| Two | error |");
    expect(md).toContain("| **Total** | 2/3 | 2/3 | 2/3 | 2/3 | 2/3 | | median 1500 |");
  });
});
