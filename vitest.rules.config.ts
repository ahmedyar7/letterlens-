import { defineConfig } from "vitest/config";

// Firestore rules emulator tests only (LL-010). Run through `npm run test:rules`, which starts the emulator.
export default defineConfig({
  test: {
    include: ["tests/rules/**/*.rules.ts"],
    environment: "node",
    testTimeout: 20_000,
  },
});
