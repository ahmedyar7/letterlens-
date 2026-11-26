import { describe, expect, it } from "vitest";
import { daysUntil, findGermanDates, formatDe, formatLong, parseIsoDate, relativeLabel, toIsoDate } from "./dates";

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

describe("findGermanDates", () => {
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
    expect(findGermanDates(text)).toEqual(expected);
  });

  it("returns dates in order of appearance, mixing formats", () => {
    expect(findGermanDates("bis 31. Januar 2027 antworten, gültig ab 01.02.2027")).toEqual(["2027-01-31", "2027-02-01"]);
    expect(findGermanDates("ab 01.02.2027, Antwort bis 31. Januar 2027")).toEqual(["2027-02-01", "2027-01-31"]);
  });

  it("ignores invalid dates", () => {
    expect(findGermanDates("am 31.02.2026 oder 30. Februar 2026")).toEqual([]);
  });

  it("finds nothing inside IBANs or reference numbers", () => {
    expect(findGermanDates("IBAN DE00 1234 5678 9012 3456 78, Nr. 512345678")).toEqual([]);
    expect(findGermanDates("Ref 1.15.12.2026 und 15.12.20261")).toEqual([]);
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
  ])("relativeLabel(%i)", (days, label) => {
    expect(relativeLabel(days)).toBe(label);
  });
});
