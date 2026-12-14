import { DE } from "@/lib/countries/de";
import { afterEach, describe, expect, it, vi } from "vitest";

// LL-005: the model's JSON is checked for shape, and a hanging request times out. The models and the on-device check
// are mocked: no Firebase, no network.
const generateContent = vi.fn();
vi.mock("./models", () => ({
  getExtractInCloud: () => ({ generateContent }),
  getExtractOnDevice: () => ({ generateContent }),
}));
vi.mock("./nano", () => ({ assertOnDeviceReady: async () => {} }));

const { extractInCloudRoute, extractOnDeviceRoute, CLOUD_TIMEOUT_MS, DEVICE_TIMEOUT_MS } = await import("./extract");
const { toUserError } = await import("./analysis");

const answer = (raw: string, source = "in_cloud") => ({ response: { text: () => raw, inferenceSource: source } });

afterEach(() => {
  generateContent.mockReset();
  vi.useRealTimers();
});

describe("extract — malformed model output (LL-005)", () => {
  for (const [name, raw] of [
    ["null", "null"],
    ["an array", "[]"],
    ["a string", '"hello"'],
    ["an object with no fields", "{}"],
    ["deadlines that is not an array", '{"deadlines": "15.12.2026"}'],
  ]) {
    it(`rejects ${name} with EXTRACT_BAD_JSON`, async () => {
      generateContent.mockResolvedValue(answer(raw));
      await expect(extractInCloudRoute("x", DE)).rejects.toThrow("EXTRACT_BAD_JSON");
    });
  }

  it("fills missing arrays and drops malformed items, so validate() can't crash", async () => {
    generateContent.mockResolvedValue(
      answer(
        JSON.stringify({
          letterType: "tax",
          summaryEn: "A tax letter.",
          deadlines: [{ dateIso: "2026-12-15", what: "Pay" }, null, "x", { dateIso: 5 }],
          amounts: [{ value: 312.4, currency: "EUR", sourceQuote: "312,40 Euro" }, { value: "312" }],
        }),
      ),
    );
    const { data } = await extractInCloudRoute("x", DE);
    expect(data.deadlines).toEqual([{ dateIso: "2026-12-15", what: "Pay", sourceQuote: "" }]);
    expect(data.amounts).toEqual([{ value: 312.4, currency: "EUR", sourceQuote: "312,40 Euro" }]);
    expect(data.actions).toEqual([]);
    expect(data.piiSpans).toEqual([]);
    expect(data.senderName).toBe("");
    expect(data.urgency).toBe("medium");
  });

  it("maps an unknown letter type, urgency or PII kind to a safe value", async () => {
    generateContent.mockResolvedValue(
      answer(JSON.stringify({ letterType: "scam", urgency: "extreme", piiSpans: [{ text: "Lena", kind: "pet" }, { kind: "name" }] })),
    );
    const { data } = await extractInCloudRoute("x", DE);
    expect(data.letterType).toBe("other");
    expect(data.urgency).toBe("medium");
    expect(data.piiSpans).toEqual([{ text: "Lena", kind: "other" }]);
  });
});

describe("extract — timeouts (LL-005)", () => {
  it("gives up on the cloud after CLOUD_TIMEOUT_MS with the 'took too long' message", async () => {
    vi.useFakeTimers();
    generateContent.mockReturnValue(new Promise(() => {}));
    const p = extractInCloudRoute("x", DE);
    const caught = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(CLOUD_TIMEOUT_MS);
    expect(toUserError(await caught).message).toMatch(/took too long/);
  });

  it("gives up on the device after DEVICE_TIMEOUT_MS", async () => {
    vi.useFakeTimers();
    generateContent.mockReturnValue(new Promise(() => {}));
    const caught = extractOnDeviceRoute("x", DE).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(DEVICE_TIMEOUT_MS - 1);
    await vi.advanceTimersByTimeAsync(1);
    expect(toUserError(await caught).message).toMatch(/took too long/);
  });

  it("uses 45 s in the cloud and 90 s on the device", () => {
    expect(CLOUD_TIMEOUT_MS).toBe(45_000);
    expect(DEVICE_TIMEOUT_MS).toBe(90_000);
  });
});
