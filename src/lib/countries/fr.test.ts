import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { findDates, findLetterDate, findRelativePeriods, addPeriod } from "../dates";
import { looksLikeOrganisation } from "../orgs";
import { redact } from "../redact";
import { redactForCloud } from "../pii";
import { renderExtractPrompt, EXTRACT_PROMPT_TEMPLATE, DEFAULT_LETTER_TYPE_HINTS } from "../prompts";
import { amountSpellings, checkLetterType, redFlags, validate } from "../validate";
import { FR } from "./fr";
import { hintsFor, packFor } from ".";

// plan.md step 4: France. A fictional SAMPLE letter, no real person, office address or number.
const LETTER = `Caisse Exemple d'Allocations Familiales
1 rue de l'Exemple
75015 Paris

Madame Ayesha Khan
12 bis avenue des Tilleuls
Appartement 34
69007 Lyon

Paris, le 3 décembre 2026

N° allocataire : 1234567 X
Numéro de sécurité sociale : 2 99 01 75 123 456 78
Numéro fiscal : 12 34 567 890 123

Objet : Demande de justificatifs

Madame Khan,

pour continuer à percevoir votre aide au logement, merci de nous envoyer votre attestation de loyer
avant le 1er février 2027. Montant de l'aide : 1 234,56 €.

Vous disposez d'un délai de 15 jours à compter de la date du présent courrier pour nous répondre.
Contact : 01 23 45 67 89
IBAN FR76 3000 6000 0112 3456 7890 189

Veuillez agréer, Madame, l'expression de nos salutations distinguées.
Votre CAF`;

describe("France pack (plan.md step 4)", () => {
  it("is registered, uses French OCR data and asks Nano for French", () => {
    expect(packFor("fr")).toBe(FR);
    expect(FR.ocrLang).toBe("fra");
    expect(FR.nanoInputLang).toBe("fr");
    expect(hintsFor(FR)).toBe(FR.letterTypeHints);
  });

  it("reads French dates in every format", () => {
    expect(findDates("avant le 15/01/2027", FR)).toEqual(["2027-01-15"]);
    expect(findDates("avant le 15.01.2027", FR)).toEqual(["2027-01-15"]);
    expect(findDates("avant le 15 janvier 2027", FR)).toEqual(["2027-01-15"]);
    expect(findDates("avant le 1er février 2027", FR)).toEqual(["2027-02-01"]);
    expect(findDates("le 3 déc. 2026 et le 7 aout 2027", FR)).toEqual(["2026-12-03", "2027-08-07"]);
    expect(findDates("le 31/02/2027", FR)).toEqual([]); // not a real date
    expect(findLetterDate(LETTER, FR)).toBe("2026-12-03");
  });

  it("finds a relative deadline counted from the letter date", () => {
    const [p] = findRelativePeriods(LETTER, FR);
    expect(p).toMatchObject({ amount: 15, unit: "day", from: "letter" });
    expect(addPeriod("2026-12-03", p, DE)).toBe("2026-12-18");
    expect(findRelativePeriods("dans un délai de deux mois à compter de la réception", FR)[0]).toMatchObject({
      amount: 2,
      unit: "month",
      from: "received",
    });
  });

  it("redacts French personal details and keeps the deadline and amount", () => {
    const { redacted } = redact(LETTER, { pack: FR });
    for (const leak of [
      "Khan",
      "Ayesha",
      "Tilleuls",
      "Appartement 34",
      "69007",
      "1234567",
      "2 99 01 75",
      "12 34 567 890 123",
      "01 23 45 67 89",
      "FR76",
    ])
      expect(redacted, leak).not.toContain(leak);
    expect(redacted).toContain("1er février 2027");
    expect(redacted).toContain("1 234,56 €");
    expect(redacted).toContain("Caisse Exemple d'Allocations Familiales"); // the sender stays
  });

  it("keeps the extracted amount readable in the cloud text", () => {
    const { redacted } = redactForCloud(LETTER, { profile: {}, pack: FR, amounts: [1234.56] });
    expect(redacted).toContain("1 234,56");
  });

  it("knows French organisations and letter types", () => {
    for (const org of ["CAF de Paris", "Préfecture du Rhône", "CPAM du Rhône", "Exemple SARL", "Direction générale des Finances publiques"])
      expect(looksLikeOrganisation(org, FR), org).toBe(true);
    expect(looksLikeOrganisation("Ayesha Khan", FR)).toBe(false);
    expect(checkLetterType("jobcenter", LETTER, FR.letterTypeHints)).toBeNull();
    expect(checkLetterType("tax", "avis d'imposition sur le revenu", FR.letterTypeHints)).toBeNull();
    expect(checkLetterType("residence_permit", "titre de séjour, préfecture", FR.letterTypeHints)).toBeNull();
  });

  it("a French IBAN is not a red flag in France, a German one is", () => {
    expect(redFlags(LETTER, FR)).toEqual([]);
    expect(redFlags("IBAN DE89 3704 0044 0532 0130 00", FR)).toEqual([{ kind: "foreign_iban", word: "DE" }]);
  });

  it("finds a French amount written with a (no-break) space", () => {
    expect(amountSpellings(1234.56)).toContain("1 234,56");
    const v = validate(
      {
        letterType: "jobcenter",
        senderName: "CAF",
        summaryEn: "",
        deadlines: [],
        amounts: [{ value: 1234.56, currency: "EUR", sourceQuote: "Montant de l'aide : 1 234,56 €" }],
        actions: [],
        urgency: "medium",
        piiSpans: [],
      },
      LETTER.replace("1 234,56", "1 234,56"),
      new Date("2026-12-04"),
      FR.letterTypeHints,
      FR,
    );
    expect(v.amounts[0].check.ok).toBe(true);
    expect(v.country).toBe("fr");
  });

  it("names the letter's language and country in the extraction prompt; German stays as before", () => {
    const fr = renderExtractPrompt(EXTRACT_PROMPT_TEMPLATE, FR.letterTypeHints, FR);
    expect(fr).toContain("official French letters for international students in France");
    expect(fr).not.toMatch(/German|Germany|\{\{/);
    const de = renderExtractPrompt(EXTRACT_PROMPT_TEMPLATE, DEFAULT_LETTER_TYPE_HINTS, DE); // default pack: Germany
    expect(de).toContain("official German letters for international students in Germany");
  });
});
