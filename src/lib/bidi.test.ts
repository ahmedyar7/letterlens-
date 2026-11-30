import { describe, expect, it } from "vitest";
import { splitLtrRuns } from "./bidi";

const runs = (text: string) => splitLtrRuns(text).filter((_, i) => i % 2 === 1);

describe("splitLtrRuns", () => {
  it("isolates spaced reference numbers, IBANs and phone numbers in Urdu text", () => {
    expect(runs("ادائیگی میں اپنا نمبر 512 345 678 لکھیں۔")).toEqual(["512 345 678"]);
    expect(runs("اکاؤنٹ DE00 1234 5678 9012 3456 78 پر")).toEqual(["DE00 1234 5678 9012 3456 78"]);
    expect(runs("اکاؤنٹ DEOO 1234 5678 9012 3456 78 پر")).toEqual(["DEOO 1234 5678 9012 3456 78"]);
    expect(runs("فون 0221 506100 یا +49 221 506100")).toEqual(["0221 506100", "+49 221 506100"]);
  });

  it("leaves list numbers, amounts, dates and single numbers alone", () => {
    expect(runs("1. 55,08 یورو 15.12.2026 تک ادا کریں۔\n2. رسید رکھیں")).toEqual([]);
    expect(runs("2 55,08 یورو")).toEqual([]);
    expect(runs("نمبر 512345678")).toEqual([]);
    expect(runs("EUR 55")).toEqual([]);
  });

  it("never loses or changes a character", () => {
    for (const text of ["", "512 345 678", "الف 512 345 678 ب DE00 1234 5678 ج", "کوئی نمبر نہیں"]) {
      expect(splitLtrRuns(text).join("")).toBe(text);
    }
  });
});
