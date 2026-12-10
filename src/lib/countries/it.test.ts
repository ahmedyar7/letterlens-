import { describe, expect, it } from "vitest";
import { findGermanDates, findLetterDate, findRelativePeriods, addPeriod, publicHolidays } from "../dates";
import { looksLikeOrganisation } from "../orgs";
import { redact } from "../redact";
import { renderExtractPrompt, EXTRACT_PROMPT_TEMPLATE } from "../prompts";
import { amountSpellings, checkLetterType, redFlags, validate } from "../validate";
import { IT } from "./it";
import { hintsFor, packFor } from ".";

// Italy. A fictional SAMPLE letter, no real person, office address or number.
const LETTER = `Comune di Esempiopoli
Piazza del Municipio 1
00184 Roma

Sig.ra Ayesha Khan
Via dei Mille 12/A
00185 Roma

Roma, 3 dicembre 2026

N. pratica: 2026/004512
Codice fiscale: KHNYSH99A41Z222X

Oggetto: Richiesta di documenti

Gentile Sig.ra Khan,

La invitiamo a presentare il certificato di residenza entro il 15 gennaio 2027.
Importo dei diritti di segreteria: 1.234,56 €.

Può presentare osservazioni entro 10 giorni dalla data della presente.
Tel. 06 1234 5678
IBAN IT60 X054 2811 1010 0000 0123 456

Cordiali saluti
Ufficio Anagrafe`;

describe("Italy pack", () => {
  it("is registered, uses Italian OCR data and asks Nano for Italian", () => {
    expect(packFor("it")).toBe(IT);
    expect(IT.ocrLang).toBe("ita");
    expect(IT.nanoInputLang).toBe("it");
    expect(hintsFor(IT)).toBe(IT.letterTypeHints);
  });

  it("reads Italian dates in every format", () => {
    expect(findGermanDates("entro il 15/01/2027", IT)).toEqual(["2027-01-15"]);
    expect(findGermanDates("entro il 15.01.2027", IT)).toEqual(["2027-01-15"]);
    expect(findGermanDates("entro il 15 gennaio 2027", IT)).toEqual(["2027-01-15"]);
    expect(findGermanDates("dal 1° febbraio 2027", IT)).toEqual(["2027-02-01"]);
    expect(findGermanDates("il 3 dic. 2026 e il 7 settembre 2027", IT)).toEqual(["2026-12-03", "2027-09-07"]);
    expect(findGermanDates("il 31/02/2027", IT)).toEqual([]); // not a real date
    expect(findLetterDate(LETTER, IT)).toBe("2026-12-03");
    expect(findLetterDate("Milano, lì 3 dicembre 2026", IT)).toBe("2026-12-03");
  });

  it("finds relative deadlines; ricevimento/notifica count from receipt", () => {
    const [p] = findRelativePeriods(LETTER, IT);
    expect(p).toMatchObject({ amount: 10, unit: "day", from: "letter" });
    expect(addPeriod("2026-12-03", p, IT)).toBe("2026-12-13");
    expect(findRelativePeriods("entro 30 giorni dalla data di ricevimento della presente", IT)[0]).toMatchObject({ amount: 30, from: "received" });
    expect(findRelativePeriods("entro il termine di sessanta giorni dalla notifica", IT)[0]).toMatchObject({ amount: 60, from: "received" });
    // working days: Mon–Fri ("lavorativi"), Mon–Sat ("feriali"); 8 December (Immacolata) doesn't count
    const [lav] = findRelativePeriods("entro 5 giorni lavorativi dalla data della presente", IT);
    expect(lav).toMatchObject({ amount: 5, unit: "workday", from: "letter" });
    expect(addPeriod("2026-12-03", lav, IT)).toBe("2026-12-11");
    expect(findRelativePeriods("entro 5 giorni feriali dalla notifica", IT)[0]?.unit).toBe("workday_sat");
  });

  it("knows Italy's holidays, including Liberazione and Easter Monday", () => {
    const h = publicHolidays(2027, IT);
    for (const d of ["2027-04-25", "2027-06-02", "2027-03-29", "2027-12-26"]) expect(h.has(d), d).toBe(true);
    expect(h.has("2027-03-26")).toBe(false); // Good Friday isn't a holiday in Italy
  });

  it("redacts the recipient, codice fiscale, file number and phone; keeps the office and the deadline", () => {
    const { redacted } = redact(LETTER, { pack: IT });
    for (const leak of ["Ayesha", "Khan", "Via dei Mille", "00185", "KHNYSH99A41Z222X", "004512", "1234 5678"]) {
      expect(redacted, leak).not.toContain(leak);
    }
    expect(redacted).toContain("Comune di Esempiopoli");
    expect(redacted).toContain("15 gennaio 2027");
  });

  it("redacts a street address inside a sentence", () => {
    const { redacted } = redact("La raccomandata è stata inviata in Via dei Mille 12/A, 00185 Roma.", { pack: IT });
    expect(redacted).not.toContain("Mille");
  });

  it("recognises Italian organisations and amounts with a dot as thousands separator", () => {
    expect(looksLikeOrganisation("Agenzia delle Entrate", IT)).toBe(true);
    expect(looksLikeOrganisation("Esempio Immobiliare S.r.l.", IT)).toBe(true);
    expect(looksLikeOrganisation("Ayesha Khan", IT)).toBe(false);
    expect(amountSpellings(1234.56)).toContain("1.234,56");
  });

  it("checks letter types with Italian keywords, and flags scam wording", () => {
    expect(checkLetterType("residence_permit", "Il Suo permesso di soggiorno è pronto in Questura.", IT.letterTypeHints)).toBeNull();
    expect(checkLetterType("rent", "Agenzia delle Entrate: IRPEF da versare con F24.", IT.letterTypeHints)?.suggested).toBe("tax");
    expect(redFlags("Paghi con una ricarica Postepay entro 24 ore o mandato di arresto.", IT).map((f) => f.kind)).toEqual(
      expect.arrayContaining(["unusual_payment", "pressure"]),
    );
    expect(redFlags(LETTER, IT)).toEqual([]); // an Italian IBAN is not a red flag
    const v = validate(
      { letterType: "other", senderName: "", summaryEn: "", deadlines: [], amounts: [], actions: [], urgency: "low", piiSpans: [] },
      LETTER, new Date("2026-12-04"), IT.letterTypeHints, IT,
    );
    expect(v.country).toBe("it");
    expect(v.countrySuggestion).toBeNull();
  });

  it("names the letter's language and country in the extraction prompt", () => {
    expect(renderExtractPrompt(EXTRACT_PROMPT_TEMPLATE, IT.letterTypeHints, IT)).toContain(
      "official Italian letters for international students in Italy",
    );
  });
});
