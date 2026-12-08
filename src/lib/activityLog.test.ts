import { beforeEach, describe, expect, it } from "vitest";
import { clearActivity, getActivity, logActivity, removedCount, subscribeActivity } from "./activityLog";

const entry = { feature: "read" as const, source: "on_device" as const, ms: 1200, charsSent: 0, removed: null, ok: true };

beforeEach(() => clearActivity());

describe("activityLog (P-06)", () => {
  it("keeps the newest 50 entries, newest first, and notifies listeners", () => {
    let calls = 0;
    const stop = subscribeActivity(() => calls++);
    for (let i = 0; i < 55; i++) logActivity({ ...entry, ms: i });
    stop();
    expect(getActivity()).toHaveLength(50);
    expect(getActivity()[0].ms).toBe(54);
    expect(calls).toBe(55);
  });

  it("clears, and returns the same array until something changes", () => {
    logActivity(entry);
    const a = getActivity();
    expect(getActivity()).toBe(a);
    clearActivity();
    expect(getActivity()).toEqual([]);
  });

  it("sums redaction counts", () => {
    expect(removedCount({ name: 2, iban: 1, id: 0 })).toBe(3);
  });
});
