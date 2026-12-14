import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import {
  buildChecklistInput,
  buildChecklistRequest,
  CHECKLIST_BAD_JSON,
  parseChecklist,
  restoreChecklistItems,
  type ChecklistInput,
} from "./checklist";
import { TEST_PROFILE } from "./testLetter";
import type { ValidatedExtraction } from "./validate";

// All data here is fictional.
const ok = { ok: true, reasons: [], span: null };

function extraction(overrides: Partial<ValidatedExtraction> = {}): ValidatedExtraction {
  return {
    letterType: "broadcast_fee",
    senderName: "MARKER_SENDER",
    summaryEn: "MARKER_SUMMARY",
    deadlines: [{ dateIso: "2026-12-15", what: "MARKER_WHAT", sourceQuote: "MARKER_DEADLINE_QUOTE", check: ok, daysLeft: 18 }],
    amounts: [{ value: 55.08, currency: "EUR", sourceQuote: "MARKER_AMOUNT_QUOTE", check: ok }],
    actions: ["MARKER_ACTION"],
    urgency: "high",
    piiSpans: [{ text: "MARKER_PII_SPAN", kind: "other" }],
    noDeadlineFound: false,
    receivedPeriods: [],
    country: "de",
    typeMismatch: null,
    countrySuggestion: null,
    redFlags: [],
    allOk: true,
    actionChecks: [],
    ...overrides,
  };
}

/** Every string leaf of an object with its path, e.g. ["deadlines.0.sourceQuote", "MARKER_DEADLINE_QUOTE"]. */
function stringLeaves(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => stringLeaves(v, `${path}.${i}`));
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => stringLeaves(v, path ? `${path}.${k}` : k));
  }
  return [];
}

const ALLOWED_FIELDS = [/^deadlines\.\d+\.what$/, /^actions\.\d+$/];

describe("buildChecklistInput — allow-list", () => {
  it("contains only the allowed fields: never quotes, summary, sender, piiSpans or the letter text", () => {
    const x = extraction();
    const letterText = "MARKER_LETTER_TEXT with MARKER_PII_SPAN inside";
    const input = buildChecklistInput(x, { profile: {}, piiSpans: x.piiSpans, text: letterText });

    const markers = [...stringLeaves(x), ["text", letterText] as [string, string]].filter(([, v]) => v.startsWith("MARKER_"));
    expect(markers.length).toBeGreaterThanOrEqual(8); // the test really covers every free-text field
    for (const [path, value] of markers) {
      const allowed = ALLOWED_FIELDS.some((re) => re.test(path));
      if (allowed) expect(input, `${path} should be included`).toContain(value);
      else expect(input, `${path} must never reach the checklist model`).not.toContain(value);
    }
  });

  it("includes the dates, amounts and actions", () => {
    const x = extraction({
      deadlines: [{ dateIso: "2026-12-15", what: "Pay the fee", sourceQuote: "q", check: ok, daysLeft: 18 }],
      amounts: [{ value: 40, currency: "EUR", sourceQuote: "q", check: ok }],
      actions: ["Pay online"],
    });
    const input = buildChecklistInput(x, { profile: {}, piiSpans: [], text: "" });
    expect(input).toContain("Broadcast fee (Rundfunkbeitrag)");
    expect(input).toContain("- 2026-12-15: Pay the fee");
    expect(input).toContain("- 40 EUR");
    expect(input).not.toContain("55.08"); // amounts were overridden: only the given ones appear
    expect(input).toContain("- Pay online");
  });

  it("marks unverified deadlines and drops a malformed date", () => {
    const x = extraction({
      deadlines: [
        { dateIso: "2026-12-04", what: "Send proof", sourceQuote: "q", check: { ok: false, reasons: ["date_not_in_quote"], span: null }, daysLeft: 7 },
        { dateIso: "Ayesha Khan", what: "Reply", sourceQuote: "q", check: { ok: false, reasons: ["date_unparseable"], span: null }, daysLeft: null },
      ],
    });
    const input = buildChecklistInput(x, { profile: {}, piiSpans: [], text: "" });
    expect(input).toContain("- 2026-12-04: Send proof (please verify)");
    expect(input).toContain("- unknown date: Reply (please verify)");
    expect(input).not.toContain("Ayesha");
  });
});

describe("buildChecklistInput — redaction", () => {
  it("replaces an IBAN and a reference number inside what / actions", () => {
    const x = extraction({
      deadlines: [{ dateIso: "2026-12-15", what: "Pay to IBAN DE00 1234 5678 9012 3456 78", sourceQuote: "q", check: ok, daysLeft: 18 }],
      actions: ["Quote Beitragsnummer 512 345 678 when paying"],
    });
    const input = buildChecklistInput(x, { profile: {}, piiSpans: [], text: "" });
    expect(input).toContain("[IBAN_1]");
    expect(input).toContain("Beitragsnummer [ID_1]");
    expect(input).not.toContain("DE00");
    expect(input).not.toContain("512 345 678");
  });

  it("replaces the profile name inside an action", () => {
    const x = extraction({ actions: ["Sign the form as Ayesha Khan"] });
    const input = buildChecklistInput(x, { profile: TEST_PROFILE, piiSpans: [], text: "" });
    expect(input).toMatch(/- Sign the form as \[NAME_\d+\]/);
    expect(input).not.toContain("Khan");
  });

  it("applies validated layer-2 spans from Gemini Nano", () => {
    const x = extraction({ actions: ["Bring the key for Zimmer B-12 Nord"] });
    const text = "Ihr Wohnheimplatz: Zimmer B-12 Nord, Studentenwerk.";
    const input = buildChecklistInput(x, { profile: {}, piiSpans: [{ text: "Zimmer B-12 Nord", kind: "other" }], text });
    expect(input).toMatch(/- Bring the key for \[ID_\d+\]/);
    expect(input).not.toContain("Studentenwerk"); // the letter text itself is never included
  });
});

describe("ChecklistInput type", () => {
  it("can't be a plain string (checked by tsc in npm run build)", () => {
    // runChecklist() only accepts ChecklistInput, so letter text can't reach the PREFER_ON_DEVICE model by mistake.
    // @ts-expect-error a plain string is not a ChecklistInput
    const notAllowed: ChecklistInput = "raw letter text";
    expect(typeof notAllowed).toBe("string");
  });
});

describe("parseChecklist", () => {
  it("trims items and caps them at 8", () => {
    const raw = JSON.stringify({ items: Array.from({ length: 10 }, (_, i) => `  Step ${i + 1}  `) });
    const items = parseChecklist(raw);
    expect(items).toHaveLength(8);
    expect(items[0]).toBe("Step 1");
  });

  it("shortens items to 140 characters and drops empty or non-string items", () => {
    const items = parseChecklist(JSON.stringify({ items: ["x".repeat(300), "", 42, " Pay "] }));
    expect(items).toEqual([`${"x".repeat(139)}…`, "Pay"]);
  });

  it("rejects bad answers with an error that contains no model output", () => {
    for (const raw of ["Sure! Ayesha Khan should pay", '{"items": "Ayesha"}', '{"items": []}', "null"]) {
      let err: unknown;
      try {
        parseChecklist(raw);
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toBe(CHECKLIST_BAD_JSON);
      expect((err as Error).message).not.toContain("Ayesha");
    }
  });
});

// Day 4 Part A, finding 8: checklist items are restored on the device instead of showing [ID_1].
describe("buildChecklistRequest + restoreChecklistItems", () => {
  const x = extraction({
    deadlines: [{ dateIso: "2026-12-15", what: "Pay to IBAN DE00 1234 5678 9012 3456 78", sourceQuote: "q", check: ok, daysLeft: 18 }],
    actions: ["Quote Beitragsnummer 512 345 678 when paying", "Sign as Ayesha Khan"],
  });
  const opts = { profile: TEST_PROFILE, piiSpans: [], text: "" };

  it("sends exactly the same input as buildChecklistInput", () => {
    expect(buildChecklistRequest(x, opts).input).toBe(buildChecklistInput(x, opts));
  });

  it("restores [ID_1], [IBAN_1] and [NAME_1] in the model's items", () => {
    const { input, map } = buildChecklistRequest(x, opts);
    expect(input).toContain("[ID_1]");
    expect(input).toContain("[NAME_1]");
    const modelItems = ["Transfer to [IBAN_1] by 15 Dec", "Write [ID_1] on the transfer", "Sign as [NAME_1]"];
    const r = restoreChecklistItems(modelItems, map);
    expect(r.items).toEqual([
      "Transfer to DE00 1234 5678 9012 3456 78 by 15 Dec",
      "Write 512 345 678 on the transfer",
      "Sign as Ayesha Khan",
    ]);
    expect(r.leftoverPlaceholders).toBe(false);
  });

  it("leaves unknown placeholders and reports them", () => {
    const { map } = buildChecklistRequest(x, opts);
    const r = restoreChecklistItems(["Call [PHONE_7]", "Pay [IBAN_1]"], map);
    expect(r.items[0]).toBe("Call [PHONE_7]");
    expect(r.items[1]).not.toContain("[IBAN_1]");
    expect(r.leftoverPlaceholders).toBe(true);
  });
});

// LL-006: Route B round trip. Layer 1 caught "Khan" only BY CONTEXT ("Frau Khan"). After the cloud answer is restored,
// "Reply to Khan" has no "Frau" in front; the checklist (PREFER_ON_DEVICE, may go to the cloud without asking) must
// still not send it.
describe("buildChecklistRequest — Route B round trip (LL-006)", () => {
  it("re-redacts values the first redaction caught by context", async () => {
    const { redact, spansFromMap } = await import("./redact");
    const { restoreExtraction } = await import("./analysis");
    const letter = "Sehr geehrte Frau Khan,\nbitte zahlen Sie bis zum 15.12.2026.\nFrau Khan, geb. Malik";
    const first = redact(letter, { pack: DE }); // no profile: the default on Route B
    expect(first.redacted).not.toContain("Khan");

    // What the cloud model answered, in placeholders, then restored on the device.
    const nameKey = Object.keys(first.map).find((k) => first.map[k] === "Khan")!;
    const maidenKey = Object.keys(first.map).find((k) => first.map[k] === "Malik")!;
    const cloud = extraction({
      deadlines: [{ dateIso: "2026-12-15", what: `Pay for ${nameKey}`, sourceQuote: "", check: ok, daysLeft: 18 }],
      actions: [`Reply to ${nameKey}`, `Mention your maiden name ${maidenKey}`],
      piiSpans: [],
    });
    const restored = restoreExtraction(cloud, first.map) as ValidatedExtraction;
    expect(restored.actions[0]).toBe("Reply to Khan");

    const { input } = buildChecklistRequest(restored, {
      profile: {},
      piiSpans: [],
      text: letter,
      knownSpans: spansFromMap(first.map),
    });
    expect(input).not.toContain("Khan");
    expect(input).not.toContain("Malik");
    expect(input).toContain("2026-12-15");
  });
});
