// @vitest-environment jsdom
import { DE } from "@/lib/countries/de";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChecklistInput } from "@/lib/checklist";

// LL-010: the checklist may go to the cloud without asking (PREFER_ON_DEVICE), so it must never get letter text.
const { runChecklist } = vi.hoisted(() => ({
  runChecklist: vi.fn<(input: ChecklistInput) => Promise<{ items: string[]; source: "in_cloud"; ms: number }>>(),
}));
vi.mock("@/lib/checklistRun", () => ({ runChecklist }));

import type { AnalysisResult } from "@/lib/analysis";
import { clearProfile } from "@/lib/profile";
import { validate } from "@/lib/validate";
import { useChecklist } from "./useChecklist";

// Fictional letter, Route B: "Khan" was caught by context and restored into the model's action.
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
      summaryEn: "SECRET SUMMARY",
      deadlines: [{ dateIso: "2026-12-15", what: "Pay", sourceQuote: "bis zum 15.12.2026" }],
      amounts: [{ value: 55.08, currency: "EUR", sourceQuote: "55,08 Euro" }],
      actions: ["Reply to Khan"],
      urgency: "medium",
      piiSpans: [],
    },
    LETTER, undefined, undefined, DE,
  ),
  piiSpans: [],
  redactionCounts: null,
  truncated: false,
  knownSpans: [{ text: "Khan", kind: "name" }],
};

beforeEach(() => {
  runChecklist.mockReset();
  runChecklist.mockImplementation(async (input) => ({
    items: [`Write to ${/\[NAME_\d+\]/.exec(input)?.[0] ?? "?"}`],
    source: "in_cloud",
    ms: 1,
  }));
  clearProfile();
});

describe("useChecklist (LL-010)", () => {
  it("sends only redacted extracted facts, never letter text, and restores the items", async () => {
    const { result } = renderHook(() => useChecklist(RESULT));
    act(() => result.current.make());
    await waitFor(() => expect(result.current.state.phase).toBe("done"));

    const sent = String(runChecklist.mock.calls[0][0]);
    expect(sent).not.toContain("Khan");
    expect(sent).not.toContain("Sehr geehrte");
    expect(sent).not.toContain("SECRET SUMMARY");
    expect(sent).not.toContain("12345678");
    const s = result.current.state;
    if (s.phase !== "done") throw new Error("unreachable");
    expect(s.items).toEqual(["Write to Khan"]);
  });

  it("ignores the answer after cancel", async () => {
    let finish!: () => void;
    runChecklist.mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve({ items: ["late"], source: "in_cloud", ms: 1 }))),
    );
    const { result } = renderHook(() => useChecklist(RESULT));
    act(() => result.current.make());
    await waitFor(() => expect(runChecklist).toHaveBeenCalled());
    act(() => result.current.cancel());
    await act(async () => finish());
    expect(result.current.state.phase).toBe("idle");
  });
});
