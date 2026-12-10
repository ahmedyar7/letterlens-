import { describe, expect, it } from "vitest";
import { addPeriod, findDates, findLetterDate, findRelativePeriods, publicHolidays } from "../dates";
import { looksLikeOrganisation } from "../orgs";
import { redact } from "../redact";
import { renderExtractPrompt, EXTRACT_PROMPT_TEMPLATE } from "../prompts";
import { checkLetterType, redFlags, validate } from "../validate";
import { NL } from "./nl";
import { hintsFor, packFor } from ".";

// The Netherlands. A fictional SAMPLE letter, no real person, office address or number.
const LETTER = `Gemeente Voorbeeldstad
Afdeling Belastingen
Postbus 1234
1000 AB Voorbeeldstad

Mevrouw E. van der Beispielname
Voorbeeldstraat 12-3
1012 AB Amsterdam
Amsterdam, 3 december 2026

Aanslag gemeentelijke belastingen 2027 – Ons kenmerk: 2026/004512
BSN: 1234.56.782

Geachte mevrouw Van der Beispielname,

het totaalbedrag van € 1.248,00 moet uiterlijk op 31 januari 2027 zijn betaald op IBAN NL91 ABNA 0417 1643 00.
Bent u het niet eens met deze aanslag? Dien dan binnen zes weken na dagtekening van deze brief bezwaar in.
Heeft u vragen? Bel ons op 020 123 4567.

Met vriendelijke groet,
Afdeling Belastingen`;

describe("Netherlands pack", () => {
  it("is registered and uses its own keywords", () => {
    expect(packFor("nl")).toBe(NL);
    expect(hintsFor(NL)).toBe(NL.letterTypeHints);
  });

  it("reads Dutch dates", () => {
    expect(findDates("vóór 15-01-2027", NL)).toEqual(["2027-01-15"]);
    expect(findDates("vóór 15/01/2027", NL)).toEqual(["2027-01-15"]);
    expect(findDates("uiterlijk 15 januari 2027", NL)).toEqual(["2027-01-15"]);
    expect(findDates("op 3 mrt. 2027", NL)).toEqual(["2027-03-03"]);
    expect(findDates("op 3 maart 2027", NL)).toEqual(["2027-03-03"]);
    expect(findDates("op 31-02-2027", NL)).toEqual([]); // not a real date
    expect(findLetterDate(LETTER, NL)).toBe("2026-12-03");
    expect(findLetterDate("Datum: 3 december 2026", NL)).toBe("2026-12-03");
  });

  it("finds relative deadlines and counts werkdagen", () => {
    const [p] = findRelativePeriods(LETTER, NL);
    expect(p).toMatchObject({ amount: 6, unit: "week", from: "letter" });
    expect(addPeriod("2026-12-03", p, NL)).toBe("2027-01-14");
    const [r] = findRelativePeriods("binnen 5 werkdagen na ontvangst van deze brief", NL);
    expect(r).toMatchObject({ amount: 5, unit: "workday", from: "received" });
    // Wed 23.12.2026: Christmas (25./26.12) and the weekend don't count
    expect(addPeriod("2026-12-23", r, NL)).toBe("2026-12-31");
    expect(publicHolidays(2027, NL).has("2027-04-27")).toBe(true); // Koningsdag
  });

  it("redacts the recipient, BSN, reference, phone and IBAN; keeps the office and the deadline", () => {
    const { redacted } = redact(LETTER, { pack: NL });
    for (const pii of ["Beispielname", "Voorbeeldstraat", "1012 AB", "004512", "1234.56.782", "123 4567", "ABNA"]) {
      expect(redacted, pii).not.toContain(pii);
    }
    expect(redacted).toContain("Gemeente Voorbeeldstad");
    expect(redacted).toContain("31 januari 2027");
    expect(redacted).toContain("1.248,00");
  });

  it("redacts a street address inside a sentence", () => {
    const { redacted } = redact("U bent verhuisd naar de Prinsengracht 263-1, 1016 GV Amsterdam.", { pack: NL });
    expect(redacted).not.toContain("Prinsengracht");
    expect(redacted).not.toContain("1016 GV");
  });

  it("knows Dutch organisations, letter types and red flags", () => {
    expect(looksLikeOrganisation("Gemeente Voorbeeldstad", NL)).toBe(true);
    expect(looksLikeOrganisation("Voorbeeld Vastgoed BV", NL)).toBe(true);
    expect(looksLikeOrganisation("Ayesha Khan", NL)).toBe(false);
    expect(checkLetterType("tax", LETTER, NL.letterTypeHints)).toBeNull();
    expect(redFlags(LETTER, NL)).toEqual([]); // a Dutch IBAN is not a red flag
    expect(redFlags("Betaal met Paysafecard binnen 24 uur", NL).map((f) => f.kind)).toEqual(["unusual_payment", "pressure"]);
  });

  it("validates with the Dutch rules and names the letter's language in the prompt", () => {
    const v = validate(
      {
        letterType: "tax",
        senderName: "Gemeente Voorbeeldstad",
        summaryEn: "Pay the municipal tax.",
        deadlines: [{ dateIso: "2027-01-31", what: "payment", sourceQuote: "uiterlijk op 31 januari 2027" }],
        amounts: [{ value: 1248, currency: "EUR", sourceQuote: "€ 1.248,00" }],
        actions: ["Pay 1,248.00 EUR"],
        urgency: "medium",
        piiSpans: [],
      },
      LETTER,
      new Date("2026-12-10T12:00:00"),
      NL.letterTypeHints,
      NL,
    );
    expect(v.deadlines[0].check.ok).toBe(true);
    expect(v.amounts[0].check.ok).toBe(true);
    expect(v.country).toBe("nl");
    expect(renderExtractPrompt(EXTRACT_PROMPT_TEMPLATE, NL.letterTypeHints, NL)).toContain(
      "official Dutch letters for international students in the Netherlands",
    );
  });
});
