import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import type { Extraction } from "@/types";
import { deadlineId, DEADLINE_FIELDS, noonUtcMillis, storedToEvent, toDeadlineData, type DeadlineData } from "./deadlineModel";
import { validate } from "./validate";

const OCR = "Beitragsnummer 512 345 678. Bitte zahlen Sie 55,08 Euro bis zum 15.12.2026 auf DE00 1234 5678 9012 3456 78.";
const now = new Date(2026, 10, 27);

function validated(over: Partial<Extraction> = {}) {
  return validate(
    {
      letterType: "broadcast_fee",
      senderName: "  ARD ZDF Deutschlandradio Beitragsservice ",
      summaryEn: "SECRET SUMMARY for Ayesha Khan",
      deadlines: [{ dateIso: "2026-12-15", what: "Pay the broadcast fee", sourceQuote: "bis zum 15.12.2026" }],
      amounts: [{ value: 55.08, currency: "Euro", sourceQuote: "55,08 Euro" }],
      actions: ["Pay 55.08 EUR"],
      urgency: "high",
      piiSpans: [{ text: "Ayesha Khan", kind: "name" }],
      ...over,
    },
    OCR,
    now, undefined, DE,
  );
}

describe("toDeadlineData", () => {
  it("outputs exactly the allow-listed fields (minus the two timestamps)", () => {
    const x = validated();
    const data = toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" });
    const allowed = DEADLINE_FIELDS.filter((f) => f !== "dueDate" && f !== "createdAt");
    expect(Object.keys(data).sort()).toEqual([...allowed].sort());
    expect(data).toEqual({
      title: "Pay the broadcast fee — ARD ZDF Deutschlandradio Beitragsservice",
      letterType: "broadcast_fee",
      senderName: "ARD ZDF Deutschlandradio Beitragsservice",
      dueDateIso: "2026-12-15",
      amount: { value: 55.08, currency: "EUR" },
      status: "open",
      inferenceSource: "on_device",
      verified: true,
      country: "de",
    });
    const json = JSON.stringify(data);
    for (const leak of ["SECRET", "bis zum", "Ayesha", "Pay 55.08"]) expect(json).not.toContain(leak);
  });

  it("never lets an IBAN or reference number reach the title", () => {
    const x = validated({
      deadlines: [{ dateIso: "2026-12-15", what: "Pay Beitragsnummer 512 345 678 to DE00 1234 5678 9012 3456 78", sourceQuote: "bis zum 15.12.2026" }],
    });
    const { title } = toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "in_cloud" });
    expect(title).not.toContain("512 345 678");
    expect(title).not.toContain("DE00");
    expect(title).toContain("[ID_1]");
  });

  it("redacts the profile name in the sender", () => {
    const x = validated({ senderName: "Hausverwaltung für Ayesha Khan" });
    const data = toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device", profile: { fullName: "Ayesha Khan" } });
    expect(data.senderName).not.toContain("Khan");
  });

  it("uses null when there are no positive amounts", () => {
    const x = validated({ amounts: [] });
    expect(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" }).amount).toBeNull();
  });
});

describe("deadlineId", () => {
  it("is stable for equal input and differs for a different date", () => {
    const x = validated();
    const a = toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" });
    const b = toDeadlineData({ deadline: x.deadlines[0], extraction: validated(), source: "in_cloud" });
    expect(deadlineId(a)).toBe(deadlineId(b));
    expect(deadlineId(a)).toMatch(/^2026-12-15_broadcast_fee_[0-9a-f]{8}$/);
    expect(deadlineId({ ...a, dueDateIso: "2026-12-16" })).not.toBe(deadlineId(a));
  });

  // Audit 3: the title is worded by the model and changes between reads; it made a second copy.
  it("ignores the title and sender formatting, but not the sender or amount", () => {
    const x = validated();
    const a = toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" });
    const first: DeadlineData = { ...a, title: "Pay fee" };
    const reread: DeadlineData = { ...a, title: "Pay the fee" };
    expect(deadlineId(reread)).toBe(deadlineId(first));
    expect(deadlineId({ ...a, senderName: "ARD ZDF, Beitragsservice" })).toBe(deadlineId({ ...a, senderName: "ard zdf beitragsservice" }));
    expect(deadlineId({ ...a, senderName: "Stadtwerke" })).not.toBe(deadlineId({ ...a, senderName: "Finanzamt" }));
    expect(deadlineId({ ...a, amount: { value: 55.08, currency: "EUR" } })).not.toBe(deadlineId({ ...a, amount: null }));
  });
});

describe("helpers", () => {
  it("noonUtcMillis is 12:00 UTC of the day", () => {
    expect(new Date(noonUtcMillis("2026-12-15")).toISOString()).toBe("2026-12-15T12:00:00.000Z");
  });

  it("storedToEvent uses only stored metadata", () => {
    const x = validated();
    const e = storedToEvent(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" }));
    expect(e.dateIso).toBe("2026-12-15");
    expect(e.description).toContain("55,08");
    expect(e.description).not.toContain("bis zum");
  });
});

describe("toDeadlineData — sender name policy (LL-007)", () => {
  it("stores the letter-type label, not a private landlord's name", () => {
    const x = validated({ senderName: "Klaus Beispiel", letterType: "rent" });
    const data = toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" });
    expect(data.senderName).toBe("Rent (Miete)");
    expect(data.title).not.toContain("Klaus");
  });
});

// LL-003: an unverified date may be saved (after the user confirms it), but it stays marked as unverified.
describe("toDeadlineData — verification (LL-003)", () => {
  it("stores verified: false for a deadline that failed validation", () => {
    const x = validated({ deadlines: [{ dateIso: "2026-12-16", what: "Pay", sourceQuote: "bis zum 15.12.2026" }] });
    expect(x.deadlines[0].check.ok).toBe(false);
    expect(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "in_cloud" }).verified).toBe(false);
  });

  it("only stores an amount that passed validation", () => {
    const x = validated({
      amounts: [
        { value: 99.99, currency: "EUR", sourceQuote: "not in the letter at all" },
        { value: 55.08, currency: "Euro", sourceQuote: "55,08 Euro" },
      ],
    });
    expect(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" }).amount).toEqual({ value: 55.08, currency: "EUR" });
  });

  it("stores no amount when none passed validation", () => {
    const x = validated({ amounts: [{ value: 99.99, currency: "EUR", sourceQuote: "not in the letter at all" }] });
    expect(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" }).amount).toBeNull();
  });

  it("marks an unverified saved deadline in the calendar event", () => {
    const x = validated({ deadlines: [{ dateIso: "2026-12-16", what: "Pay", sourceQuote: "bis zum 15.12.2026" }] });
    const e = storedToEvent(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "in_cloud" }));
    expect(e.title).toMatch(/^Please verify: /);
    expect(e.description).toMatch(/Please verify this date against the letter/);
  });

  it("does not mark a verified one", () => {
    const x = validated();
    const e = storedToEvent(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" }));
    expect(e.title).not.toMatch(/verify/i);
  });
});

// LL-016: a currency the rules reject (> 10 chars) can't be produced any more.
describe("toDeadlineData — currency (LL-016)", () => {
  it("never stores an unrecognised currency string", () => {
    const x = validated({ amounts: [{ value: 55.08, currency: "Euro brutto inkl.", sourceQuote: "55,08 Euro" }] });
    expect(toDeadlineData({ deadline: x.deadlines[0], extraction: x, source: "on_device" }).amount).toBeNull();
  });
});
