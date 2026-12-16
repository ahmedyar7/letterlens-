// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Extraction, ExtractionResult } from "@/types";

// LL-010: the consent / run state machine. Models, Nano and OCR are mocked: nothing is sent anywhere.
const { extractInCloudRoute, extractOnDeviceRoute, nanoStatus } = vi.hoisted(() => ({
  extractInCloudRoute: vi.fn<(text: string) => Promise<ExtractionResult>>(),
  extractOnDeviceRoute: vi.fn<(text: string) => Promise<ExtractionResult>>(),
  nanoStatus: vi.fn<() => Promise<string>>(),
}));
vi.mock("@/lib/extract", () => ({ extractInCloudRoute, extractOnDeviceRoute }));
vi.mock("@/lib/nano", () => ({ nanoStatus }));
vi.mock("@/lib/ocr", () => ({ runOcrPages: vi.fn(), cancelOcr: vi.fn(async () => {}) }));

import { EXTRACT_BAD_JSON, MAX_INPUT_CHARS } from "@/lib/analysis";
import { cancelOcr, runOcrPages } from "@/lib/ocr";
import { clearProfile, setProfile } from "@/lib/profile";
import { resetSessionConsent } from "@/lib/sessionConsent";
import { useLetterAnalysis } from "./useLetterAnalysis";
import { DE } from "@/lib/countries/de";

// Fictional letter. No Settings profile: "Khan" is only caught by context ("Frau Khan").
const LETTER = "Sehr geehrte Frau Khan,\nbitte zahlen Sie 55,08 Euro bis zum 15.12.2026.\nKundennummer: 12345678\nMit freundlichen Grüßen";
const TEXT_INPUT = { kind: "text" as const, text: LETTER };

function answer(summaryEn = "A payment reminder."): ExtractionResult {
  const data: Extraction = {
    letterType: "utility",
    senderName: "Stadtwerke Musterstadt GmbH",
    summaryEn,
    deadlines: [{ dateIso: "2026-12-15", what: "Pay", sourceQuote: "bis zum 15.12.2026" }],
    amounts: [{ value: 55.08, currency: "EUR", sourceQuote: "55,08 Euro" }],
    actions: ["Pay 55.08 EUR"],
    urgency: "medium",
    piiSpans: [],
  };
  return { data, source: "in_cloud", ms: 5 };
}

/** A promise the test resolves by hand, to control the order of answers. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetSessionConsent();
  clearProfile();
  nanoStatus.mockResolvedValue("unavailable");
  extractInCloudRoute.mockResolvedValue(answer());
});
afterEach(() => vi.restoreAllMocks());

async function toConsent(input = TEXT_INPUT) {
  const hook = renderHook(() => useLetterAnalysis());
  act(() => hook.result.current.analyze(input));
  await waitFor(() => expect(hook.result.current.state.phase).toBe("needs_consent"));
  return hook;
}

describe("useLetterAnalysis — Route B consent (LL-010)", () => {
  it("asks first: nothing is sent before approval, and the dialog shows redacted text", async () => {
    const { result } = await toConsent();
    expect(extractInCloudRoute).not.toHaveBeenCalled();
    const s = result.current.state;
    if (s.phase !== "needs_consent") throw new Error("unreachable");
    expect(s.reason).toBe("unavailable");
    expect(s.redactedText).not.toContain("Khan");
    expect(s.redactedText).not.toContain("12345678");
  });

  it("sends exactly the redacted text once after approval and restores the answer on the device", async () => {
    extractInCloudRoute.mockImplementation(async (sent) => {
      const ph = /\[NAME_\d+\]/.exec(sent)?.[0] ?? "";
      return answer(`A reminder for ${ph}.`);
    });
    const { result } = await toConsent();
    act(() => result.current.approveCloud());
    await waitFor(() => expect(result.current.state.phase).toBe("done"));

    expect(extractInCloudRoute).toHaveBeenCalledTimes(1);
    const sent = extractInCloudRoute.mock.calls[0][0];
    expect(sent).not.toContain("Khan");
    expect(sent).not.toBe(LETTER);
    const s = result.current.state;
    if (s.phase !== "done") throw new Error("unreachable");
    expect(s.result.extraction.summaryEn).toBe("A reminder for Khan.");
    expect(s.result.route).toBe("B");
    expect(s.result.knownSpans.map((k) => k.text)).toContain("Khan");
  });

  it("a second approve click doesn't send a second request", async () => {
    const { result } = await toConsent();
    act(() => {
      result.current.approveCloud();
      result.current.approveCloud();
    });
    await waitFor(() => expect(result.current.state.phase).toBe("done"));
    expect(extractInCloudRoute).toHaveBeenCalledTimes(1);
  });

  it("approve after cancel sends nothing", async () => {
    const { result } = await toConsent();
    act(() => result.current.cancel());
    act(() => result.current.approveCloud());
    expect(result.current.state.phase).toBe("idle");
    expect(extractInCloudRoute).not.toHaveBeenCalled();
  });

  it("ignores the answer of an older run", async () => {
    const first = deferred<ExtractionResult>();
    extractInCloudRoute.mockReturnValueOnce(first.promise);
    const { result } = await toConsent();
    act(() => result.current.approveCloud());
    await waitFor(() => expect(result.current.state.phase).toBe("extracting"));

    // The user starts another letter while the first is still in the cloud.
    act(() => result.current.analyze({ kind: "text", text: `${LETTER}\nZweiter Brief.` }));
    await waitFor(() => expect(result.current.state.phase).toBe("needs_consent"));
    await act(async () => first.resolve(answer("OLD ANSWER")));
    expect(result.current.state.phase).toBe("needs_consent");
  });

  it("a malformed model answer ends in an error, not a stuck spinner (LL-005)", async () => {
    extractInCloudRoute.mockRejectedValueOnce(new Error(EXTRACT_BAD_JSON));
    const { result } = await toConsent();
    act(() => result.current.approveCloud());
    await waitFor(() => expect(result.current.state.phase).toBe("error"));
  });
});

describe("useLetterAnalysis — Route A (LL-010)", () => {
  it("sends the raw letter only to the on-device route", async () => {
    nanoStatus.mockResolvedValue("available");
    extractOnDeviceRoute.mockResolvedValue({ ...answer(), source: "on_device" });
    const { result } = renderHook(() => useLetterAnalysis());
    act(() => result.current.analyze(TEXT_INPUT));
    await waitFor(() => expect(result.current.state.phase).toBe("done"));
    expect(extractOnDeviceRoute).toHaveBeenCalledWith(LETTER, DE);
    expect(extractInCloudRoute).not.toHaveBeenCalled();
  });

  it("an on-device failure asks the user and never falls back to the cloud by itself", async () => {
    nanoStatus.mockResolvedValue("available");
    extractOnDeviceRoute.mockRejectedValue(new Error("ON_DEVICE_UNAVAILABLE"));
    const { result } = await toConsent();
    const s = result.current.state;
    if (s.phase !== "needs_consent") throw new Error("unreachable");
    expect(s.reason).toBe("device_error");
    expect(extractInCloudRoute).not.toHaveBeenCalled();
  });
});

describe("useLetterAnalysis — don't ask again (LL-004)", () => {
  it("skips the dialog for the next letter only with the same profile, and still sends redacted text", async () => {
    setProfile({ fullName: "Ayesha Khan", address: "Leopoldstraße 112\n80802 München" });
    const { result } = await toConsent();
    act(() => result.current.approveCloud({ rememberForSession: true }));
    await waitFor(() => expect(result.current.state.phase).toBe("done"));

    act(() => result.current.analyze({ kind: "text", text: `${LETTER}\nAyesha Khan` }));
    await waitFor(() => expect(extractInCloudRoute).toHaveBeenCalledTimes(2));
    expect(extractInCloudRoute.mock.calls[1][0]).not.toContain("Khan");
    expect(result.current.autoSent).not.toBeNull();
  });

  it("asks again after the profile changed", async () => {
    setProfile({ fullName: "Ayesha Khan" });
    const { result } = await toConsent();
    act(() => result.current.approveCloud({ rememberForSession: true }));
    await waitFor(() => expect(result.current.state.phase).toBe("done"));

    setProfile({ fullName: "Ayesha Malik" });
    act(() => result.current.analyze(TEXT_INPUT));
    await waitFor(() => expect(result.current.state.phase).toBe("needs_consent"));
    expect(extractInCloudRoute).toHaveBeenCalledTimes(1);
  });

  it("never skips the dialog for an on-device failure", async () => {
    setProfile({ fullName: "Ayesha Khan" });
    const { result } = await toConsent();
    act(() => result.current.approveCloud({ rememberForSession: true }));
    await waitFor(() => expect(result.current.state.phase).toBe("done"));

    nanoStatus.mockResolvedValue("available");
    extractOnDeviceRoute.mockRejectedValue(new Error("boom"));
    act(() => result.current.analyze(TEXT_INPUT));
    await waitFor(() => expect(result.current.state.phase).toBe("needs_consent"));
    expect(extractInCloudRoute).toHaveBeenCalledTimes(1);
  });
});

// LL-009: a huge paste is refused before any model (or validation) runs.
describe("useLetterAnalysis — input size (LL-009)", () => {
  it("refuses text over MAX_INPUT_CHARS with a clear message and sends nothing", async () => {
    const { result } = renderHook(() => useLetterAnalysis());
    act(() => result.current.analyze({ kind: "text", text: `${LETTER}\n${"x".repeat(MAX_INPUT_CHARS)}` }));
    await waitFor(() => expect(result.current.state.phase).toBe("error"));
    const s = result.current.state;
    if (s.phase !== "error") throw new Error("unreachable");
    expect(s.message).toMatch(/too long/i);
    expect(nanoStatus).not.toHaveBeenCalled();
    expect(extractInCloudRoute).not.toHaveBeenCalled();
    expect(extractOnDeviceRoute).not.toHaveBeenCalled();
  });
});

// LL-017: resetting while reading stops OCR.
describe("useLetterAnalysis — reset during OCR (LL-017)", () => {
  it("cancels the running OCR", async () => {
    vi.mocked(runOcrPages).mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useLetterAnalysis());
    act(() => result.current.analyze({ kind: "image", images: [new Blob(["x"])] }));
    await waitFor(() => expect(runOcrPages).toHaveBeenCalled());
    act(() => result.current.reset());
    expect(cancelOcr).toHaveBeenCalledTimes(1);
  });

  it("doesn't touch OCR when resetting a finished run", async () => {
    const { result } = await toConsent();
    act(() => result.current.reset());
    expect(cancelOcr).not.toHaveBeenCalled();
  });
});
