import { describe, expect, it } from "vitest";
import { redact, restore } from "./redact";

// Fictional sample recipient (same as the SAMPLE letters in public/samples).
const profile = { fullName: "Ayesha Khan", address: "Leopoldstraße 112\n80802 München" };

const LETTER = `ARD ZDF Deutschlandradio Beitragsservice
50656 Köln

Frau
Ayesha Khan
Leopoldstraße 112
80802 München

Beitragsnummer 512 345 678
Datum: 20.11.2026

Sehr geehrte Frau Khan,

für den Zeitraum 01.10.2026 bis 31.12.2026 ist ein Betrag von 55,08 Euro offen.
Bitte überweisen Sie den Betrag bis zum 15.12.2026 auf das Konto
IBAN DE00 1234 5678 9012 3456 78.
Fragen? E-Mail: service@beispiel-beitrag.de oder Telefon 0221 506100.
Ihr Zeichen: A-2026-48812

Mit freundlichen Grüßen
Ihr Beitragsservice`;

describe("redact — layer 1 patterns", () => {
  it("replaces an IBAN and restores it", () => {
    const { redacted, map } = redact("IBAN DE00 1234 5678 9012 3456 78 bitte");
    expect(redacted).toBe("IBAN [IBAN_1] bitte");
    expect(restore(redacted, map)).toBe("IBAN DE00 1234 5678 9012 3456 78 bitte");
  });

  it("replaces a spaced reference number", () => {
    expect(redact("Beitragsnummer 512 345 678").redacted).toBe("Beitragsnummer [ID_1]");
  });

  it("replaces alphanumeric references", () => {
    expect(redact("Zeichen A-2026-48812 und K123456789.").redacted).toBe("Zeichen [ID_1] und [ID_2].");
  });

  it("never leaves part of a long digit run behind", () => {
    expect(redact("Nr. 12 345 678 901 234").redacted).toBe("Nr. [ID_1]");
  });

  it("leaves dates and amounts alone", () => {
    const text = "bis zum 15.12.2026 einen Betrag von 55,08 Euro bzw. 1.234,50 €";
    expect(redact(text).redacted).toBe(text);
  });

  it("replaces email and phone", () => {
    const { redacted, counts } = redact("Mail a.b@beispiel.de, Tel. 0221 506100\n80802 München");
    expect(redacted).toBe("Mail [EMAIL_1], Tel. [PHONE_1]\n80802 München");
    expect(counts.email).toBe(1);
    expect(counts.phone).toBe(1);
  });

  it("gives the same value the same placeholder", () => {
    const { redacted, counts } = redact("DE00 1234 5678 9012 3456 78 / DE00 1234 5678 9012 3456 78");
    expect(redacted).toBe("[IBAN_1] / [IBAN_1]");
    expect(counts.iban).toBe(1);
  });
});

describe("redact — profile and names", () => {
  it("replaces the full name and both address lines", () => {
    const { redacted } = redact("Ayesha Khan\nLeopoldstraße 112\n80802 München", { profile });
    expect(redacted).toBe("[NAME_1]\n[ADDRESS_1]\n[ADDRESS_2]");
  });

  // Intentional change from Day 1: the Day 1 test documented that "Frau Khan" was NOT replaced by layer 1.
  // Route B has no local model (no layer 2), so layer 1 must now catch the surname on its own (Part A, finding 1).
  it("replaces a lone surname from the profile", () => {
    const { redacted } = redact("Sehr geehrte Frau Khan,", { profile });
    expect(redacted).toMatch(/^Sehr geehrte Frau \[NAME_\d+\],$/);
  });

  it("keeps the full name as ONE placeholder and gives a lone part its own", () => {
    const { redacted } = redact("Ayesha Khan … Frau Khan", { profile });
    expect(redacted).toBe("[NAME_1] … Frau [NAME_2]");
  });

  it("is case-insensitive and whitespace-tolerant for the profile", () => {
    expect(redact("AYESHA   KHAN", { profile }).redacted).toBe("[NAME_1]");
  });

  it("replaces names after Herrn without a profile", () => {
    expect(redact("Herrn Max Mustermann").redacted).toBe("Herrn [NAME_1]");
  });

  it("keeps the title after Frau", () => {
    expect(redact("Frau Dr. Schmidt").redacted).toBe("Frau Dr. [NAME_1]");
  });

  it("handles umlauts in names", () => {
    expect(redact("Sehr geehrter Herr Müller,").redacted).toBe("Sehr geehrter Herr [NAME_1],");
  });

  it("does not touch 'Sehr geehrte Damen und Herren'", () => {
    expect(redact("Sehr geehrte Damen und Herren,").redacted).toBe("Sehr geehrte Damen und Herren,");
  });
});

describe("redact — full letter", () => {
  it("removes every personal detail", () => {
    const { redacted } = redact(LETTER, { profile });
    for (const secret of ["Ayesha", "Khan", "Leopoldstraße", "80802", "DE00", "512 345 678", "48812", "506100", "service@"]) {
      expect(redacted).not.toContain(secret);
    }
    expect(redacted).toContain("15.12.2026");
    expect(redacted).toContain("55,08 Euro");
    expect(redacted).toContain("Sehr geehrte Frau [NAME_");
  });

  it("restore(redact(x)) === x", () => {
    const { redacted, map } = redact(LETTER, { profile });
    expect(restore(redacted, map)).toBe(LETTER);
  });

  it("leaves unknown placeholders unchanged on restore", () => {
    expect(restore("[NAME_9] hi", {})).toBe("[NAME_9] hi");
  });
});
