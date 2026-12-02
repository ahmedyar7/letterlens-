// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// LL-010: Explain more needs its own approval for every request, and only sends what was previewed.
const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock("@/lib/models", () => ({ makeExplainModel: () => ({ generateContent }) }));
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
    LETTER,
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
