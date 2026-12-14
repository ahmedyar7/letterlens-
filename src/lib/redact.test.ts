import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { redact, restore, splitPlaceholders } from "./redact";
import { TEST_LETTER as LETTER, TEST_PROFILE as profile } from "./testLetter";

describe("redact — layer 1 patterns", () => {
  it("replaces an IBAN and restores it", () => {
    const { redacted, map } = redact("IBAN DE00 1234 5678 9012 3456 78 bitte", { pack: DE });
    expect(redacted).toBe("IBAN [IBAN_1] bitte");
    expect(restore(redacted, map)).toBe("IBAN DE00 1234 5678 9012 3456 78 bitte");
  });

  // Day 5: OCR read sample 01's "DE00" as "DEOO". The IBAN rule missed it; with one more misread character a whole
  // group of the account number would have been sent.
  it("replaces an IBAN with OCR-confused characters", () => {
    for (const iban of [
      "DEOO 1234 5678 9012 3456 78",
      "DE89 37O4 0044 0532 0130 00",
      "DE8S 3704 OO44 0532 O130 00",
      "DEl2 l234 5678 90l2 3456 78",
      "DEOO123456789012345678",
    ]) {
      const { redacted, map } = redact(`IBAN: ${iban}\nVerwendungszweck`, { pack: DE });
      expect(redacted, iban).toBe("IBAN: [IBAN_1]\nVerwendungszweck");
      expect(restore(redacted, map)).toContain(iban);
    }
  });

  // P-03: "DE 89 3704 …" (space after the country code) wasn't matched; "DE 89 3704" went to the cloud.
  it("replaces an IBAN with a space after the country code", () => {
    for (const iban of ["DE 89 3704 0044 0532 0130 00", "de 89 3704 0044 0532 0130 00", "DE 8O 37O4 OO44 0532 O13O OO"]) {
      const { redacted, map, counts } = redact(`IBAN: ${iban}\nVerwendungszweck`, { pack: DE });
      expect(redacted, iban).toBe("IBAN: [IBAN_1]\nVerwendungszweck");
      expect(counts.phone, iban).toBe(0);
      expect(restore(redacted, map)).toContain(iban);
    }
  });

  it("doesn't take a short spaced number after two letters for an IBAN", () => {
    const text = "Ab 12 Uhr am 15.12.2026, Betrag DE 12,50 €";
    expect(redact(text, { pack: DE }).redacted).toBe(text);
  });

  it("doesn't take capital words, dates or amounts for an IBAN", () => {
    const text = "WICHTIG: BIS ZUM 15.12.2026 SIND 55,08 EURO ZU ZAHLEN. DIE ZOLL BOSS LOS";
    expect(redact(text, { pack: DE }).redacted).toBe(text);
  });

  it("replaces a spaced reference number", () => {
    expect(redact("Beitragsnummer 512 345 678", { pack: DE }).redacted).toBe("Beitragsnummer [ID_1]");
  });

  it("replaces alphanumeric references", () => {
    expect(redact("Zeichen A-2026-48812 und K123456789.", { pack: DE }).redacted).toBe("Zeichen [ID_1] und [ID_2].");
  });

  it("never leaves part of a long digit run behind", () => {
    expect(redact("Nr. 12 345 678 901 234", { pack: DE }).redacted).toBe("Nr. [ID_1]");
  });

  it("leaves dates and amounts alone", () => {
    const text = "bis zum 15.12.2026 einen Betrag von 55,08 Euro bzw. 1.234,50 €";
    expect(redact(text, { pack: DE }).redacted).toBe(text);
  });

  it("replaces email and phone", () => {
    const { redacted, counts } = redact("Mail a.b@beispiel.de, Tel. 0221 506100\n80802 München", { pack: DE });
    expect(redacted).toBe("Mail [EMAIL_1], Tel. [PHONE_1]\n80802 München");
    expect(counts.email).toBe(1);
    expect(counts.phone).toBe(1);
  });

  it("gives the same value the same placeholder", () => {
    const { redacted, counts } = redact("DE00 1234 5678 9012 3456 78 / DE00 1234 5678 9012 3456 78", { pack: DE });
    expect(redacted).toBe("[IBAN_1] / [IBAN_1]");
    expect(counts.iban).toBe(1);
  });
});

describe("redact — profile and names", () => {
  it("replaces the full name and both address lines", () => {
    const { redacted } = redact("Ayesha Khan\nLeopoldstraße 112\n80802 München", { profile, pack: DE });
    expect(redacted).toBe("[NAME_1]\n[ADDRESS_1]\n[ADDRESS_2]");
  });

  // Intentional change from Day 1: the Day 1 test documented that "Frau Khan" was NOT replaced by layer 1.
  // Route B has no local model (no layer 2), so layer 1 must now catch the surname on its own (Part A, finding 1).
  it("replaces a lone surname from the profile", () => {
    const { redacted } = redact("Sehr geehrte Frau Khan,", { profile, pack: DE });
    expect(redacted).toMatch(/^Sehr geehrte Frau \[NAME_\d+\],$/);
  });

  it("keeps the full name as ONE placeholder and gives a lone part its own", () => {
    const { redacted } = redact("Ayesha Khan … Frau Khan", { profile, pack: DE });
    expect(redacted).toBe("[NAME_1] … Frau [NAME_2]");
  });

  it("is case-insensitive and whitespace-tolerant for the profile", () => {
    expect(redact("AYESHA   KHAN", { profile, pack: DE }).redacted).toBe("[NAME_1]");
  });

  it("replaces names after Herrn without a profile", () => {
    expect(redact("Herrn Max Mustermann", { pack: DE }).redacted).toBe("Herrn [NAME_1]");
  });

  it("keeps the title after Frau", () => {
    expect(redact("Frau Dr. Schmidt", { pack: DE }).redacted).toBe("Frau Dr. [NAME_1]");
  });

  it("handles umlauts in names", () => {
    expect(redact("Sehr geehrter Herr Müller,", { pack: DE }).redacted).toBe("Sehr geehrter Herr [NAME_1],");
  });

  it("does not touch 'Sehr geehrte Damen und Herren'", () => {
    expect(redact("Sehr geehrte Damen und Herren,", { pack: DE }).redacted).toBe("Sehr geehrte Damen und Herren,");
  });

  // P-02: a name found after Frau / Herr / Hallo / "An" was replaced only there; the body still sent it.
  it("replaces a salutation surname everywhere in the letter, without a profile", () => {
    const { redacted, map } = redact("Sehr geehrte Frau Musterfrau,\nwir schreiben Ihnen, Anna Musterfrau, wegen Ihrer Wohnung.", { pack: DE });
    expect(redacted).not.toMatch(/Musterfrau/);
    expect(redacted).toMatch(/^Sehr geehrte Frau \[NAME_1\],\nwir schreiben Ihnen, Anna \[NAME_1\], wegen Ihrer Wohnung\.$/);
    expect(map["[NAME_1]"]).toBe("Musterfrau");
  });

  it("replaces a greeting name everywhere in the letter", () => {
    const { redacted } = redact("Hallo Lena,\ndanke für Ihre Nachricht. Lena Fiktiv hat uns geschrieben.", { pack: DE });
    expect(redacted).not.toMatch(/Lena/);
  });

  it("replaces an 'An' name and a maiden name everywhere", () => {
    const { redacted } = redact("An Jonas Fiktiv\n\nHerr Fiktiv, geb. Probe, bitte melden Sie sich. Ihre Frau Probe.", { pack: DE });
    expect(redacted).not.toMatch(/Fiktiv|Probe/);
  });

  it("never spreads a month name or a pronoun that follows a salutation name", () => {
    const text = "Sehr geehrter Herr Mai,\nwie Frau Weber Ihnen mitteilte, zahlen Sie bis zum 15. Mai 2026. Wir danken Ihnen.";
    const { redacted } = redact(text, { pack: DE });
    expect(redacted).toContain("bis zum 15. Mai 2026");
    expect(redacted).toContain("Wir danken Ihnen.");
    expect(redacted).not.toMatch(/Weber/);
  });

  it("doesn't take a group greeting for a name", () => {
    for (const text of [
      "Liebe Studierende,\nalle Studierende müssen sich bis zum 15.01.2027 zurückmelden.",
      "Hallo Team,\nunser Team meldet sich.",
      "Liebe Mieterinnen und Mieter,\ndie Mieter zahlen ab Januar mehr.",
      "Hallo alle,\nbitte lesen.",
    ]) {
      expect(redact(text, { pack: DE }).redacted, text).toBe(text);
    }
    expect(redact("Liebe Lena,\nLena, bitte zahlen.", { pack: DE }).redacted).toBe("Liebe [NAME_1],\n[NAME_1], bitte zahlen.");
  });
});

// P-04: the street rule only ran on the address block; a street in a sentence went to the cloud.
describe("redact — street address in the body", () => {
  it("replaces a street with house number, and the postcode + city after it", () => {
    expect(redact("Ihre Wohnung in der Beispielstraße 12, 10115 Berlin ist betroffen.", { pack: DE }).redacted).toBe(
      "Ihre Wohnung in der [ADDRESS_1] ist betroffen.",
    );
    expect(redact("Bitte kommen Sie zur Berliner Straße 5a.", { pack: DE }).redacted).toBe("Bitte kommen Sie zur [ADDRESS_1].");
    expect(redact("Treffpunkt: Am Lindenweg 3", { pack: DE }).redacted).toBe("Treffpunkt: Am [ADDRESS_1]");
  });

  it("keeps an office's address in the letterhead or after its name", () => {
    for (const text of [
      "Finanzamt Musterstadt · Steuerstraße 9 · 12345 Musterstadt",
      "Bitte kommen Sie zur Ausländerbehörde, Rathausplatz 1, 12345 Musterstadt.",
    ]) {
      expect(redact(text, { pack: DE }).redacted, text).toBe(text);
    }
  });

  it("leaves a street without a house number, dates and amounts alone", () => {
    const text = "Laut Bescheid dauert der Weg 12 Tage, die Hauptstraße ist gesperrt. Zahlen Sie 12,50 € bis 15.12.2026.";
    expect(redact(text, { pack: DE }).redacted).toBe(text);
  });
});

describe("redact — full letter", () => {
  it("removes every personal detail", () => {
    const { redacted } = redact(LETTER, { profile, pack: DE });
    for (const secret of ["Ayesha", "Khan", "Leopoldstraße", "80802", "DE00", "512 345 678", "48812", "506100", "service@"]) {
      expect(redacted).not.toContain(secret);
    }
    expect(redacted).toContain("15.12.2026");
    expect(redacted).toContain("55,08 Euro");
    expect(redacted).toContain("Sehr geehrte Frau [NAME_");
  });

  it("restore(redact(x)) === x", () => {
    const { redacted, map } = redact(LETTER, { profile, pack: DE });
    expect(restore(redacted, map)).toBe(LETTER);
  });

  it("leaves unknown placeholders unchanged on restore", () => {
    expect(restore("[NAME_9] hi", {})).toBe("[NAME_9] hi");
  });
});

describe("splitPlaceholders", () => {
  it("puts placeholders at odd indices", () => {
    expect(splitPlaceholders("Hi [NAME_1], IBAN [IBAN_2].")).toEqual(["Hi ", "[NAME_1]", ", IBAN ", "[IBAN_2]", "."]);
  });

  it("ignores bracketed text that isn't a placeholder", () => {
    expect(splitPlaceholders("[FOO_1] [NAME_x]")).toEqual(["[FOO_1] [NAME_x]"]);
  });
});

// Day 4 Part A, finding 7: dates of birth (and maiden names) after "geb." etc. are personal data.
describe("redact — date of birth and maiden name", () => {
  it.each([
    ["geb. 12.03.2001", "geb. [DOB_1]"],
    ["Geburtsdatum: 12. März 2001", "Geburtsdatum: [DOB_1]"],
    ["geboren am 1.2.01", "geboren am [DOB_1]"],
    ["geb. am 12.03.2001", "geb. am [DOB_1]"],
    ["Geb.-Datum: 05.11.1999", "Geb.-Datum: [DOB_1]"],
    ["GEBURTSTAG 3. Jan. 2000", "GEBURTSTAG [DOB_1]"],
  ])("%s → %s", (text, expected) => {
    const r = redact(text, { pack: DE });
    expect(r.redacted).toBe(expected);
    expect(r.counts.dob).toBe(1);
  });

  it("replaces the full name and the maiden name", () => {
    const r = redact("Ayesha Khan geb. Malik", { profile, pack: DE });
    expect(r.redacted).toMatch(/^\[NAME_\d+\] geb\. \[NAME_\d+\]$/);
    expect(r.redacted).not.toContain("Malik");
    expect(r.redacted).not.toContain("Khan");
  });

  it("never touches deadlines, letter dates or periods", () => {
    const text = "Datum: 20.11.2026\nbis zum 15.12.2026 für den Zeitraum 01.10.2026 bis 31.12.2026";
    const r = redact(text, { pack: DE });
    expect(r.redacted).toBe(text);
    expect(r.counts.dob).toBe(0);
  });

  it("ignores an invalid date after the trigger", () => {
    expect(redact("geb. 31.02.2001", { pack: DE }).redacted).toBe("geb. 31.02.2001");
  });

  it("gives the same date of birth the same placeholder and restores exactly", () => {
    const text = "Frau X, geb. 12.03.2001 … Ihr Geburtsdatum 12.03.2001 bitte bis 15.12.2026 bestätigen.";
    const r = redact(text, { pack: DE });
    expect(r.redacted.match(/\[DOB_1\]/g)).toHaveLength(2);
    expect(r.counts.dob).toBe(1);
    expect(restore(r.redacted, r.map)).toBe(text);
  });

  it("splitPlaceholders knows [DOB_n]", () => {
    expect(splitPlaceholders("a [DOB_1] b")).toEqual(["a ", "[DOB_1]", " b"]);
  });
});
