import { describe, expect, it } from "vitest";
import { formatAmount, removedSummary } from "./labels";

const zero = { name: 0, address: 0, iban: 0, id: 0, email: 0, phone: 0, dob: 0 };

describe("removedSummary", () => {
  it("lists non-zero counts with plurals", () => {
    expect(removedSummary({ ...zero, name: 1, address: 2, iban: 1, id: 2 })).toBe(
      "Removed: 1 name, 2 address lines, 1 IBAN, 2 reference numbers",
    );
  });

  it("names dates of birth (Day 4)", () => {
    expect(removedSummary({ ...zero, name: 2, dob: 1 })).toBe("Removed: 2 names, 1 date of birth");
  });

  it("returns null when nothing was removed", () => {
    expect(removedSummary(zero)).toBeNull();
  });
});

describe("formatAmount", () => {
  it("formats EUR in German notation", () => {
    expect(formatAmount(55.08, "Euro").replace(/\s/g, " ")).toBe("55,08 €");
    expect(formatAmount(5, "USD")).toBe("5 USD");
  });
});
