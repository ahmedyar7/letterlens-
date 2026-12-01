import { beforeEach, describe, expect, it } from "vitest";
import { canSkipConsent, grantSessionConsent, resetSessionConsent } from "./sessionConsent";

const profile = { fullName: "Lena Hoffmann", address: "Musterstraße 12\n12345 Musterstadt" };

describe("session consent (LL-004)", () => {
  beforeEach(() => resetSessionConsent());

  it("asks every time until the user ticks 'don't ask again'", () => {
    expect(canSkipConsent("unavailable", profile)).toBe(false);
  });

  it("skips for the next Route B letter after approval with a profile", () => {
    grantSessionConsent(profile);
    expect(canSkipConsent("unavailable", profile)).toBe(true);
    expect(canSkipConsent("downloadable", profile)).toBe(true);
  });

  it("never skips a Route A failure (device_error)", () => {
    grantSessionConsent(profile);
    expect(canSkipConsent("device_error", profile)).toBe(false);
    expect(canSkipConsent("unavailable", profile)).toBe(true); // still granted for Route B
  });

  it("is never granted while the Settings profile is empty", () => {
    grantSessionConsent({});
    expect(canSkipConsent("unavailable", {})).toBe(false);
    expect(canSkipConsent("unavailable", profile)).toBe(false);
  });

  it("resets when the profile changes, and stays reset", () => {
    grantSessionConsent(profile);
    expect(canSkipConsent("unavailable", { ...profile, address: "Neue Straße 1\n12345 Musterstadt" })).toBe(false);
    expect(canSkipConsent("unavailable", profile)).toBe(false);
  });

  it("resets when the profile is cleared", () => {
    grantSessionConsent(profile);
    expect(canSkipConsent("unavailable", {})).toBe(false);
    expect(canSkipConsent("unavailable", profile)).toBe(false);
  });
});
