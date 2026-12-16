import { DE } from "@/lib/countries/de";
import { DEFAULT_LETTER_TYPE_HINTS } from "./prompts";
import { describe, expect, it } from "vitest";
import type { Extraction } from "@/types";
import { checkLetterType, deadlineFromReceived, amountSpellings, redFlags, validate } from "./validate";

const now = new Date(2026, 10, 27); // 27 Nov 2026, local

const OCR = `Krankenkasse Beispiel
Datum: 20.11.2026
Bitte senden Sie uns die Bescheinigung innerhalb von 14 Tagen nach Datum dieses Schreibens.
Bitte zahlen Sie 55,08 Euro bis zum 15.12.2026.
Ihre Antwort erbitten wir bis zum 31.01.2027; die neue Miete gilt ab dem 01.02.2027.
Die Miete erhöht sich um 40,00 € monatlich.`;

function extraction(over: Partial<Extraction> = {}): Extraction {
  return {
    letterType: "broadcast_fee",
    senderName: "Beispiel",
    summaryEn: "Pay the fee.",
    deadlines: [],
    amounts: [],
    actions: ["Pay 55.08 EUR"],
    urgency: "high",
    piiSpans: [],
    ...over,
  };
}

const deadline = (dateIso: string, sourceQuote: string) => ({ dateIso, what: "Pay", sourceQuote });
const amount = (value: number, currency: string, sourceQuote: string) => ({ value, currency, sourceQuote });

describe("validate — deadlines", () => {
  it("accepts a written date that matches, with the right span", () => {
    const v = validate(extraction({ deadlines: [deadline("2026-12-15", "bis zum 15.12.2026")] }), OCR, now, undefined, DE);
    const d = v.deadlines[0];
    expect(d.check).toMatchObject({ ok: true, reasons: [] });
    expect(OCR.slice(d.check.span!.start, d.check.span!.end)).toBe("bis zum 15.12.2026");
    expect(d.daysLeft).toBe(18);
    expect(v.allOk).toBe(true);
  });

  it("flags a real quote paired with the wrong date", () => {
    const v = validate(extraction({ deadlines: [deadline("2026-12-16", "bis zum 15.12.2026")] }), OCR, now, undefined, DE);
    expect(v.deadlines[0].check.reasons).toEqual(["date_mismatch"]);
    expect(v.deadlines[0].check.span).not.toBeNull();
    expect(v.allOk).toBe(false);
  });

  // P-08: "14 days after the letter date" with the letter date printed: computed here, the model's count is not used.
  it("calculates a deadline from the letter date, correcting the model's count", () => {
    const q = "innerhalb von 14 Tagen nach Datum dieses Schreibens";
    const v = validate(extraction({ deadlines: [deadline("2026-12-05", q)] }), OCR, now, undefined, DE);
    const d = v.deadlines[0];
    expect(d.dateIso).toBe("2026-12-04"); // 20.11.2026 + 14 days
    expect(d.check.ok).toBe(true);
    expect(d.calculated).toEqual({ amount: 14, unit: "day", from: "letter", fromIso: "2026-11-20" });
    expect(OCR.slice(d.check.span!.start, d.check.span!.end)).toBe(q);
  });

  it("still flags a calculated date when the letter date isn't printed", () => {
    const text = OCR.replace("Datum: 20.11.2026\n", "");
    const q = "innerhalb von 14 Tagen nach Datum dieses Schreibens";
    const d = validate(extraction({ deadlines: [deadline("2026-12-04", q)] }), text, now, undefined, DE).deadlines[0];
    expect(d.check.reasons).toEqual(["date_not_in_quote"]);
    expect(d.calculated).toBeUndefined();
  });

  it("lists 'within N days of receipt' for the user to date, unless a deadline quote covers it", () => {
    const text = "Datum: 20.11.2026\nSie können innerhalb eines Monats nach Zugang Widerspruch einlegen.";
    const v = validate(extraction(), text, now, undefined, DE);
    expect(v.receivedPeriods).toEqual([{ amount: 1, unit: "month", span: expect.any(Object) }]);
    expect(v.noDeadlineFound).toBe(false);
    const covered = validate(extraction({ deadlines: [deadline("2026-12-20", "innerhalb eines Monats nach Zugang")] }), text, now, undefined, DE);
    expect(covered.receivedPeriods).toEqual([]);
  });

  it("flags dates out of range", () => {
    const v = validate(extraction({ deadlines: [deadline("2029-01-01", "am 01.01.2029")] }), OCR, now, undefined, DE);
    expect(v.deadlines[0].check.reasons).toContain("date_out_of_range");
  });

  it("flags an invented quote", () => {
    const v = validate(extraction({ deadlines: [deadline("2026-12-15", "Zahlung bis 15.12.2026 an das Finanzamt Mitte")] }), OCR, now, undefined, DE);
    expect(v.deadlines[0].check.reasons).toEqual(["quote_not_found"]);
    expect(v.deadlines[0].check.span).toBeNull();
  });

  it("flags a missing quote and an unparseable date, sorting it last", () => {
    const v = validate(
      extraction({ deadlines: [deadline("15.12.2026", "bis zum 15.12.2026"), deadline("2026-12-15", "")] }),
      OCR,
      now, undefined, DE,
    );
    expect(v.deadlines[0].check.reasons).toEqual(["quote_missing"]);
    expect(v.deadlines[1].check.reasons).toEqual(["date_unparseable"]);
    expect(v.deadlines[1].daysLeft).toBeNull();
  });

  it("accepts a quote with two dates when one matches", () => {
    const q = "Ihre Antwort erbitten wir bis zum 31.01.2027; die neue Miete gilt ab dem 01.02.2027.";
    const v = validate(extraction({ deadlines: [deadline("2027-01-31", q)] }), OCR, now, undefined, DE);
    expect(v.deadlines[0].check.ok).toBe(true);
  });

  it("sorts deadlines by date", () => {
    const v = validate(
      extraction({ deadlines: [deadline("2027-01-31", "bis zum 31.01.2027"), deadline("2026-12-15", "bis zum 15.12.2026")] }),
      OCR,
      now, undefined, DE,
    );
    expect(v.deadlines.map((d) => d.dateIso)).toEqual(["2026-12-15", "2027-01-31"]);
  });

  it("reports noDeadlineFound", () => {
    const v = validate(extraction(), OCR, now, undefined, DE);
    expect(v.noDeadlineFound).toBe(true);
    expect(v.allOk).toBe(true);
  });
});

describe("validate — amounts", () => {
  it("flags a misread amount (55,08 → 5508)", () => {
    const v = validate(extraction({ amounts: [amount(5508, "EUR", "55,08 Euro")] }), OCR, now, undefined, DE);
    expect(v.amounts[0].check.reasons).toEqual(["amount_not_in_quote"]);
  });

  it("accepts 55.08 'Euro' and normalises the currency", () => {
    const v = validate(extraction({ amounts: [amount(55.08, "Euro", "55,08 Euro")] }), OCR, now, undefined, DE);
    expect(v.amounts[0].check.ok).toBe(true);
    expect(v.amounts[0].currency).toBe("EUR");
  });

  it("accepts 40 written as 40,00 €", () => {
    const v = validate(extraction({ amounts: [amount(40, "€", "um 40,00 € monatlich")] }), OCR, now, undefined, DE);
    expect(v.amounts[0].check.ok).toBe(true);
  });

  it("flags non-positive amounts and unknown currencies", () => {
    const v = validate(extraction({ amounts: [amount(0, "USD", "55,08 Euro")] }), OCR, now, undefined, DE);
    expect(v.amounts[0].check.reasons).toEqual(["amount_not_positive", "currency_unknown", "amount_not_in_quote"]);
    expect(v.amounts[0].currency).toBe("USD");
  });

  it("knows German and English spellings", () => {
    expect(amountSpellings(1234.5)).toEqual(expect.arrayContaining(["1.234,50", "1234,50", "1,234.50"]));
    expect(amountSpellings(40)).toEqual(expect.arrayContaining(["40", "40,00", "40.00"]));
    expect(amountSpellings(55.08)).toEqual(expect.arrayContaining(["55,08", "55.08"]));
  });
});

// LL-002: the quote may match fuzzily, but the date and amount must be read from the LETTER, not the model's quote.
describe("validate — fuzzy quote with a wrong digit (LL-002)", () => {
  const LETTER = `Sehr geehrte Frau Khan,
bitte zahlen Sie den Betrag bis zum 16.12.2026 auf unser Konto.
ein Betrag von 55,08 Euro ist offen
Mit freundlichen Grüßen`;
  const dec1 = new Date(2026, 11, 1);

  it("flags a date that differs from the letter only in one digit", () => {
    const q = "bitte zahlen Sie den Betrag bis zum 15.12.2026";
    const v = validate(extraction({ deadlines: [deadline("2026-12-15", q)] }), LETTER, dec1, undefined, DE);
    const d = v.deadlines[0];
    expect(d.check.span).not.toBeNull(); // still found (fuzzy), so the letter can be highlighted
    expect(d.check.ok).toBe(false);
    expect(d.check.reasons).toContain("date_mismatch");
    expect(v.allOk).toBe(false);
  });

  it("flags an amount that differs from the letter only in one digit", () => {
    const v = validate(extraction({ amounts: [amount(56.08, "EUR", "ein Betrag von 56,08 Euro ist offen")] }), LETTER, dec1, undefined, DE);
    expect(v.amounts[0].check.span).not.toBeNull();
    expect(v.amounts[0].check.ok).toBe(false);
    expect(v.amounts[0].check.reasons).toContain("amount_not_in_quote");
  });

  it("still accepts the right date and amount when the quote has OCR noise in the words", () => {
    const v = validate(
      extraction({
        deadlines: [deadline("2026-12-16", "bitte zahIen Sie den Betrag bis zum 16.12.2026")],
        amounts: [amount(55.08, "EUR", "ein Betrag von 55,08 Eur0 ist offen")],
      }),
      LETTER,
      dec1, undefined, DE,
    );
    expect(v.deadlines[0].check).toMatchObject({ ok: true, reasons: [] });
    expect(v.amounts[0].check).toMatchObject({ ok: true, reasons: [] });
  });

  it("does not trust the model's date when the quote isn't in the letter at all", () => {
    const v = validate(extraction({ deadlines: [deadline("2026-12-20", "Frist: 20.12.2026")] }), LETTER, dec1, undefined, DE);
    expect(v.deadlines[0].check.ok).toBe(false);
    expect(v.deadlines[0].check.reasons).toContain("quote_not_found");
  });
});

describe("validate — purity", () => {
  it("does not mutate the input", () => {
    const input = extraction({
      deadlines: [deadline("2027-01-31", "bis zum 31.01.2027"), deadline("2026-12-15", "bis zum 15.12.2026")],
      amounts: [amount(55.08, "Euro", "55,08 Euro")],
      piiSpans: [{ text: "Khan", kind: "name" }],
    });
    const before = structuredClone(input);
    const v = validate(input, OCR, now, undefined, DE);
    expect(input).toEqual(before);
    v.actions.push("x");
    v.piiSpans[0].text = "changed";
    expect(input).toEqual(before);
  });
});

// LL-005: whatever reaches validate() comes from parseExtraction(); this documents why that matters.
describe("validate — needs parsed input (LL-005)", () => {
  it("throws on a raw answer with missing fields (parseExtraction must run first)", () => {
    expect(() => validate({} as Extraction, OCR, now, undefined, DE)).toThrow();
  });
});

// LL-008: an action that names an account number the letter doesn't contain is flagged.
describe("validate — actions (LL-008)", () => {
  const ocr = "Bitte überweisen Sie 55,08 Euro bis zum 15.12.2026 auf IBAN DE00 1234 5678 9012 3456 78.";
  it("flags an IBAN in an action that is not in the letter", () => {
    const v = validate(
      extraction({ actions: ["Pay 55.08 EUR to DE99 9999 9999 9999 9999 99", "Pay 55.08 EUR to DE00 1234 5678 9012 3456 78", "Keep the letter"] }),
      ocr,
      now, undefined, DE,
    );
    expect(v.actionChecks).toEqual([false, true, true]);
  });
});

// P-11. All letter text is fictional.
describe("checkLetterType", () => {
  const hints = DEFAULT_LETTER_TYPE_HINTS;
  it("accepts a type whose keyword is in the letter", () => {
    expect(checkLetterType("tax", "Finanzamt Musterstadt\nSteuerbescheid 2025", hints)).toBeNull();
  });
  it("flags a type contradicted by another type's keyword", () => {
    expect(checkLetterType("tax", "Ihre Krankenkasse bittet um eine Bescheinigung.", hints)).toEqual({
      suggested: "health_insurance",
      word: "Krankenkasse",
    });
    expect(checkLetterType("health_insurance", "Ihre Mieterhöhung zum 01.02.2027", hints)).toMatchObject({ suggested: "rent" });
  });
  it("doesn't flag a letter with no keywords at all, or a keyword inside a word", () => {
    expect(checkLetterType("tax", "Bitte melden Sie sich.", hints)).toBeNull();
    // a university letter is "other" and may ask for health insurance proof
    expect(checkLetterType("other", "Bitte reichen Sie den Nachweis Ihrer Krankenkasse ein.", hints)).toBeNull();
    expect(checkLetterType("tax", "Ihre Abgasuntersuchung", hints)).toBeNull(); // "Gas" not at a word start
    expect(checkLetterType("health_insurance", "Lange Gasse 4, Ihr Gastbeitrag", hints)).toBeNull(); // short keyword: whole word only
    expect(checkLetterType("residence_permit", "Landesamt für Einwanderung: Ihre Aufenthaltserlaubnis. Nachweis Ihrer Krankenkasse.", hints)).toBeNull();
  });
  it("is part of validate()", () => {
    expect(validate(extraction({ letterType: "tax" }), OCR, now, hints, DE).typeMismatch).toEqual(checkLetterType("tax", OCR, hints));
  });
});

// Sample 03 as Tesseract reads it (fictional): the date line shares a line with the recipient, the phrase is split.
it("calculates sample 03 from its OCR text", () => {
  const ocr =
    "Musterkasse Krankenversicherung\n\nMax Muster Hamburg, 20.11.2026\nMusterweg 1\n\n" +
    "Bitte reichen Sie die Bescheinigung innerhalb von 14 Tagen\n\nnach Datum dieses Schreibens bei uns ein.";
  const v = validate(
    extraction({ deadlines: [deadline("2026-12-05", "innerhalb von 14 Tagen nach Datum dieses Schreibens")] }),
    ocr,
    now, undefined, DE,
  );
  expect(v.deadlines[0]).toMatchObject({ dateIso: "2026-12-04", check: { ok: true }, calculated: { from: "letter" } });
  expect(v.receivedPeriods).toEqual([]);
});

it("shows a repeated 'within one month of receipt' period once", () => {
  const ocr = "Sie können innerhalb eines Monats nach Bekanntgabe Einspruch einlegen.\nRechtsbehelfsbelehrung: innerhalb eines Monats nach Bekanntgabe.";
  expect(validate(extraction({ deadlines: [] }), ocr, now, undefined, DE).receivedPeriods).toHaveLength(1);
});

// Audit: a typed received date outside the past year must not become a deadline that looks verified.
it("calculates a received-date deadline only from a date in the past year", () => {
  const period = { amount: 1, unit: "month" as const, span: { start: 0, end: 1 } };
  expect(deadlineFromReceived(period, "2026-11-20", now, DE)).toMatchObject({ dateIso: "2026-12-20", check: { ok: true } });
  for (const typo of ["2062-11-20", "0202-11-20", "2026-11-28", "2025-11-01", ""]) {
    expect(deadlineFromReceived(period, typo, now, DE), typo).toBeNull();
  }
});

// P-19: student letter types. All text is fictional.
describe("checkLetterType — student letter types", () => {
  const hints = DEFAULT_LETTER_TYPE_HINTS;
  it.each([
    ["university", "Hochschule Musterstadt, Studierendensekretariat: Rückmeldung für das Sommersemester. Bitte Nachweis Ihrer Krankenkasse."],
    ["bank", "Ihr Girokonto: neue Kontoführungsgebühren ab 01.02.2027."],
    ["debt_collection", "Muster Inkasso GmbH: Hauptforderung 120,00 € der Stadtwerke Musterstadt."],
    ["fine", "Anhörungsbogen zur Ordnungswidrigkeit: Verwarnungsgeld 35,00 €."],
    ["jobcenter", "Jobcenter Musterstadt: Ihr Antrag auf Bürgergeld."],
  ] as const)("accepts %s", (type, text) => expect(checkLetterType(type, text, hints)).toBeNull());

  it("flags an Inkasso letter typed as a utility bill, but not the Bankverbindung line", () => {
    expect(checkLetterType("utility", "Muster Inkasso GmbH fordert 120,00 €.", hints)).toMatchObject({ suggested: "debt_collection" });
    expect(checkLetterType("utility", "Stadtwerke Musterstadt. Bankverbindung: Sparkasse Musterstadt", hints)).toBeNull();
  });

  it("doesn't flag a student health insurance letter that asks for the enrolment certificate", () => {
    const text = "Musterkasse Krankenversicherung: bitte senden Sie Ihre Immatrikulationsbescheinigung.";
    expect(checkLetterType("health_insurance", text, hints)).toBeNull();
  });
});

// P-18. All letter text is fictional; the IBANs are well-known example numbers.
describe("redFlags", () => {
  it("finds nothing in an ordinary German office letter", () => {
    const text = "Finanzamt Musterstadt\nBitte überweisen Sie 120,00 EUR bis zum 15.01.2027 auf DE89 3704 0044 0532 0130 00.";
    expect(redFlags(text, DE)).toEqual([]);
  });
  it("flags a foreign IBAN by country code only, voucher payment and pressure wording", () => {
    const text =
      "Zahlen Sie innerhalb von 24 Stunden per Paysafecard oder auf GB29 NWBK 6016 1331 9268 19, sonst droht ein Haftbefehl.";
    expect(redFlags(text, DE)).toEqual([
      { kind: "foreign_iban", word: "GB" },
      { kind: "unusual_payment", word: "Paysafecard" },
      { kind: "pressure", word: "innerhalb von 24 Stunden" },
    ]);
  });
  it("is part of validate()", () => {
    const x = validate(extraction(), "Zahlung nur in Bitcoin.", undefined, undefined, DE);
    expect(x.redFlags).toEqual([{ kind: "unusual_payment", word: "Bitcoin" }]);
  });
});
