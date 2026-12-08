import { afterEach, expect, it, vi } from "vitest";
import { heicToPng } from "./image";

afterEach(() => vi.unstubAllGlobals());

// P-23: no decoder library, so a browser that can't decode HEIC must lead to the "export as JPEG" message, not a crash.
it("heicToPng returns null when the browser can't decode HEIC", async () => {
  vi.stubGlobal("createImageBitmap", vi.fn(async () => Promise.reject(new DOMException("bad", "InvalidStateError"))));
  expect(await heicToPng(new Blob(["x"], { type: "image/heic" }))).toBeNull();
});
