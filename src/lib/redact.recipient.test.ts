import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { findDates } from "./dates";
import { redact } from "./redact";
import letter01 from "../../docs/test-letters/01-stadtwerke-zahlungserinnerung.txt?raw";
import letter02 from "../../docs/test-letters/02-auslaenderbehoerde-termin.txt?raw";
import letter03 from "../../docs/test-letters/03-krankenkasse-14-tage.txt?raw";
import letter04 from "../../docs/test-letters/04-mieterhoehung-privater-vermieter.txt?raw";
import letter05 from "../../docs/test-letters/05-finanzamt-nachzahlung.txt?raw";
import letter06 from "../../docs/test-letters/06-wohnheim-schaden-settings-test.txt?raw";
import { TEST_LETTER } from "./testLetter";

// LL-001: Route B (no Gemini Nano) with an EMPTY Settings profile relies on layer 1 alone.
// ALL names, addresses and numbers below are FICTIONAL.

// The audit's reproduction text, verbatim. None of these values may survive redaction.
const AUDIT_REPRO = `Ayesha Khan
Leopoldstraße 112
80802 München
Steuernummer: 143/815/08150
Aktenzeichen 123/45678-2026
Kundennummer: 12345678
Versicherungsnummer 12 150385 K 123
An Max Mustermann
Tel. 089 1234567
Geb. am 01.01.2000
IBAN de89 3704 0044 0532 0130 00`;

const AUDIT_SECRETS = [
  "Ayesha",
  "Khan",
  "Leopoldstraße",
  "112",
  "80802",
  "München",
  "143/815/08150",
  "123/45678-2026",
  "12345678",
  "150385",
  "K 123",
  "Max",
  "Mustermann",
  "1234567",
  "01.01.2000",
  "de89",
  "3704",
  "0130",
];

describe("redact without a profile — audit reproduction (LL-001)", () => {
  const { redacted } = redact(AUDIT_REPRO, { pack: DE });

  it.each(AUDIT_SECRETS)("removes %s", (secret) => {
    expect(redacted).not.toContain(secret);
  });

  it("keeps the labels, so the letter still makes sense", () => {
    for (const label of ["Steuernummer:", "Aktenzeichen", "Kundennummer:", "Versicherungsnummer", "Tel.", "IBAN"]) {
      expect(redacted).toContain(label);
    }
  });

  it("redacts a lower-case IBAN as ONE placeholder (not eaten by the phone rule)", () => {
    expect(redacted).toMatch(/IBAN \[IBAN_1\]$/);
  });
});

// Realistic recipient blocks: name line without a salutation, street + house number, postcode + city.
const RECIPIENT_BLOCKS: { text: string; secrets: string[] }[] = [
  { text: "Frau\nLena Hoffmann\nMusterstraße 12\n12345 Musterstadt", secrets: ["Lena", "Hoffmann", "Musterstraße 12", "12345"] },
  { text: "Herrn\nDr. Jonas Weber\nAm Lindenhof 7a\n04109 Leipzig", secrets: ["Jonas", "Weber", "Lindenhof", "7a", "04109", "Leipzig"] },
  { text: "Priya Sharma\nc/o Becker\nKaiserstr. 45-47\n60311 Frankfurt am Main", secrets: ["Priya", "Sharma", "Becker", "Kaiserstr", "60311", "Frankfurt"] },
  { text: "An\nMehmet Yılmaz\nWohnheim Am Park, Zimmer B-12\n12345 Musterstadt", secrets: ["Mehmet", "Yılmaz", "Wohnheim Am Park", "B-12", "12345"] },
  { text: "Chen Wei\nAppartement 3.14\nHochschulring 2\n01069 Dresden", secrets: ["Chen", "Wei", "Appartement", "Hochschulring", "01069", "Dresden"] },
  { text: "Familie Okafor\nGartenweg 3\n50667 Köln", secrets: ["Okafor", "Gartenweg", "50667", "Köln"] },
  { text: "Herrn Max Mustermann\nBahnhofstraße 1\n10115 Berlin", secrets: ["Max", "Mustermann", "Bahnhofstraße", "10115", "Berlin"] },
];

describe("redact without a profile — recipient blocks (LL-001)", () => {
  it.each(RECIPIENT_BLOCKS)("removes every detail of $text", ({ text, secrets }) => {
    const { redacted } = redact(`Absender GmbH · Postfach 1 · 99999 Irgendwo\n\n${text}\n\nDatum: 20.11.2026\n\nSehr geehrte Damen und Herren,`, { pack: DE });
    for (const s of secrets) expect(redacted, s).not.toContain(s);
    expect(redacted).toContain("Datum: 20.11.2026");
    expect(redacted).toContain("Sehr geehrte Damen und Herren,");
  });

  it("labels a name line as a name, not an address ('Hoffmann' is not a street)", () => {
    const { redacted } = redact("An\nLena Hoffmann\nWohnheim Am Park, Zimmer B-12\n12345 Musterstadt\n\nHallo Lena Hoffmann,", { pack: DE });
    expect(redacted).toBe("An\n[NAME_1]\n[ADDRESS_2]\n[ADDRESS_1]\n\nHallo [NAME_1],");
  });

  it("removes a name after a greeting", () => {
    expect(redact("Hallo Lena Hoffmann,\nbitte zahlen Sie.", { pack: DE }).redacted).toBe("Hallo [NAME_1],\nbitte zahlen Sie.");
  });

  it("does not treat 'Liebe Grüße' as a name", () => {
    expect(redact("Liebe Grüße\nIhre Verwaltung", { pack: DE }).redacted).toBe("Liebe Grüße\nIhre Verwaltung");
  });

  it("leaves an organisation's address block alone", () => {
    const text = "Bitte kommen Sie zur\nAusländerbehörde Musterstadt\nRathausplatz 1\n12345 Musterstadt";
    expect(redact(text, { pack: DE }).redacted).toBe(text);
  });
});

describe("labelled identifiers of any length (LL-001)", () => {
  it.each([
    ["Kundennummer: 4711", "Kundennummer: [ID_1]"],
    ["Kunden-Nr. 12-34", "Kunden-Nr. [ID_1]"],
    ["Vertragsnummer 2026/77", "Vertragsnummer [ID_1]"],
    ["Mietkonto: 55 66 77 88 99", "Mietkonto: [ID_1]"],
    ["Ihr Zeichen: AB/123", "Ihr Zeichen: [ID_1]"],
    ["Az.: 3 K 512/26", "Az.: [ID_1]"],
    ["Steuer-ID 12 345 678 901", "Steuer-ID [ID_1]"],
    ["St.-Nr. 21/815/08150.", "St.-Nr. [ID_1]."],
  ])("%s", (input, expected) => {
    expect(redact(input, { pack: DE }).redacted).toBe(expected);
  });

  it("never swallows a date or an amount after the number", () => {
    expect(redact("Rechnungsnummer 2026-11 vom 20.11.2026 über 55,08 Euro", { pack: DE }).redacted).toBe(
      "Rechnungsnummer [ID_1] vom 20.11.2026 über 55,08 Euro",
    );
    expect(redact("Nr. 15.12.2026", { pack: DE }).redacted).toBe("Nr. 15.12.2026");
    expect(redact("Nr. 55,08 Euro", { pack: DE }).redacted).toBe("Nr. 55,08 Euro");
  });

  it("finds an unlabelled Steuernummer", () => {
    expect(redact("unter 21/815/08150 geführt", { pack: DE }).redacted).toBe("unter [ID_1] geführt");
  });
});

// Redaction must never remove the deadline dates, amounts or currency that validation depends on.
const AMOUNT_RE = /\d{1,3}(?:\.\d{3})*,\d{2}/g;
const LETTERS: [string, string][] = [
  ["testLetter", TEST_LETTER],
  ["01", letter01],
  ["02", letter02],
  ["03", letter03],
  ["04", letter04],
  ["05", letter05],
  ["06", letter06],
];

describe("dates, amounts and currency survive redaction (LL-001)", () => {
  it.each(LETTERS)("letter %s", (_name, text) => {
    const { redacted } = redact(text, { pack: DE });
    expect(findDates(redacted, DE)).toEqual(findDates(text, DE));
    expect(redacted.match(AMOUNT_RE) ?? []).toEqual(text.match(AMOUNT_RE) ?? []);
    expect(redacted.match(/\b(?:Euro|EUR)\b|€/g) ?? []).toEqual(text.match(/\b(?:Euro|EUR)\b|€/g) ?? []);
  });

  it("removes the fictional recipient of every test letter", () => {
    for (const [, text] of LETTERS.slice(1)) {
      const { redacted } = redact(text, { pack: DE });
      expect(redacted).not.toMatch(/Lena|Hoffmann|Musterstraße 12/);
    }
  });

  it("removes the private landlord's name and address in letter 04", () => {
    const { redacted } = redact(letter04, { pack: DE });
    expect(redacted).not.toMatch(/Klaus|Beispiel|Lindenallee/);
  });
});
