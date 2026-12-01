import { describe, expect, it } from "vitest";
import { findQuote, normalizeWithMap } from "./textmatch";
import { distance as levenshtein } from "fastest-levenshtein";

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

// LL-009: the fuzzy search skips windows that can't beat the best match so far. The result must be exactly what the
// plain sliding-window search returns (same position, same distance), only faster.
describe("findQuote — speed without changing results (LL-009)", () => {
  /** The pre-LL-009 algorithm, kept here as the reference. */
  function reference(quote: string, text: string) {
    const q = normalizeWithMap(quote).norm;
    const t = normalizeWithMap(text).norm;
    const L = q.length;
    if (!q) return null;
    const exactAt = t.indexOf(q);
    if (exactAt >= 0) return { at: exactAt, d: 0 };
    if (L < 8 || t.length < L) return null;
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i + L <= t.length; i++) {
      const d = levenshtein(q, t.slice(i, i + L));
      if (d < bestD) {
        bestD = d;
        best = i;
        if (d <= 1) break;
      }
    }
    return best < 0 || bestD > Math.floor(0.1 * L) ? null : { at: best, d: bestD };
  }

  it("returns the same match as the plain search on many noisy quotes", () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const words = ["Beitrag", "zahlen", "bis", "zum", "15.12.2026", "Euro", "55,08", "Konto", "Frist", "Schreiben", "Bescheid", "Antrag"];
    const letter = Array.from({ length: 400 }, () => words[Math.floor(rnd() * words.length)]).join(" ");
    const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789 .,";
    for (let n = 0; n < 150; n++) {
      const start = Math.floor(rnd() * (letter.length - 60));
      let quote = letter.slice(start, start + 12 + Math.floor(rnd() * 45));
      const edits = Math.floor(rnd() * 5);
      for (let e = 0; e < edits; e++) {
        const i = Math.floor(rnd() * quote.length);
        quote = quote.slice(0, i) + alphabet[Math.floor(rnd() * alphabet.length)] + quote.slice(i + 1);
      }
      const want = reference(quote, letter);
      const got = findQuote(quote, letter);
      const t = normalizeWithMap(letter);
      expect(got ? { at: t.map.indexOf(got.start), d: got.distance } : null, quote).toEqual(want);
    }
  });

  it("checks a long pasted text quickly (audit: 438 ms for 60 k characters)", () => {
    const word = "Bitte beachten Sie die folgenden Hinweise zur Zahlung des Beitrags. ";
    const text = word.repeat(Math.ceil(20_000 / word.length));
    const q = "Diese Zeile kommt im Brief überhaupt nicht vor und ist absichtlich ziemlich lang geschrieben worden, damit die Suche teuer wird.";
    findQuote(q, text); // warm-up
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) expect(findQuote(q, text)).toBeNull();
    expect((performance.now() - t0) / 5).toBeLessThan(40);
  });
});
