import path from "node:path";
import { defineConfig } from "vitest/config";

// Offline accuracy on the fictional sample letters: OCR + the country rules, no Gemini. `npm run accuracy`.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  test: {
    include: ["tests/accuracy/**/*.accuracy.ts"],
    environment: "node",
    testTimeout: 300_000,
    silent: false,
  },
});
