import { describe, expect, it, vi } from "vitest";

// plan.md step 6: a country switched off in Remote Config falls back to Germany, without a deploy.
const enabled = vi.hoisted(() => ({ list: ["de", "at", "fr"] }));
vi.mock("./config", () => ({ getConfig: () => ({ enabledCountries: enabled.list }) }));

import { getCountry, setCountry } from "./country";

describe("getCountry", () => {
  it("returns the chosen country while it is enabled, Germany once it is switched off", () => {
    setCountry("fr");
    expect(getCountry()).toBe("fr");
    enabled.list = ["de", "at"];
    expect(getCountry()).toBe("de");
    enabled.list = ["de", "at", "fr"];
    expect(getCountry()).toBe("fr"); // the user's choice is kept for when it comes back
  });
});
