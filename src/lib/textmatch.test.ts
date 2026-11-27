import { describe, expect, it } from "vitest";
import { findQuote, normalizeWithMap } from "./textmatch";

const TEXT = `Sehr geehrte Frau Khan,

bitte überweisen Sie den  Betrag von 55,08 Euro
bis zum 15.12.2026 auf das unten genannte Konto.
Bei „Fragen“ – rufen Sie uns an.`;

describe("normalizeWithMap", () => {
  it("lowercases, collapses whitespace, plain quotes and dashes", () => {
    const { norm } = normalizeWithMap("  A B\n\n„C“ – D\t ");
    expect(norm).toBe('a b "c" - d');
  });

  it("maps every normalised char back to the original", () => {
    const original = "  Über\n  Straße";
    const { norm, map } = normalizeWithMap(original);
    expect(norm).toBe("über straße");
    expect(map).toHaveLength(norm.length);
    for (let i = 0; i < norm.length; i++) {
      if (norm[i] !== " ") expect(original[map[i]].toLowerCase()).toBe(norm[i]);
    }
  });

  it("composes decomposed umlauts (NFC)", () => {
    const { norm, map } = normalizeWithMap("über");
    expect(norm).toBe("über");
    expect(map).toEqual([0, 2, 3, 4]);
  });
});

describe("findQuote", () => {
  it("finds an exact quote and returns ORIGINAL indices", () => {
    const m = findQuote("bis zum 15.12.2026", TEXT);
    expect(m).not.toBeNull();
    expect(m!.exact).toBe(true);
    expect(TEXT.slice(m!.start, m!.end)).toBe("bis zum 15.12.2026");
  });

  it("matches a multi-line quote against different line breaks", () => {
    const m = findQuote("Betrag von 55,08 Euro bis zum\n15.12.2026", TEXT);
    expect(m).not.toBeNull();
    const span = TEXT.slice(m!.start, m!.end);
    for (const word of ["Betrag", "55,08", "Euro", "15.12.2026"]) expect(span).toContain(word);
  });

  it("matches typographic quotes and dashes", () => {
    const m = findQuote('Bei "Fragen" - rufen', TEXT);
    expect(m?.exact).toBe(true);
    expect(TEXT.slice(m!.start, m!.end)).toBe("Bei „Fragen“ – rufen");
  });

  it("tolerates 1–2 OCR typos", () => {
    const m = findQuote("bitte uberweisen Sie den Betrag von 55,O8 Euro", TEXT);
    expect(m).not.toBeNull();
    expect(m!.exact).toBe(false);
    expect(m!.distance).toBeLessThanOrEqual(2);
    expect(TEXT.slice(m!.start, m!.end)).toContain("überweisen");
  });

  it("rejects an invented sentence", () => {
    expect(findQuote("Ihr Antrag wurde leider abgelehnt", TEXT)).toBeNull();
  });

  it("rejects a short quote with a typo", () => {
    expect(findQuote("Kontx", TEXT)).toBeNull();
  });

  it("returns null for an empty quote", () => {
    expect(findQuote("  \n ", TEXT)).toBeNull();
  });

  it("is fast enough for a long letter", () => {
    const words = ["Beitrag", "Konto", "Frist", "Schreiben", "Zahlung", "Bescheid", "Antrag", "Datum"];
    let long = "";
    for (let i = 0; long.length < 6000; i++) long += `${words[i % words.length]}${i} `;
    const quote = `${"ein ganz anderer Satz, der nicht im Text steht ".repeat(5)}`.slice(0, 200);
    const t0 = performance.now();
    expect(findQuote(quote, long)).toBeNull();
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
