import { describe, expect, it } from "vitest";
import { toUserError, tooMuchText } from "./analysis";
import { removedSummary } from "./labels";
import { MESSAGES, plural, relative, setUiLang, splitAt, translate, UI_LANGS, type MsgKey } from "./i18n";

const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n (P-21)", () => {
  it("every language has every key with the same {placeholders} and no empty text", () => {
    for (const { code } of UI_LANGS)
      for (const key of Object.keys(MESSAGES.en) as MsgKey[]) {
        expect(MESSAGES[code][key], `${code} ${key}`).toBeTruthy();
        expect(slots(MESSAGES[code][key]), `${code} ${key}`).toEqual(slots(MESSAGES.en[key]));
      }
  });

  it("fills placeholders, plurals and relative days", () => {
    expect(translate("en", "up.readPages", { n: 3 })).toContain("3");
    expect(plural("en", "period.day", 1)).toBe("1 day");
    expect(plural("en", "period.day", 14)).toBe("14 days");
    expect(relative("de", 0)).toBe(MESSAGES.de["rel.today"]);
    expect(relative("en", -2)).toBe(translate("en", "rel.overdue", { n: 2 }));
    expect(splitAt("From {name}.", "name")).toEqual(["From ", "."]);
  });

  it("removed summary keeps the English wording and translates", () => {
    const counts = { name: 1, address: 2, iban: 0, id: 0, email: 0, phone: 0, dob: 0 };
    expect(removedSummary(counts)).toBe("Removed: 1 name, 2 address lines");
    expect(removedSummary(counts, "de")).not.toBe(removedSummary(counts));
  });

  it("error messages follow the chosen language", () => {
    setUiLang("de");
    try {
      expect(toUserError(new Error("Timeout has expired.")).message).toBe(MESSAGES.de["err.timeout"]);
      expect(tooMuchText()).toContain("20.000");
    } finally {
      setUiLang("en");
    }
    expect(toUserError("weird").message).toBe("Something went wrong.");
  });
});

describe("five countries, not only Germany", () => {
  it("no interface text assumes the letter is German", () => {
    const en = Object.entries(MESSAGES.en).filter(([, v]) => /German (?:letter|reply)|outside Germany|German offices/i.test(v));
    expect(en).toEqual([]);
  });
  it("the foreign-IBAN warning names the letter's own country", () => {
    expect(translate("en", "rc.flag.foreign_iban", { w: "DE", country: "France" })).toBe(
      "It names a bank account outside France (IBAN starting with DE).",
    );
  });
});
