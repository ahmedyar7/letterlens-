import { describe, expect, it } from "vitest";
import { findGermanDates, findLetterDate } from "../dates";
import { looksLikeOrganisation } from "../orgs";
import { redact } from "../redact";
import { checkLetterType, redFlags } from "../validate";
import { AT } from "./at";
import { DE } from "./de";
import { hintsFor, packFor } from ".";

// plan.md step 3: Austria. A fictional SAMPLE letter, no real person, office address or number.
const LETTER = `Österreichische Gesundheitskasse
Beispielplatz 1, 1100 Wien

Frau Mag.a Lena Probst
Beispielgasse 12/3/7
1020 Wien

Wien, am 3. Jänner 2027

Sozialversicherungsnummer: 1234 010190
Steuernummer 12 345/6789

Sehr geehrte Frau Mag.a Probst,

bitte senden Sie uns den Studiennachweis bis 31. Jänner 2027.
Rückfragen: +43 1 234 56 78
Bankverbindung: AT61 1904 3002 3457 3201

Mit freundlichen Grüßen
Ihre ÖGK`;

describe("Austria pack (plan.md step 3)", () => {
  it("is registered", () => {
    expect(packFor("at")).toBe(AT);
    expect(hintsFor(AT)).toBe(AT.letterTypeHints);
  });

  it("reads Jänner dates and the letter date", () => {
    expect(findGermanDates(LETTER, AT)).toContain("2027-01-31");
    expect(findLetterDate(LETTER, AT)).toBe("2027-01-03");
    expect(findGermanDates("bis 31. Jänner 2027", DE)).toEqual([]); // Germany unchanged
  });

  it("redacts Austrian personal details", () => {
    const { redacted } = redact(LETTER, { pack: AT });
    for (const pii of ["Probst", "Beispielgasse", "1020 Wien", "1234 010190", "12 345/6789", "234 56 78", "AT61"]) {
      expect(redacted, pii).not.toContain(pii);
    }
    expect(redacted).toContain("31. Jänner 2027"); // the deadline stays readable
  });

  it("redacts the street when OCR leaves an empty line above the postcode (as on the AT sample PNGs)", () => {
    const { redacted } = redact("Ayesha Khan Wien, am 2. Dezember 2026\nBeispielgasse 12/3/7\n\n1020 Wien\n\nText", { pack: AT });
    expect(redacted).not.toContain("Beispielgasse");
    expect(redacted).not.toContain("1020");
  });

  it("knows Austrian offices, letter types and the home IBAN", () => {
    expect(looksLikeOrganisation("ÖGK", AT)).toBe(true);
    expect(looksLikeOrganisation("Bezirkshauptmannschaft Musterbezirk", AT)).toBe(true);
    expect(checkLetterType("health_insurance", LETTER, AT.letterTypeHints)).toBeNull();
    expect(checkLetterType("broadcast_fee", "Ihr ORF-Beitrag ist fällig.", AT.letterTypeHints)).toBeNull();
    expect(redFlags(LETTER, AT)).toEqual([]);
    expect(redFlags(LETTER, DE)).toEqual([{ kind: "foreign_iban", word: "AT" }]);
  });
});
