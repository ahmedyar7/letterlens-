import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { layer2Spans, redactForCloud, type ModelPiiKind } from "./pii";
import { restore } from "./redact";
import { TEST_LETTER as LETTER, TEST_PROFILE } from "./testLetter";

// All data here is fictional (same recipient as the SAMPLE letters).
const span = (text: string, kind: ModelPiiKind = "name") => ({ text, kind });
const noProfile = {};

describe("layer2Spans — validation against the OCR text", () => {
  it("drops a span that isn't in the text", () => {
    const l2 = layer2Spans([span("Maximilian Schulz")], LETTER, { pack: DE });
    expect(l2.spans).toEqual([]);
    expect(l2.dropped.notInText).toBe(1);
  });

  it("uses the ORIGINAL slice when the line break differs from the model's span", () => {
    const l2 = layer2Spans([span("Leopoldstraße 112, 80802 München", "address")], LETTER, { pack: DE });
    expect(l2.spans).toEqual([{ text: "Leopoldstraße 112\n80802 München", kind: "address" }]);

    const { redacted } = redactForCloud(LETTER, { profile: noProfile, piiSpans: [span("Leopoldstraße 112, 80802 München", "address")], pack: DE });
    expect(redacted).toContain("[ADDRESS_1]\n\nBeitragsnummer");
    expect(redacted).not.toContain("Leopoldstraße");
    expect(redacted).not.toContain("80802");
  });

  it("redacts the real text when OCR misread one character", () => {
    const text = "Antrag von Ayesha Khon, bitte prüfen.";
    const r = redactForCloud(text, { profile: noProfile, piiSpans: [span("Ayesha Khan")], pack: DE });
    expect(r.layer2.spans).toEqual([{ text: "Ayesha Khon", kind: "name" }]);
    expect(r.redacted).toBe("Antrag von [NAME_1], bitte prüfen.");
  });

  it("widens a fuzzy match that starts mid-word to the whole word", () => {
    const text = "Antrag von Ayesha Khon, bitte prüfen.";
    const r = redactForCloud(text, { profile: noProfile, piiSpans: [span("yesha Khan")], pack: DE });
    expect(r.layer2.spans[0]?.text).toBe("Ayesha Khon");
    expect(r.redacted).toBe("Antrag von [NAME_1], bitte prüfen.");
  });

  it("never redacts dates or amounts", () => {
    const text = "Bitte zahlen Sie 55,08 € bis zum 15.12.2026 (Fälligkeit 2026-12-15).";
    const spans = [span("15.12.2026", "other"), span("55,08 €", "other"), span("2026-12-15", "other")];
    const r = redactForCloud(text, { profile: noProfile, piiSpans: spans, pack: DE });
    expect(r.layer2.dropped.dateOrAmount).toBe(3);
    expect(r.layer2.spans).toEqual([]);
    expect(r.redacted).toBe(text);
  });

  it("drops a span containing one of the extracted amounts", () => {
    const text = "Die Miete 640 gilt ab Januar.";
    expect(layer2Spans([span("Miete 640", "other")], text, { amounts: [640], pack: DE }).dropped.dateOrAmount).toBe(1);
    expect(layer2Spans([span("Miete 640", "other")], text, { pack: DE }).spans).toHaveLength(1);
  });

  it("drops a span with a date, but layer 1 still removes the number inside it", () => {
    const text = "Bitte Kundennr. 123456789 vom 01.12.2026 angeben.";
    const r = redactForCloud(text, { profile: noProfile, piiSpans: [span("Kundennr. 123456789 vom 01.12.2026", "id_number")], pack: DE });
    expect(r.layer2.dropped.dateOrAmount).toBe(1);
    expect(r.redacted).toBe("Bitte Kundennr. [ID_1] vom 01.12.2026 angeben.");
  });

  it("maps the model's kinds to placeholder kinds", () => {
    const text = "Kontakt: Ayesha Khan, Kundenkonto XK77812, Wohnheim Zimmer B-12 Nord, Konto DE00 1234 5678 9012 3456 78.";
    const spans = [
      span("Ayesha Khan", "name"),
      span("XK77812", "id_number"),
      span("Zimmer B-12 Nord", "other"),
      span("DE00 1234 5678 9012 3456 78", "iban"),
    ];
    const kinds = new Map(layer2Spans(spans, text, { pack: DE }).spans.map((s) => [s.text, s.kind]));
    expect(kinds.get("Ayesha Khan")).toBe("name");
    expect(kinds.get("XK77812")).toBe("id");
    expect(kinds.get("Zimmer B-12 Nord")).toBe("id");
    expect(kinds.get("DE00 1234 5678 9012 3456 78")).toBe("iban");

    // XK77812 has only 5 digits, so layer 1 alone would miss it.
    expect(redactForCloud(text, { profile: noProfile, piiSpans: spans, pack: DE }).redacted).toBe(
      "Kontakt: [NAME_1], Kundenkonto [ID_2], Wohnheim [ID_1], Konto [IBAN_1].",
    );
  });

  it("drops spans that are too short, too long, over 2 lines or not a string", () => {
    const l2 = layer2Spans(
      [span("Kh"), span("x".repeat(200)), span("Ayesha\nKhan\nMünchen"), { text: undefined as unknown as string, kind: "name" }],
      LETTER, { pack: DE },
    );
    expect(l2.spans).toEqual([]);
    expect(l2.dropped.badLength).toBe(4);
  });

  it("drops lone placeholder words, which would break existing placeholders", () => {
    const text = "Name: Ayesha Khan\nIBAN DE00 1234 5678 9012 3456 78";
    const spans = [span("IBAN", "iban"), span("Name", "other")];
    const r = redactForCloud(text, { profile: TEST_PROFILE, piiSpans: spans, pack: DE });
    expect(r.layer2.dropped.reserved).toBe(2);
    expect(r.redacted).toBe("Name: [NAME_1]\nIBAN [IBAN_1]");
    expect(restore(r.redacted, r.map)).toBe(text);
  });

  it("applies duplicates once", () => {
    expect(layer2Spans([span("Ayesha Khan"), span("ayesha  KHAN")], LETTER, { pack: DE }).spans).toHaveLength(1);
  });

  it("redacts a model-found name even with an empty profile", () => {
    expect(redactForCloud("Antrag von Ayesha Khan.", { profile: noProfile, piiSpans: [span("Ayesha Khan")], pack: DE }).redacted).toBe(
      "Antrag von [NAME_1].",
    );
  });
});

describe("redactForCloud — full letter", () => {
  const spans = [
    span("Ayesha Khan"),
    span("Leopoldstraße 112", "address"),
    span("512 345 678", "id_number"),
    span("IBAN DE00 1234 5678 9012 3456 78", "iban"),
    span("15.12.2026", "other"),
    span("Beitragsservice", "other"),
  ];

  it("restore(redactForCloud(x)) === x", () => {
    const { redacted, map } = redactForCloud(LETTER, { profile: TEST_PROFILE, piiSpans: spans, amounts: [55.08], pack: DE });
    expect(restore(redacted, map)).toBe(LETTER);
  });

  it("keeps every date and amount and removes every personal detail", () => {
    const { redacted } = redactForCloud(LETTER, { profile: TEST_PROFILE, piiSpans: spans, amounts: [55.08], pack: DE });
    for (const kept of ["20.11.2026", "01.10.2026", "31.12.2026", "15.12.2026", "55,08 Euro"]) {
      expect(redacted).toContain(kept);
    }
    for (const secret of ["Ayesha", "Khan", "Leopoldstraße", "80802", "DE00", "512 345 678", "48812", "506100", "service@"]) {
      expect(redacted).not.toContain(secret);
    }
  });

  it("without piiSpans equals layer 1 alone", () => {
    const r = redactForCloud(LETTER, { profile: TEST_PROFILE, pack: DE });
    expect(r.layer2.spans).toEqual([]);
    expect(r.redacted).not.toContain("Khan");
  });
});
