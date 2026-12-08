import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Reads source files, so it needs Node's types: type-checked by tsconfig.node.json (like privacy.invariants.test.ts).
// Parses DEADLINE_FIELDS from the source text, because that config can't import app modules.
describe("firestore.rules is in sync with DEADLINE_FIELDS (LL-003)", () => {
  it("lists every stored field in hasOnly()", () => {
    const quoted = (s: string, q: string) => [...s.matchAll(new RegExp(`${q}([a-zA-Z]+)${q}`, "g"))].map((m) => m[1]).sort();
    const rules = readFileSync("firestore.rules", "utf8");
    const hasOnly = /d\.keys\(\)\.hasOnly\(\[([^\]]*)\]/.exec(rules)?.[1] ?? "";
    const model = readFileSync("src/lib/deadlineModel.ts", "utf8");
    const fields = /DEADLINE_FIELDS = \[([^\]]*)\]/.exec(model)?.[1] ?? "";
    expect(quoted(fields, '"')).toContain("verified");
    expect(quoted(hasOnly, "'")).toEqual(quoted(fields, '"'));
  });
});

describe("firestore.rules is in sync with LETTER_TYPES (LL-013)", () => {
  it("accepts exactly the letter types in src/types.ts", () => {
    const quoted = (s: string, q: string) => [...s.matchAll(new RegExp(`${q}([a-z_]+)${q}`, "g"))].map((m) => m[1]).sort();
    const rules = readFileSync("firestore.rules", "utf8");
    const inRules = /d\.letterType in \[([^\]]*)\]/.exec(rules)?.[1] ?? "";
    const types = readFileSync("src/types.ts", "utf8");
    const declared = /LETTER_TYPES = \[([^\]]*)\]/.exec(types)?.[1] ?? "";
    expect(quoted(declared, '"').length).toBeGreaterThan(0);
    expect(quoted(inRules, "'")).toEqual(quoted(declared, '"'));
  });
});

describe("firestore.rules is in sync with COUNTRIES (plan.md step 2)", () => {
  it("accepts exactly the countries in src/types.ts", () => {
    const quoted = (s: string, q: string) => [...s.matchAll(new RegExp(`${q}([a-z]+)${q}`, "g"))].map((m) => m[1]).sort();
    const rules = readFileSync("firestore.rules", "utf8");
    const inRules = /d\.get\('country', 'de'\) in \[([^\]]*)\]/.exec(rules)?.[1] ?? "";
    const declared = /COUNTRIES = \[([^\]]*)\]/.exec(readFileSync("src/types.ts", "utf8"))?.[1] ?? "";
    expect(quoted(declared, '"')).toContain("de");
    expect(quoted(inRules, "'")).toEqual(quoted(declared, '"'));
  });
});
