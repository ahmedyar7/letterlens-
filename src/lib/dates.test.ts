import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import { relative } from "./i18n";
import { addPeriod, easterSunday, publicHolidays, daysUntil, findDates, findLetterDate, findRelativePeriods, formatDe, formatLong, parseIsoDate, toIsoDate } from "./dates";

const now = new Date(2026, 10, 27); // 27 Nov 2026, local

describe("parseIsoDate / toIsoDate", () => {
  it("parses strict YYYY-MM-DD at local midnight", () => {
    const d = parseIsoDate("2026-12-15");
    expect(d).not.toBeNull();
    expect([d!.getFullYear(), d!.getMonth(), d!.getDate(), d!.getHours()]).toEqual([2026, 11, 15, 0]);
    expect(toIsoDate(d!)).toBe("2026-12-15");
  });

  it.each(["2026-02-30", "2026-1-5", "15.12.2026", "", "2026-13-01"])("rejects %j", (s) => {
    expect(parseIsoDate(s)).toBeNull();
  });
});

describe("findDates", () => {
  it.each([
    ["bis zum 15.12.2026", ["2026-12-15"]],
    ["ab 5.1.2027", ["2027-01-05"]],
    ["am 15.12.26", ["2026-12-15"]],
    ["bis 15. Dezember 2026", ["2026-12-15"]],
    ["ab 1. Februar 2027", ["2027-02-01"]],
    ["bis 15 Dezember 2026", ["2026-12-15"]],
    ["am 3. März 2027", ["2027-03-03"]],
    ["am 3. Maerz 2027", ["2027-03-03"]],
    ["am 7. Jan. 2027", ["2027-01-07"]],
    ["am 7. Feb. 2027", ["2027-02-07"]],
    ["bis 24. Dez. 2026", ["2026-12-24"]],
    ["am 2. JANUAR 2027", ["2027-01-02"]],
  ])("%s", (text, expected) => {
    expect(findDates(text, DE)).toEqual(expected);
  });

  it("returns dates in order of appearance, mixing formats", () => {
    expect(findDates("bis 31. Januar 2027 antworten, gültig ab 01.02.2027", DE)).toEqual(["2027-01-31", "2027-02-01"]);
    expect(findDates("ab 01.02.2027, Antwort bis 31. Januar 2027", DE)).toEqual(["2027-02-01", "2027-01-31"]);
  });

  it("ignores invalid dates", () => {
    expect(findDates("am 31.02.2026 oder 30. Februar 2026", DE)).toEqual([]);
  });

  it("finds nothing inside IBANs or reference numbers", () => {
    expect(findDates("IBAN DE00 1234 5678 9012 3456 78, Nr. 512345678", DE)).toEqual([]);
    expect(findDates("Ref 1.15.12.2026 und 15.12.20261", DE)).toEqual([]);
  });
});

describe("daysUntil / formatting", () => {
  it("counts calendar days", () => {
    expect(daysUntil("2026-12-15", now)).toBe(18);
    expect(daysUntil("2026-11-27", now)).toBe(0);
    expect(daysUntil("2026-11-24", now)).toBe(-3);
    expect(daysUntil("nope", now)).toBeNaN();
  });

  it("formats", () => {
    expect(formatDe("2026-12-15")).toBe("15.12.2026");
    expect(formatLong("2026-12-15")).toBe("Tue, 15 Dec 2026");
  });

  it.each([
    [0, "today"],
    [1, "tomorrow"],
    [12, "in 12 days"],
    [-1, "yesterday"],
    [-3, "3 days overdue"],
  ])("relative(en, %i)", (days, label) => {
    expect(relative("en", days)).toBe(label);
  });
});

// P-08. All letter text is fictional.
describe("findRelativePeriods", () => {
  const one = (text: string) => findRelativePeriods(text, DE).map(({ amount, unit, from }) => ({ amount, unit, from }));
  it.each([
    ["innerhalb von 14 Tagen nach Datum dieses Schreibens", 14, "day", "letter"],
    ["14 Tage nach Erhalt dieses Schreibens", 14, "day", "received"],
    ["innerhalb von l4 Tagen nach Zugang", 14, "day", "received"], // OCR: l for 1
    ["binnen zwei Wochen", 2, "week", "received"],
    ["innerhalb eines Monats nach Bekanntgabe", 1, "month", "received"],
    ["innerhalb von 30 Kalendertagen ab Rechnungsdatum", 30, "day", "letter"],
    ["innerhalb von 14 Tagen\n\nnach Datum dieses Schreibens", 14, "day", "letter"], // OCR of sample 03: split by a blank line
  ])("%s", (text, amount, unit, from) => {
    expect(one(text)).toEqual([{ amount, unit, from }]);
  });

  it.each(["Sie wohnen seit 3 Monaten hier.", "2 Wochen Urlaub", "5 Werktage Urlaub", "Zahlen Sie 14,00 Euro."])(
    "ignores %s",
    (text) => expect(findRelativePeriods(text, DE)).toEqual([]),
  );
});

describe("addPeriod", () => {
  it("adds days, weeks and months on the calendar", () => {
    expect(addPeriod("2026-11-25", { amount: 14, unit: "day" }, DE)).toBe("2026-12-09");
    expect(addPeriod("2026-12-25", { amount: 2, unit: "week" }, DE)).toBe("2027-01-08");
    expect(addPeriod("2027-01-31", { amount: 1, unit: "month" }, DE)).toBe("2027-02-28");
    expect(addPeriod("2026-02-30", { amount: 1, unit: "day" }, DE)).toBeNull();
  });
});

describe("findLetterDate", () => {
  it.each([
    ["Musterkasse\nVersichertennummer: K1\nDatum: 25.11.2026\nText vom 01.10.2026", "2026-11-25"],
    ["Klaus Beispiel\r\nMusterstadt, 20.11.2026\r\n", "2026-11-20"], // pasted text can have Windows line ends
    ["Berlin, den 3. Mai 2026", "2026-05-03"],
    ["Ihr Schreiben vom 01.10.2026 haben wir erhalten.", null],
  ])("%j", (text, iso) => expect(findLetterDate(text, DE)).toBe(iso));
});

describe("working days", () => {
  it("finds Werktage (Mon–Sat) and Arbeitstage (Mon–Fri)", () => {
    expect(findRelativePeriods("innerhalb von 5 Werktagen nach Zugang", DE)[0]).toMatchObject({ amount: 5, unit: "workday_sat", from: "received" });
    expect(findRelativePeriods("binnen 3 Arbeitstagen ab Datum dieses Schreibens", DE)[0]).toMatchObject({ amount: 3, unit: "workday", from: "letter" });
  });

  it("knows Easter, and the movable holidays that follow from it", () => {
    expect(toIsoDate(easterSunday(2026))).toBe("2026-04-05");
    expect(toIsoDate(easterSunday(2027))).toBe("2027-03-28");
    expect(toIsoDate(easterSunday(2038))).toBe("2038-04-25"); // latest possible date
    const de = publicHolidays(2027, DE);
    for (const d of ["2027-03-26", "2027-03-29", "2027-05-06", "2027-05-17", "2027-10-03"]) expect(de.has(d), d).toBe(true);
    expect(de.has("2027-12-24")).toBe(false); // not a nationwide holiday
  });

  it("counts working days past weekends and Easter", () => {
    // Wed 24.03.2027: Good Friday 26.03 and Easter Monday 29.03 don't count, nor do Saturday and Sunday
    expect(addPeriod("2027-03-24", { amount: 5, unit: "workday" }, DE)).toBe("2027-04-02");
    expect(addPeriod("2027-03-24", { amount: 5, unit: "workday_sat" }, DE)).toBe("2027-04-01"); // Saturday 27.03 counts
    // across Christmas and the new year: 24.12 is a working day in Germany, 25./26.12 and 1.1 are not
    expect(addPeriod("2026-12-23", { amount: 3, unit: "workday" }, DE)).toBe("2026-12-29");
    expect(addPeriod("2026-12-30", { amount: 2, unit: "workday" }, DE)).toBe("2027-01-04");
  });

  it("calendar periods stay unshifted: early, never late", () => {
    expect(addPeriod("2026-12-12", { amount: 14, unit: "day" }, DE)).toBe("2026-12-26"); // a holiday, not moved
  });
});
