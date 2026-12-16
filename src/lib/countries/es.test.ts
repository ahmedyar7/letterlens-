import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { findDates, findLetterDate, findRelativePeriods, addPeriod } from "../dates";
import { looksLikeOrganisation } from "../orgs";
import { redact } from "../redact";
import { renderExtractPrompt, EXTRACT_PROMPT_TEMPLATE } from "../prompts";
import { checkLetterType, redFlags, validate } from "../validate";
import { ES } from "./es";
import { hintsFor, packFor } from ".";

// Spain. A fictional SAMPLE letter, no real person, office address or number.
const LETTER = `Ayuntamiento de Ejemploville
Plaza Mayor 1
28005 Madrid

Sra. Ayesha Khan Pérez
Calle de los Olivos 14, 3º B
28013 Madrid

Madrid, 3 de diciembre de 2026

Nº de expediente: 2026/004512
NIE: X1234567L
Nº afiliación Seguridad Social: 28 12345678 40

Asunto: Requerimiento de documentación

Estimada Sra. Khan:

le comunicamos que debe aportar el certificado de empadronamiento antes del 15 de enero de 2027.
Importe de la tasa: 1.234,56 €.

Dispone de un plazo de diez días a contar desde la fecha de este escrito para presentar alegaciones.
Teléfono: 912 345 678
IBAN ES91 2100 0418 4502 0005 1332

Atentamente,
El Servicio de Atención Ciudadana`;

describe("Spain pack", () => {
  it("is registered, uses Spanish OCR data and asks Nano for Spanish", () => {
    expect(packFor("es")).toBe(ES);
    expect(ES.ocrLang).toBe("spa");
    expect(ES.nanoInputLang).toBe("es");
    expect(hintsFor(ES)).toBe(ES.letterTypeHints);
  });

  it("reads Spanish dates in every format", () => {
    expect(findDates("antes del 15/01/2027", ES)).toEqual(["2027-01-15"]);
    expect(findDates("antes del 15-01-2027", ES)).toEqual(["2027-01-15"]);
    expect(findDates("antes del 15 de enero de 2027", ES)).toEqual(["2027-01-15"]);
    expect(findDates("el 1º de febrero del 2027", ES)).toEqual(["2027-02-01"]);
    expect(findDates("el 3 dic. 2026 y el 7 de septiembre de 2027", ES)).toEqual(["2026-12-03", "2027-09-07"]);
    expect(findDates("el 31/02/2027", ES)).toEqual([]); // not a real date
    expect(findLetterDate(LETTER, ES)).toBe("2026-12-03");
    expect(findLetterDate("Madrid, a 3 de diciembre de 2026", ES)).toBe("2026-12-03");
  });

  it("finds relative deadlines; recepción/notificación count from receipt", () => {
    const [p] = findRelativePeriods(LETTER, ES);
    expect(p).toMatchObject({ amount: 10, unit: "day", from: "letter" });
    expect(addPeriod("2026-12-03", p, DE)).toBe("2026-12-13");
    expect(
      findRelativePeriods("en el plazo de un mes a contar desde el día siguiente a la notificación", ES)[0],
    ).toMatchObject({ amount: 1, unit: "month", from: "received" });
    const [habiles] = findRelativePeriods("en el plazo de diez días hábiles desde la recepción", ES);
    expect(habiles).toMatchObject({ amount: 10, unit: "workday", from: "received" });
    // Thu 03.12.2026: weekends and the Inmaculada (08.12) don't count
    expect(addPeriod("2026-12-03", habiles, ES)).toBe("2026-12-18");
  });

  it("redacts Spanish personal details and keeps the deadline and amount", () => {
    const { redacted } = redact(LETTER, { pack: ES });
    for (const leak of ["Khan", "Ayesha", "Pérez", "Olivos", "28013", "004512", "X1234567L", "12345678", "912 345 678", "ES91"])
      expect(redacted, leak).not.toContain(leak);
    expect(redacted).toContain("15 de enero de 2027");
    expect(redacted).toContain("1.234,56 €");
    expect(redacted).toContain("Ayuntamiento de Ejemploville"); // the sender stays
  });

  it("redacts a labelled number when OCR reads \"Nº\" as \"N?\" (sample 18)", () => {
    expect(redact("Su seguro médico — N? de póliza 2026-778812", { pack: ES }).redacted).not.toContain("778812");
  });

  it("redacts a street address inside a sentence", () => {
    const { redacted } = redact("La interesada vive en la calle Mayor 12, 2º A, 28013 Madrid desde 2025.", { pack: ES });
    expect(redacted).not.toContain("Mayor 12");
    expect(redacted).not.toContain("28013");
  });

  it("knows Spanish organisations and letter types", () => {
    for (const org of ["Ayuntamiento de Madrid", "Agencia Tributaria", "Oficina de Extranjería", "Ejemplo Inmobiliaria S.L.", "Universidad de Ejemplo"])
      expect(looksLikeOrganisation(org, ES), org).toBe(true);
    expect(looksLikeOrganisation("Ayesha Khan", ES)).toBe(false);
    expect(checkLetterType("tax", "Agencia Tributaria, IRPF 2025", ES.letterTypeHints)).toBeNull();
    expect(checkLetterType("residence_permit", "cita para la toma de huellas del TIE", ES.letterTypeHints)).toBeNull();
    expect(checkLetterType("rent", "renta mensual del alquiler", ES.letterTypeHints)).toBeNull();
  });

  it("a Spanish IBAN is not a red flag in Spain; gift cards and arrest threats are", () => {
    expect(redFlags(LETTER, ES)).toEqual([]);
    expect(redFlags("IBAN DE89 3704 0044 0532 0130 00", ES)).toEqual([{ kind: "foreign_iban", word: "DE" }]);
    expect(redFlags("Pague con tarjetas regalo o habrá una orden de detención", ES).map((f) => f.kind)).toEqual([
      "unusual_payment",
      "pressure",
    ]);
  });

  it("verifies a deadline and an amount against the letter", () => {
    const v = validate(
      {
        letterType: "other",
        senderName: "Ayuntamiento de Ejemploville",
        summaryEn: "",
        deadlines: [{ dateIso: "2027-01-15", what: "send certificate", sourceQuote: "antes del 15 de enero de 2027" }],
        amounts: [{ value: 1234.56, currency: "EUR", sourceQuote: "Importe de la tasa: 1.234,56 €" }],
        actions: [],
        urgency: "medium",
        piiSpans: [],
      },
      LETTER,
      new Date("2026-12-04"),
      ES.letterTypeHints,
      ES,
    );
    expect(v.deadlines[0].check.ok).toBe(true);
    expect(v.amounts[0].check.ok).toBe(true);
    expect(v.country).toBe("es");
  });

  it("names Spanish and Spain in the extraction prompt", () => {
    const es = renderExtractPrompt(EXTRACT_PROMPT_TEMPLATE, ES.letterTypeHints, ES);
    expect(es).toContain("official Spanish letters for international students in Spain");
    expect(es).not.toMatch(/German|Germany|\{\{/);
  });
});
