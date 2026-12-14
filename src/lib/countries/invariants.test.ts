import { describe, expect, it } from "vitest";
import { COUNTRIES, LETTER_TYPES, type Country } from "@/types";
import { findRelativePeriods, publicHolidays } from "../dates";
import { redact } from "../redact";
import { suggestCountry } from "../validate";
import { packFor } from ".";

// plan.md step 5: gates every country must pass. A pack can't ship without working redaction: the Record type makes
// a new country fail to compile until it has these fixture lines (all fictional).
const FIXTURES: Record<Country, { salutation: string; name: string; id: string; idValue: string; postcode: string; phone: string }> = {
  de: {
    salutation: "Sehr geehrte Frau Beispielname,",
    name: "Beispielname",
    id: "Kundennummer: 4711 0815",
    idValue: "4711 0815",
    postcode: "Erika Beispielname\nMusterweg 5\n12345 Musterstadt",
    phone: "Telefon 030 1234567",
  },
  at: {
    salutation: "Sehr geehrte Frau Mag.a Beispielname,",
    name: "Beispielname",
    id: "Sozialversicherungsnummer: 1234 010190",
    idValue: "1234 010190",
    postcode: "Erika Beispielname\nBeispielgasse 12/3/7\n1020 Wien",
    phone: "Telefon +43 1 234 56 78",
  },
  fr: {
    salutation: "Madame Beispielname,",
    name: "Beispielname",
    id: "N° allocataire : 1234567 X",
    idValue: "1234567",
    postcode: "Madame Erika Beispielname\n12 bis avenue des Tilleuls\n69007 Lyon",
    phone: "Contact : 01 23 45 67 89",
  },
  es: {
    salutation: "Estimada Sra. Beispielname:",
    name: "Beispielname",
    id: "Nº de expediente: 2026/004512",
    idValue: "004512",
    postcode: "Sra. Erika Beispielname\nCalle de los Olivos 14, 3º B\n28013 Madrid",
    phone: "Teléfono: 912 345 678",
  },
  it: {
    salutation: "Gentile Sig.ra Beispielname,",
    name: "Beispielname",
    id: "N. pratica: 2026/004512",
    idValue: "004512",
    postcode: "Sig.ra Erika Beispielname\nVia dei Mille 12/A\n00185 Roma",
    phone: "Tel. 06 1234 5678",
  },
  nl: {
    salutation: "Geachte mevrouw Beispielname,",
    name: "Beispielname",
    id: "Ons kenmerk: 2026/004512",
    idValue: "004512",
    postcode: "Mevrouw E. Beispielname\nVoorbeeldstraat 12-3\n1012 AB Amsterdam",
    phone: "Telefoon: 020 123 4567",
  },
};

describe.each(COUNTRIES)("country pack %s (plan.md step 5)", (country) => {
  const pack = packFor(country);
  const f = FIXTURES[country];
  const redacted = (text: string) => redact(text, { pack }).redacted;

  it("is registered under its own code", () => {
    expect(pack.code).toBe(country);
  });

  it("redacts the name after the salutation", () => {
    expect(redacted(f.salutation)).not.toContain(f.name);
  });

  it("redacts a labelled ID number", () => {
    expect(redacted(f.id)).not.toContain(f.idValue);
  });

  it("redacts the recipient's address block", () => {
    const out = redacted(f.postcode);
    for (const line of f.postcode.split("\n")) expect(out).not.toContain(line.trim());
  });

  it("redacts a phone number", () => {
    expect(redacted(f.phone)).not.toMatch(/\d{3}/);
  });

  it("uses only known letter types, with keywords for each", () => {
    for (const [type, words] of Object.entries(pack.letterTypeHints)) {
      expect(LETTER_TYPES, type).toContain(type);
      expect(type).not.toBe("other");
      expect(words?.length, type).toBeGreaterThan(0);
    }
  });

  it("names its language and country for the prompts, and has a home IBAN code", () => {
    expect(pack.languageName).toMatch(/^\p{Lu}\p{Ll}+$/u);
    expect(pack.countryName).toMatch(/^(?:the )?\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)*$/u); // "the Netherlands" reads right in the prompt
    expect(pack.homeIban).toBe(country.toUpperCase());
  });
});

describe.each(COUNTRIES)("working days: %s", (code) => {
  const pack = packFor(code);
  it("has well-formed national holidays that include New Year and Christmas", () => {
    for (const md of pack.holidays.fixed) expect(md).toMatch(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
    const h = publicHolidays(2027, pack);
    expect(h.has("2027-01-01")).toBe(true);
    expect(h.has("2027-12-25")).toBe(true);
    expect([...h].every((d) => d.startsWith("2027-"))).toBe(true);
  });
});

it("country-specific holidays: Fronleichnam in Austria, 14 juillet in France, Inmaculada in Spain", () => {
  expect(publicHolidays(2027, packFor("at")).has("2027-05-27")).toBe(true);
  expect(publicHolidays(2027, packFor("de")).has("2027-05-27")).toBe(false);
  expect(publicHolidays(2027, packFor("fr")).has("2027-07-14")).toBe(true);
  expect(publicHolidays(2027, packFor("es")).has("2027-12-08")).toBe(true);
  expect(findRelativePeriods("dans un délai de 5 jours ouvrables à compter de la réception", packFor("fr"))[0]?.unit).toBe("workday_sat");
  expect(findRelativePeriods("dans un délai de 5 jours ouvrés à compter de la réception", packFor("fr"))[0]?.unit).toBe("workday");
});

describe("plan.md §7: wrong country chosen", () => {
  const de = packFor("de");
  it("suggests the country whose date format the letter uses", () => {
    expect(suggestCountry("Date limite de paiement : 15 février 2027.", de)).toBe("fr");
    expect(suggestCountry("Fecha límite de pago: 15 de febrero de 2027.", de)).toBe("es");
  });
  it("stays quiet when the chosen country's dates are found, or when no country's are", () => {
    expect(suggestCountry("Zahlen Sie bis 15. Februar 2027.", de)).toBeNull();
    expect(suggestCountry("Zahlen Sie bis 15. Jänner 2027.", packFor("at"))).toBeNull();
    expect(suggestCountry("Zahlen Sie bis 15.02.2027.", packFor("at"))).toBeNull(); // DE and AT share formats
    expect(suggestCountry("Bitte melden Sie sich bald.", de)).toBeNull();
  });
});

describe("OCR joins the recipient line with the letter date (plan.md item 6)", () => {
  it.each([
    ["at", "Ayesha Khan Wien, am 2. Dezember 2026\nBeispielgasse 12/3/7\n\n1020 Wien", "2. Dezember 2026"],
    ["fr", "Madame Ayesha Khan Lyon, le 1er décembre 2026\n12 bis avenue des Tilleuls\n\n69007 Lyon", "1er décembre 2026"],
    ["nl", "Mevrouw A. Khan Den Haag, 1 december 2026\nVoorbeeldstraat 12-3\n\n1012 AB Amsterdam", "1 december 2026"],
  ] as const)("%s: redacts the name, keeps the date", (code, text, date) => {
    const out = redact(text, { pack: packFor(code) }).redacted;
    expect(out).toContain(date);
    expect(out).not.toContain("Khan");
  });
});
