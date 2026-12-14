// @vitest-environment jsdom
import { DE } from "@/lib/countries/de";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// LL-010: Explain more needs its own approval for every request, and only sends what was previewed.
const { generateContent, deviceGenerate, nano } = vi.hoisted(() => ({
  generateContent: vi.fn(),
  deviceGenerate: vi.fn(),
  nano: { status: "unavailable" as string, ready: true },
}));
vi.mock("@/lib/models", () => ({ makeExplainModel: () => ({ generateContent }), getExplainOnDevice: () => ({ generateContent: deviceGenerate }) }));
vi.mock("@/lib/nano", () => ({
  assertOnDeviceReady: async () => {
    if (!nano.ready) throw new Error("ON_DEVICE_UNAVAILABLE: unavailable");
  },
}));
vi.mock("@/hooks/useNano", () => ({ getNanoStatus: () => nano.status }));
vi.mock("@/lib/firebase", () => ({ isAppCheckStalled: () => false }));

import type { AnalysisResult } from "@/lib/analysis";
import { clearProfile } from "@/lib/profile";
import { resetSessionConsent } from "@/lib/sessionConsent";
import { validate } from "@/lib/validate";
import { useExplain } from "./useExplain";

// Fictional letter.
const LETTER = "Sehr geehrte Frau Khan,\nbitte zahlen Sie 55,08 Euro bis zum 15.12.2026.\nKundennummer: 12345678";

const RESULT: AnalysisResult = {
  input: { kind: "text" },
  text: LETTER,
  ocrConfidence: null,
  route: "B",
  source: "in_cloud",
  sourceMismatch: false,
  ms: { ocr: null, model: 1 },
  extraction: validate(
    {
      letterType: "utility",
      senderName: "Stadtwerke",
      summaryEn: "",
      deadlines: [],
      amounts: [{ value: 55.08, currency: "EUR", sourceQuote: "55,08 Euro" }],
      actions: [],
      urgency: "medium",
      piiSpans: [],
    },
    LETTER, undefined, undefined, DE,
  ),
  piiSpans: [],
  redactionCounts: null,
  truncated: false,
  knownSpans: [],
};

const sentText = () => String(generateContent.mock.calls.at(-1)?.[0] ?? "");

beforeEach(() => {
  generateContent.mockReset();
  generateContent.mockImplementation(async (prompt: string) => ({
    response: {
      text: () => JSON.stringify({ explanation: `Hi ${/\[NAME_\d+\]/.exec(prompt)?.[0] ?? ""}`, replyDe: "Danke." }),
      inferenceSource: "in_cloud",
    },
  }));
  deviceGenerate.mockReset();
  deviceGenerate.mockImplementation(async (prompt: string) => ({
    response: { text: () => JSON.stringify({ explanation: `On device ${/\[NAME_\d+\]/.exec(prompt)?.[0] ?? ""}` }), inferenceSource: "on_device" },
  }));
  nano.status = "unavailable";
  nano.ready = true;
  clearProfile();
  resetSessionConsent();
});

describe("useExplain (LL-010)", () => {
  it("shows a preview and sends nothing until approved", () => {
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    const s = result.current.state;
    if (s.phase !== "previewing") throw new Error("unreachable");
    expect(s.preview.redacted).not.toContain("Khan");
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("sends exactly the previewed redacted text, and restores the answer", async () => {
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    const s = result.current.state;
    if (s.phase !== "previewing") throw new Error("unreachable");
    act(() => result.current.approve());
    await waitFor(() => expect(result.current.done.en).toBeDefined());

    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(sentText()).toContain(s.preview.redacted);
    expect(sentText()).not.toContain("Khan");
    expect(result.current.done.en?.explanation).toBe("Hi Khan");
  });

  it("approve after cancel sends nothing", () => {
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    act(() => result.current.cancel());
    act(() => result.current.approve());
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("every language needs its own approval; a cached one sends nothing", async () => {
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    act(() => result.current.approve());
    await waitFor(() => expect(result.current.done.en).toBeDefined());

    act(() => result.current.request("en")); // cached
    expect(result.current.state.phase).toBe("idle");
    act(() => result.current.request("tr")); // new language: preview again, nothing sent yet
    expect(result.current.state.phase).toBe("previewing");
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("a second approve click doesn't send a second request", async () => {
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    act(() => {
      result.current.approve();
      result.current.approve();
    });
    await waitFor(() => expect(result.current.done.en).toBeDefined());
    expect(generateContent).toHaveBeenCalledTimes(1);
  });
});

// P-07: English with Gemini Nano ready runs on the device with the REDACTED text, and never falls back to the cloud.
describe("useExplain on the device (P-07)", () => {
  it("explains English on the device with redacted text, no preview, nothing sent to the cloud", async () => {
    nano.status = "available";
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    await waitFor(() => expect(result.current.done.en).toBeDefined());

    expect(generateContent).not.toHaveBeenCalled();
    const prompt = String(deviceGenerate.mock.calls[0][0]);
    expect(prompt).not.toContain("Khan");
    expect(prompt).not.toContain("12345678");
    expect(result.current.done.en).toMatchObject({ explanation: "On device Khan", replyDe: "", source: "on_device" });
  });

  it("other languages still need the preview", () => {
    nano.status = "available";
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("tr"));
    expect(result.current.state.phase).toBe("previewing");
    expect(deviceGenerate).not.toHaveBeenCalled();
  });

  it("an on-device failure shows an error and sends nothing to the cloud", async () => {
    nano.status = "available";
    nano.ready = false;
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    await waitFor(() => expect(result.current.state.phase).toBe("error"));
    expect(result.current.state).toMatchObject({ onDevice: true });
    expect(generateContent).not.toHaveBeenCalled();
    expect(deviceGenerate).not.toHaveBeenCalled();
  });

  it("Cancel stops the on-device run and ignores its late answer", async () => {
    nano.status = "available";
    let signal: AbortSignal | undefined;
    let answer!: (v: unknown) => void;
    deviceGenerate.mockImplementation((_p: string, opts: { signal: AbortSignal }) => {
      signal = opts.signal;
      return new Promise((resolve) => (answer = resolve));
    });
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    await waitFor(() => expect(deviceGenerate).toHaveBeenCalled());

    act(() => result.current.cancel());
    expect(signal?.aborted).toBe(true);
    expect(result.current.state.phase).toBe("idle");
    await act(async () => answer({ response: { text: () => '{"explanation":"late"}', inferenceSource: "on_device" } }));
    expect(result.current.done.en).toBeUndefined();
  });

  it("the cloud (for the German reply, or after a failure) goes through the preview", async () => {
    nano.status = "available";
    const { result } = renderHook(() => useExplain(RESULT));
    act(() => result.current.request("en"));
    await waitFor(() => expect(result.current.done.en).toBeDefined());
    act(() => result.current.request("en", { cloud: true }));
    expect(result.current.state.phase).toBe("previewing");
    expect(generateContent).not.toHaveBeenCalled();
    act(() => result.current.approve());
    await waitFor(() => expect(result.current.done.en?.replyDe).toBe("Danke."));
    expect(result.current.done.en?.source).toBe("in_cloud");
  });
});

// Audit: a failed cloud request may have sent the text, so the AI activity panel must still list it.
it("logs a failed cloud explanation in the activity panel", async () => {
  const { clearActivity, getActivity } = await import("@/lib/activityLog");
  clearActivity();
  generateContent.mockRejectedValueOnce(new Error("timeout"));
  const { result } = renderHook(() => useExplain(RESULT));
  act(() => result.current.request("tr"));
  act(() => result.current.approve());
  await waitFor(() => expect(result.current.state.phase).toBe("error"));
  expect(getActivity()[0]).toMatchObject({ feature: "explain", source: "in_cloud", ok: false });
  expect(getActivity()[0].charsSent).toBeGreaterThan(0);
});
