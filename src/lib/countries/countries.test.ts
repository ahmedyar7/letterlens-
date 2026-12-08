import { describe, expect, it } from "vitest";
import { findGermanDates, findLetterDate, findRelativePeriods } from "../dates";
import { looksLikeOrganisation } from "../orgs";
import { DEFAULT_LETTER_TYPE_HINTS } from "../prompts";
import { redact } from "../redact";
import { redFlags } from "../validate";
import { DE } from "./de";
import type { CountryPack } from "./types";

// plan.md step 1: every country-specific rule comes from the pack. A fake pack with "no matches" proves the modules
// read it instead of a German constant (all letter text below is fictional).
const NEVER = /(?!)/;
const EMPTY: CountryPack = {
  ...DE,
  numericDateRe: /(?!)()()()/g,
  writtenDateRe: /(?!)()()()/giu,
  periodRe: /(?!)()()()()/giu,
  letterDateLineRe: NEVER,
  salutationRe: /(?!)()()()/gu,
  phoneRe: /(?!)/g,
  orgWordRe: NEVER,
  orgSuffixRe: NEVER,
  homeIban: "GB",
  unusualPaymentRe: NEVER,
  pressureRe: NEVER,
};

describe("country packs", () => {
  it("Germany is the default everywhere", () => {
    expect(DEFAULT_LETTER_TYPE_HINTS).toBe(DE.letterTypeHints);
    expect(findGermanDates("bis 15.01.2027")).toEqual(findGermanDates("bis 15.01.2027", DE));
  });

  it("the modules use the pack they are given", () => {
    const text = "Musterstadt, 01.12.2026\nSehr geehrte Frau Beispiel,\nzahlen Sie innerhalb von 14 Tagen nach Erhalt per Paysafecard auf DE89 3704 0044 0532 0130 00. Tel. 030 12345";
    expect(findGermanDates(text)).toEqual(["2026-12-01"]);
    expect(findGermanDates(text, EMPTY)).toEqual([]);
    expect(findLetterDate(text, EMPTY)).toBeNull();
    expect(findRelativePeriods(text, EMPTY)).toEqual([]);
    expect(looksLikeOrganisation("Finanzamt Musterstadt", EMPTY)).toBe(false);
    expect(redFlags(text).map((f) => f.kind)).toEqual(["unusual_payment"]);
    expect(redFlags(text, EMPTY)).toEqual([{ kind: "foreign_iban", word: "DE" }]);
    expect(redact(text).redacted).not.toContain("Beispiel");
    expect(redact(text, { pack: EMPTY }).redacted).toContain("030 12345");
  });
});
