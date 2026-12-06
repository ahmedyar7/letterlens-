import { beforeEach, describe, expect, it, vi } from "vitest";

// LL-017: cancelling a read stops Tesseract instead of letting the next photo queue behind it. Tesseract is mocked.
const { createWorker, workers } = vi.hoisted(() => {
  const workers: { recognize: ReturnType<typeof vi.fn>; terminate: ReturnType<typeof vi.fn> }[] = [];
  const createWorker = vi.fn(async () => {
    const w = { recognize: vi.fn(() => new Promise(() => {})), terminate: vi.fn(async () => {}) };
    workers.push(w);
    return w;
  });
  return { createWorker, workers };
});
vi.mock("tesseract.js", () => ({ createWorker }));
vi.stubGlobal("location", { origin: "http://localhost" });

const { cancelOcr, runOcr, OCR_CANCELLED } = await import("./ocr");

beforeEach(() => {
  workers.length = 0;
  createWorker.mockClear();
});

describe("cancelOcr (LL-017)", () => {
  it("terminates the busy worker, rejects the running read, and the next read gets a fresh worker", async () => {
    const first = runOcr("a.png");
    await vi.waitFor(() => expect(workers[0]?.recognize).toHaveBeenCalled());
    await cancelOcr();
    expect(workers[0].terminate).toHaveBeenCalledTimes(1);
    await expect(first).rejects.toThrow(OCR_CANCELLED);

    workers.length = 0;
    const second = runOcr("b.png");
    await vi.waitFor(() => expect(workers[0]?.recognize).toHaveBeenCalledWith("b.png"));
    expect(createWorker).toHaveBeenCalledTimes(2);

    // Settle the second read here, so no worker or pending read leaks into the next test (unhandled rejection).
    await cancelOcr();
    await expect(second).rejects.toThrow(OCR_CANCELLED);
  });

  it("does nothing when no worker was started", async () => {
    await cancelOcr();
    expect(createWorker).not.toHaveBeenCalled();
  });
});
