import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock the models so no Firebase code loads and nothing is sent anywhere.
const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock("./models", () => ({ deviceCreateFor: () => ({}), deviceDownloadModel: {}, getChecklistModel: () => ({ generateContent }) }));

import type { ChecklistInput } from "./checklist";
import { runChecklist } from "./checklistRun";

const INPUT = "Letter type: broadcast_fee" as unknown as ChecklistInput;
const g = globalThis as unknown as { LanguageModel?: { availability: () => Promise<string> } };

describe("runChecklist", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    generateContent.mockReset();
    generateContent.mockResolvedValue({
      response: { text: () => JSON.stringify({ items: ["Pay by 15 December", "Keep the receipt", "Write the number"] }), inferenceSource: "on_device" },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    delete g.LanguageModel;
  });

  // Day 5: with PREFER_ON_DEVICE the SDK asks Chrome itself, without a time limit. If Chrome never answers, the card
  // stayed at "Making the checklist…" forever.
  it("gives up, without calling the model, when Chrome never answers", async () => {
    g.LanguageModel = { availability: () => new Promise(() => {}) };
    const error = runChecklist(INPUT).then(
      () => "no error",
      (e: Error) => e.message,
    );
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await error).toBe("PROMPT_API_NO_ANSWER");
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("runs when Chrome answers, whatever the answer is", async () => {
    for (const status of ["available", "downloadable", "unavailable"]) {
      g.LanguageModel = { availability: () => Promise.resolve(status) };
      expect((await runChecklist(INPUT)).items).toHaveLength(3);
    }
    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(generateContent).toHaveBeenCalledWith(INPUT);
  });

  it("runs without the Prompt API (phones, other devices)", async () => {
    expect((await runChecklist(INPUT)).source).toBe("on_device");
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("doesn't limit a slow on-device model that has started", async () => {
    g.LanguageModel = { availability: () => Promise.resolve("available") };
    generateContent.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ response: { text: () => JSON.stringify({ items: ["a", "b", "c"] }), inferenceSource: "on_device" } }), 90_000),
        ),
    );
    const run = runChecklist(INPUT);
    await vi.advanceTimersByTimeAsync(90_000);
    expect((await run).items).toEqual(["a", "b", "c"]);
  });
});
