import { DE } from "@/lib/countries/de";
import { describe, expect, it } from "vitest";
import type { Extraction } from "@/types";
import {
  analysisReducer,
  decideRoute,
  restoreExtraction,
  EXTRACT_BAD_JSON,
  toOcrError,
  toUserError,
  type AnalysisResult,
  type AnalysisState,
} from "./analysis";
import { redact } from "./redact";
import { validate } from "./validate";

describe("decideRoute", () => {
  it.each([
    ["available", { route: "A" }],
    ["downloadable", { route: "consent", reason: "downloadable" }],
    ["downloading", { route: "consent", reason: "downloading" }],
    ["unavailable", { route: "consent", reason: "unavailable" }],
    [undefined, { route: "consent", reason: "unavailable" }],
  ] as const)("%s", (status, expected) => {
    expect(decideRoute(status)).toEqual(expected);
  });
});

describe("restoreExtraction", () => {
  const map = { "[NAME_1]": "Ayesha Khan", "[ID_1]": "512 345 678", "[IBAN_1]": "DE00 1234 5678 9012 3456 78" };
  const cloud: Extraction = {
    letterType: "broadcast_fee",
    senderName: "Beitragsservice",
    summaryEn: "[NAME_1] must pay the fee for [ID_1].",
    deadlines: [{ dateIso: "2026-12-15", what: "Pay for [ID_1]", sourceQuote: "Beitragsnummer [ID_1] bis zum 15.12.2026" }],
    amounts: [{ value: 55.08, currency: "EUR", sourceQuote: "55,08 Euro auf [IBAN_1]" }],
    actions: ["Transfer to [IBAN_1]", "Keep [ID_1]"],
    urgency: "high",
    piiSpans: [{ text: "[NAME_1]", kind: "name" }],
  };

  it("restores every string field, leaves numbers and enums alone, does not mutate", () => {
    const before = structuredClone(cloud);
    const r = restoreExtraction(cloud, map);
    expect(r.summaryEn).toBe("Ayesha Khan must pay the fee for 512 345 678.");
    expect(r.deadlines[0].sourceQuote).toBe("Beitragsnummer 512 345 678 bis zum 15.12.2026");
    expect(r.deadlines[0].what).toBe("Pay for 512 345 678");
    expect(r.amounts[0].sourceQuote).toBe("55,08 Euro auf DE00 1234 5678 9012 3456 78");
    expect(r.actions).toEqual(["Transfer to DE00 1234 5678 9012 3456 78", "Keep 512 345 678"]);
    expect(r.piiSpans[0]).toEqual({ text: "Ayesha Khan", kind: "name" });
    expect(r.amounts[0].value).toBe(55.08);
    expect(r.letterType).toBe("broadcast_fee");
    expect(cloud).toEqual(before);
    expect(r.deadlines).not.toBe(cloud.deadlines);
  });

  it("makes cloud quotes validate against the original text (finding 2)", () => {
    const original = "Beitragsnummer 512 345 678\nBitte zahlen Sie bis zum 15.12.2026.";
    const { redacted, map: m } = redact(original, { pack: DE });
    expect(redacted).toContain("[ID_1]");
    const fromCloud: Extraction = {
      ...cloud,
      deadlines: [{ dateIso: "2026-12-15", what: "Pay", sourceQuote: "bis zum 15.12.2026" }],
      amounts: [],
      summaryEn: "Pay for [ID_1].",
    };
    const v = validate(restoreExtraction(fromCloud, m), original, new Date(2026, 10, 27), undefined, DE);
    expect(v.deadlines[0].check.ok).toBe(true);
    expect(v.summaryEn).toBe("Pay for 512 345 678.");
  });
});

describe("analysisReducer", () => {
  const extracting: AnalysisState = { phase: "extracting", runId: 2, route: "A", startedAt: 0 };
  const consent: AnalysisState = {
    phase: "needs_consent",
    runId: 3,
    reason: "unavailable",
    inputKind: "text",
    text: "t",
    redactedText: "t",
    counts: { name: 0, address: 0, iban: 0, id: 0, email: 0, phone: 0, dob: 0 },
  };

  it("start → reading with the new runId", () => {
    expect(analysisReducer({ phase: "idle" }, { type: "start", runId: 1 })).toEqual({ phase: "reading", runId: 1, progress: null });
  });

  it("ignores actions from a stale run", () => {
    const stale = { type: "error", runId: 1, message: "x", retryable: true } as const;
    expect(analysisReducer(extracting, stale)).toBe(extracting);
    expect(analysisReducer({ phase: "idle" }, stale)).toEqual({ phase: "idle" });
    const done = { type: "done", runId: 1, result: {} as AnalysisResult } as const;
    expect(analysisReducer(extracting, done)).toBe(extracting);
  });

  it("ignores approve / cancel outside needs_consent", () => {
    expect(analysisReducer(extracting, { type: "approve", runId: 2, startedAt: 5 })).toBe(extracting);
    expect(analysisReducer(extracting, { type: "cancel", runId: 2 })).toBe(extracting);
  });

  it("approve → extracting B; cancel → idle", () => {
    expect(analysisReducer(consent, { type: "approve", runId: 3, startedAt: 5 })).toEqual({
      phase: "extracting",
      runId: 3,
      route: "B",
      startedAt: 5,
    });
    expect(analysisReducer(consent, { type: "cancel", runId: 3 })).toEqual({ phase: "idle" });
    expect(analysisReducer(consent, { type: "approve", runId: 2, startedAt: 5 })).toBe(consent);
  });

  it("progress only applies while reading", () => {
    const reading: AnalysisState = { phase: "reading", runId: 4, progress: null };
    expect(analysisReducer(reading, { type: "progress", runId: 4, progress: 0.5 })).toEqual({ ...reading, progress: 0.5 });
    expect(analysisReducer(extracting, { type: "progress", runId: 2, progress: 0.5 })).toBe(extracting);
  });

  it("reset → idle", () => {
    expect(analysisReducer(consent, { type: "reset" })).toEqual({ phase: "idle" });
  });
});

describe("toUserError", () => {
  it("maps quota / 429", () => {
    const e = Object.assign(new Error("[429] Resource exhausted"), { customErrorData: { status: 429 } });
    expect(toUserError(e)).toEqual({ message: "The cloud model is busy. Try again in a minute.", retryable: true });
  });

  it("maps App Check / 403: names the debug token on the dev server, reload in production", () => {
    const e = { code: "appCheck/fetch-status-error", message: "403" };
    expect(toUserError(e, false).message).toMatch(/^Security check failed\. Reload the page/);
    expect(toUserError(e, false).retryable).toBe(false);
    expect(toUserError(e, true).message).toMatch(/debug token isn't registered/);
    expect(toUserError(e, true).retryable).toBe(true);
  });

  // The AI SDK reports EVERY failed HTTP answer with the code "fetch-error" (Day 5: it was shown as "You're offline").
  const aiError = (status: number) =>
    Object.assign(new Error(`AI: Error fetching from https://example.test/m:generateContent: [${status} X] … (AI/fetch-error)`), {
      code: "fetch-error",
      customErrorData: { status },
    });

  it("never calls a server answer offline", () => {
    for (const status of [400, 401, 403, 404, 429, 500, 503]) {
      expect(toUserError(aiError(status), false).message, String(status)).not.toMatch(/offline/i);
    }
    expect(toUserError(aiError(401), false).message).toMatch(/^Security check failed/);
    expect(toUserError(aiError(404)).message).toBe("This Gemini model isn't available right now. Try again later.");
    expect(toUserError(aiError(429)).message).toBe("The cloud model is busy. Try again in a minute.");
    expect(toUserError(aiError(503))).toEqual({ message: "Gemini is overloaded right now. Try again in a moment.", retryable: true });
  });

  it("treats App Check's own network failure as a connection problem", () => {
    expect(toUserError({ code: "appCheck/fetch-network-error", message: "AppCheck: Fetch failed to connect to a network." }, false).message).toBe(
      "You're offline. Cloud mode needs internet.",
    );
  });

  it("matches status numbers in the text as whole words only", () => {
    expect(toUserError(new Error("failed with 429"), false).message).toMatch(/busy/);
    expect(toUserError(new Error("failed with 403"), false).message).toMatch(/^Security check failed/);
    expect(toUserError(new Error("project 94031 and 14290"), false).message).toBe("Something went wrong.");
  });

  it("maps a timeout and a blocked answer", () => {
    expect(toUserError(Object.assign(new Error("Timeout has expired."), { name: "AbortError" })).message).toMatch(/took too long/);
    expect(toUserError(Object.assign(new Error("Text not available. Candidate was blocked"), { code: "response-error" })).message).toMatch(/couldn't answer/);
  });

  it("maps NotSupportedError", () => {
    const e = new Error("unsupported");
    e.name = "NotSupportedError";
    expect(toUserError(e).message).toBe("The private model can't handle this text.");
  });

  it("maps network errors", () => {
    expect(toUserError(new TypeError("Failed to fetch")).message).toBe("You're offline. Cloud mode needs internet.");
  });

  it("falls back for unknown errors and never echoes the message", () => {
    const r = toUserError(new Error("Model did not return valid JSON: Ayesha Khan …"));
    expect(r).toEqual({ message: "Something went wrong.", retryable: true });
    expect(toUserError("weird").message).toBe("Something went wrong.");
    expect(toUserError(null).message).toBe("Something went wrong.");
  });
});

// Day 4 (D4.2): fixed, specific messages; never the model output or the letter.
describe("error messages (Day 4)", () => {
  it("maps an unreadable model answer to a retryable message without echoing it", () => {
    const r = toUserError(new Error(EXTRACT_BAD_JSON));
    expect(r).toEqual({ message: "The answer came back in a format we couldn't read. Try again.", retryable: true });
  });

  it("never calls an OCR failure a cloud problem", () => {
    expect(toOcrError(true).message).not.toMatch(/cloud/i);
    expect(toOcrError(false).message).toMatch(/first time/);
    expect(toOcrError(false).retryable).toBe(true);
  });
});

// LL-016: a Firestore rules rejection is not an App Check / ad-blocker problem.
describe("toUserError — Firestore permission-denied (LL-016)", () => {
  it("doesn't blame App Check or ad blockers for a Firestore rules rejection", () => {
    const e = { name: "FirebaseError", code: "permission-denied", message: "Missing or insufficient permissions." };
    const out = toUserError(e, false);
    expect(out.message).not.toMatch(/ad or script blockers|App Check/i);
    expect(out.message).toMatch(/couldn't be saved|wasn't allowed/i);
  });

  it("still treats App Check failures as a security check", () => {
    expect(toUserError({ code: "appCheck/fetch-status-error", message: "403" }, false).message).toMatch(/Security check failed/);
  });
});
