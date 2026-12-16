import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock the models so no Firebase code loads.
vi.mock("./models", () => ({ deviceCreateFor: () => ({}), deviceDownloadModel: {} }));

import { assertOnDeviceReady, AVAILABILITY_TIMEOUT_MS, nanoStatus } from "./nano";

const g = globalThis as unknown as { LanguageModel?: { availability: () => Promise<string> } };

describe("nanoStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    delete g.LanguageModel;
  });

  it("is unavailable without the Prompt API", async () => {
    expect(await nanoStatus()).toBe("unavailable");
  });

  it("passes Chrome's answer through", async () => {
    g.LanguageModel = { availability: () => Promise.resolve("available") };
    expect(await nanoStatus()).toBe("available");
  });

  // Day 5: a Chrome that can't reach its model service never answers. The app waited forever at "Reading…".
  it("falls back to the cautious path when Chrome never answers", async () => {
    g.LanguageModel = { availability: () => new Promise(() => {}) };
    const status = nanoStatus();
    await vi.advanceTimersByTimeAsync(AVAILABILITY_TIMEOUT_MS);
    expect(await status).toBe("unavailable");

    const ready = assertOnDeviceReady().catch((e: Error) => e.message);
    await vi.advanceTimersByTimeAsync(AVAILABILITY_TIMEOUT_MS);
    expect(await ready).toBe("ON_DEVICE_UNAVAILABLE: unavailable");
  });

  it("is unavailable when the check fails", async () => {
    g.LanguageModel = { availability: () => Promise.reject(new Error("x")) };
    expect(await nanoStatus()).toBe("unavailable");
  });
});
