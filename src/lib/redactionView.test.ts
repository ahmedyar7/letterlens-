import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { redactForCloud } from "./pii";
import { redact } from "./redact";
import { alignRedaction, type RedactionSegment } from "./redactionView";
import { TEST_LETTER as LETTER, TEST_PROFILE } from "./testLetter";

// All data here is fictional (same recipient as the SAMPLE letters).
const join = (segments: RedactionSegment[]) => segments.map((s) => s.text).join("");
const removedText = (segments: RedactionSegment[]) =>
  segments
    .filter((s) => s.removed)
    .map((s) => s.text)
    .join(" | ");

describe("alignRedaction", () => {
  const { redacted } = redactForCloud(LETTER, {
    profile: TEST_PROFILE,
    piiSpans: [{ text: "Ayesha Khan", kind: "name" }], pack: DE
  });
  const segments = alignRedaction(LETTER, redacted);

  it("round-trips the fictional test letter", () => {
    expect(segments).not.toBeNull();
    expect(join(segments ?? [])).toBe(LETTER);
  });

  it("marks the name, the IBAN and the reference number as removed", () => {
    const removed = removedText(segments ?? []);
    expect(removed).toContain("Ayesha Khan");
    expect(removed).toContain("DE00 1234 5678 9012 3456 78");
    expect(removed).toContain("512 345 678");
  });

  it("never marks dates or amounts as removed", () => {
    const removed = removedText(segments ?? []);
    for (const kept of ["15.12.2026", "20.11.2026", "55,08"]) expect(removed).not.toContain(kept);
  });

  it("returns one kept segment when nothing was removed", () => {
    expect(alignRedaction("Sehr geehrte Damen und Herren,", "Sehr geehrte Damen und Herren,")).toEqual([
      { text: "Sehr geehrte Damen und Herren,", removed: false },
    ]);
  });

  it("returns null for texts that don't line up", () => {
    expect(alignRedaction("Hallo Ayesha", "Guten Tag [NAME_1]")).toBeNull();
    expect(alignRedaction("Hallo Ayesha", "Hallo Ayesha!")).toBeNull();
    expect(alignRedaction("Hallo", "Hallo [NAME_1]")).toBeNull(); // a placeholder must cover at least one character
  });

  it("round-trips adjacent placeholders", () => {
    const original = "Antrag: Ayesha Khan 123456789 bitte";
    const r = redact(original, { profile: TEST_PROFILE, pack: DE });
    expect(r.redacted).toBe("Antrag: [NAME_1] [ID_1] bitte");
    const s = alignRedaction(original, r.redacted);
    expect(s).not.toBeNull();
    expect(join(s ?? [])).toBe(original);
    expect(removedText(s ?? [])).toContain("123456789");
  });

  it("round-trips placeholders with nothing between them", () => {
    const s = alignRedaction("x Ayesha123456789 y", "x [NAME_1][ID_1] y");
    expect(s).toEqual([
      { text: "x ", removed: false },
      { text: "Ayesha123456789", removed: true },
      { text: " y", removed: false },
    ]);
  });
});

describe("alignRedaction — date of birth (Day 4)", () => {
  it("round-trips a letter with a date of birth and marks only the birth date as removed", () => {
    const original = "Frau Ayesha Khan, geb. 12.03.2001\nBitte kommen Sie am 09.12.2026 zur Ausländerbehörde.";
    const { redacted } = redact(original, { profile: TEST_PROFILE, pack: DE });
    expect(redacted).toContain("[DOB_1]");
    const segments = alignRedaction(original, redacted);
    expect(segments).not.toBeNull();
    expect(join(segments ?? [])).toBe(original);
    const removed = removedText(segments ?? []);
    expect(removed).toContain("12.03.2001");
    expect(removed).not.toContain("09.12.2026");
  });
});
