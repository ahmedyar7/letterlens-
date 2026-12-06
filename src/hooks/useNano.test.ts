// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// A status check that started before the download click must not overwrite "downloading" when it answers late.
let answer!: (s: string) => void;
const pending = new Promise<string>((resolve) => (answer = resolve));
vi.mock("@/lib/nano", () => ({
  nanoStatus: vi.fn(() => pending),
  enablePrivateMode: vi.fn(() => new Promise(() => {})), // the download keeps running
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { getNanoStatus, refreshNano, useNano } = await import("./useNano");

describe("useNano", () => {
  it("keeps 'downloading' when an older status check answers after the download started", async () => {
    const { result } = renderHook(() => useNano());
    const lateCheck = refreshNano();
    act(() => void result.current.enable());
    expect(getNanoStatus()).toBe("downloading");

    await act(async () => {
      answer("downloadable");
      await lateCheck;
    });
    expect(getNanoStatus()).toBe("downloading");
    expect(result.current.status).toBe("downloading");
  });
});
